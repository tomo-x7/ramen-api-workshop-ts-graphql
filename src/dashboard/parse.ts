/// <reference types="vite/client" />
import wasmUrl from '@typescript/typescript-wasip1-wasm/lib/tsc.wasm?url'
import { API } from 'typescript/async'
import {
  SyntaxKind,
  type ParameterDeclaration,
  type TypeNode,
} from 'typescript/ast'
import {
  isArrayTypeNode,
  isArrowFunction,
  isFunctionDeclaration,
  isFunctionExpression,
  isIdentifier,
  isLiteralTypeNode,
  isParenthesizedTypeNode,
  isPropertySignatureDeclaration,
  isStringLiteral,
  isTypeAliasDeclaration,
  isTypeLiteralNode,
  isTypeReferenceNode,
  isUnionTypeNode,
  isVariableStatement,
} from 'typescript/ast/is'
import { instantiateWasm, WasmTransport } from 'typescript/wasm'

type ArgType =
  | { type: 'string' | 'number' | 'boolean' | 'any' }
  | { type: 'enum'; options: string[] }
  | { type: 'object'; properties: Record<string, Arg> }
  | { type: 'array'; itemsType: ArgType }

export type Arg = ArgType & { name: string; optional: boolean; rest?: true }
export type Method = { name: string; args: Arg[] }

function describeType(
  node: TypeNode | undefined,
  aliases: ReadonlyMap<string, TypeNode>,
  resolving: ReadonlySet<string> = new Set()
): ArgType {
  switch (node?.kind) {
    case SyntaxKind.StringKeyword:
      return { type: 'string' }
    case SyntaxKind.NumberKeyword:
      return { type: 'number' }
    case SyntaxKind.BooleanKeyword:
      return { type: 'boolean' }
  }

  if (!node) return { type: 'any' }
  if (isParenthesizedTypeNode(node)) {
    return describeType(node.type, aliases, resolving)
  }
  if (isArrayTypeNode(node)) {
    return {
      type: 'array',
      itemsType: describeType(node.elementType, aliases, resolving),
    }
  }
  if (isTypeReferenceNode(node) && isIdentifier(node.typeName)) {
    const name = node.typeName.text
    const alias = aliases.get(name)
    if (alias && !node.typeArguments && !resolving.has(name)) {
      return describeType(alias, aliases, new Set([...resolving, name]))
    }
    if (
      (name === 'Array' || name === 'ReadonlyArray') &&
      node.typeArguments?.length === 1
    ) {
      return {
        type: 'array',
        itemsType: describeType(node.typeArguments[0], aliases, resolving),
      }
    }
  }
  if (isLiteralTypeNode(node) && isStringLiteral(node.literal)) {
    return { type: 'enum', options: [node.literal.text] }
  }
  if (isUnionTypeNode(node)) {
    const options: string[] = []
    for (const member of node.types) {
      const option = describeType(member, aliases, resolving)
      if (option.type !== 'enum') return { type: 'any' }
      options.push(...option.options)
    }
    return { type: 'enum', options: [...new Set(options)] }
  }
  if (isTypeLiteralNode(node)) {
    const properties: [string, Arg][] = []
    for (const member of node.members) {
      if (!isPropertySignatureDeclaration(member)) return { type: 'any' }
      const { name } = member
      if (!isIdentifier(name) && !isStringLiteral(name)) return { type: 'any' }
      properties.push([
        name.text,
        {
          name: name.text,
          optional: member.postfixToken?.kind === SyntaxKind.QuestionToken,
          ...describeType(member.type, aliases, resolving),
        },
      ])
    }
    return { type: 'object', properties: Object.fromEntries(properties) }
  }
  return { type: 'any' }
}

let compiledWasm: Promise<WebAssembly.Module> | undefined

async function compileWasm(): Promise<WebAssembly.Module> {
  const response = await fetch(wasmUrl)
  if (!response.ok) {
    throw new Error(
      `TypeScript WASM の読み込みに失敗しました (HTTP ${response.status})`
    )
  }
  return WebAssembly.compile(await response.arrayBuffer())
}

export async function listMethods(src: string): Promise<Method[]> {
  compiledWasm ??= compileWasm().catch((error: unknown) => {
    compiledWasm = undefined
    throw error
  })
  const module = await compiledWasm
  const instance = await instantiateWasm(module)
  await using api = new API({ transport: new WasmTransport({ instance }) })
  await using file = await api.createSourceFile('/client.ts', src)

  const aliases = new Map<string, TypeNode>()
  for (const statement of file.sourceFile.statements) {
    if (isTypeAliasDeclaration(statement) && !statement.typeParameters) {
      aliases.set(statement.name.text, statement.type)
    }
  }

  const methods: Method[] = []
  const addMethod = (
    name: string,
    parameters: readonly ParameterDeclaration[]
  ) => {
    const args = parameters
      .filter(
        (parameter) =>
          !isIdentifier(parameter.name) || parameter.name.text !== 'this'
      )
      .map((parameter, index): Arg => ({
        name: isIdentifier(parameter.name)
          ? parameter.name.text
          : `arg${index + 1}`,
        optional: Boolean(parameter.questionToken || parameter.initializer),
        ...(parameter.dotDotDotToken && { rest: true }),
        ...describeType(parameter.type, aliases),
      }))
    methods.push({ name, args })
  }

  for (const statement of file.sourceFile.statements) {
    const modifiers = statement.getModifiers()
    if (
      !modifiers?.some((modifier) => modifier.kind === SyntaxKind.ExportKeyword)
    ) {
      continue
    }
    if (isFunctionDeclaration(statement) && statement.body) {
      if (
        modifiers.some(
          (modifier) => modifier.kind === SyntaxKind.DefaultKeyword
        )
      ) {
        addMethod('default', statement.parameters)
      } else if (statement.name) {
        addMethod(statement.name.text, statement.parameters)
      }
    } else if (isVariableStatement(statement)) {
      for (const { name, initializer } of statement.declarationList
        .declarations) {
        if (
          isIdentifier(name) &&
          initializer &&
          (isArrowFunction(initializer) || isFunctionExpression(initializer))
        ) {
          addMethod(name.text, initializer.parameters)
        }
      }
    }
  }
  return methods
}

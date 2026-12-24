import { useEffect, useState, type ChangeEvent } from 'react'
import * as client from '../client/client'
import clientRaw from '../client/client?raw'
import { listMethods, type Arg, type Method } from './parse'

const functions: Record<string, unknown> = client

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function ArgumentInput({
  arg,
  value,
  onChange,
}: {
  arg: Arg
  value: string
  onChange: (value: string) => void
}) {
  const required = !arg.optional && !arg.rest
  const inputProps = {
    value,
    onChange: (
      event: ChangeEvent<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >
    ) => onChange(event.currentTarget.value),
  }

  if (arg.type === 'enum' || arg.type === 'boolean') {
    const options = arg.type === 'enum' ? arg.options : ['false', 'true']
    return (
      <select {...inputProps} required={required}>
        <option value=''>{required ? '選択してください' : '省略'}</option>
        {options.map((option, index) => (
          <option key={option} value={index}>
            {option === '' ? '""' : option}
          </option>
        ))}
      </select>
    )
  }
  if (arg.type === 'number') {
    return (
      <input
        {...inputProps}
        type='text'
        inputMode='decimal'
        required={required}
      />
    )
  }
  if (arg.type === 'string') {
    return <input {...inputProps} type='text' />
  }
  return (
    <textarea {...inputProps} placeholder='JSON' required={required} rows={3} />
  )
}

function readArgument(arg: Arg, value: string): unknown {
  if (value === '' && (arg.optional || arg.rest)) return undefined
  if (value === '' && (arg.type === 'boolean' || arg.type === 'enum')) {
    throw new Error(`${arg.name} の値を選択してください。`)
  }

  switch (arg.type) {
    case 'string':
      return value
    case 'number': {
      const number = Number(value)
      const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i
      if (!decimal.test(value.trim()) || !Number.isFinite(number)) {
        throw new Error(`${arg.name} に数値を入力してください。`)
      }
      return number
    }
    case 'boolean':
      return value === '1'
    case 'enum':
      return arg.options[Number(value)]
    default: {
      let parsed: unknown
      try {
        parsed = JSON.parse(value) as unknown
      } catch {
        throw new Error(`${arg.name} に有効な JSON を入力してください。`)
      }
      if ((arg.type === 'array' || arg.rest) && !Array.isArray(parsed)) {
        throw new Error(`${arg.name} に JSON 配列を入力してください。`)
      }
      if (
        arg.type === 'object' &&
        (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))
      ) {
        throw new Error(`${arg.name} に JSON オブジェクトを入力してください。`)
      }
      return parsed
    }
  }
}

function MethodPanel({ method }: { method: Method }) {
  const [inputs, setInputs] = useState<Record<number, string>>({})
  const [pending, setPending] = useState(false)
  const [result, setResult] = useState<string>()
  const [error, setError] = useState<string>()

  async function run() {
    setPending(true)
    setResult(undefined)
    setError(undefined)
    try {
      const fn = functions[method.name]
      if (typeof fn !== 'function') {
        throw new Error(`${method.name} を実行できません。`)
      }

      const args: unknown[] = []
      for (const [index, arg] of method.args.entries()) {
        const value = readArgument(arg, inputs[index] ?? '')
        if (arg.rest) {
          if (Array.isArray(value)) args.push(...(value as unknown[]))
        } else {
          args.push(value)
        }
      }
      const output = await (fn as (...args: unknown[]) => unknown)(...args)
      setResult(JSON.stringify(output, null, 2) ?? String(output))
    } catch (error) {
      setError(errorMessage(error))
    } finally {
      setPending(false)
    }
  }

  return (
    <div>
      <fieldset disabled={pending}>
        <legend>{method.name}</legend>
        {method.args.map((arg, index) => (
          <p key={index}>
            <label>
              {arg.rest ? '...' : ''}
              {arg.name}
              {arg.optional ? '?' : ''} <code>{arg.type}</code>
              <br />
              <ArgumentInput
                arg={arg}
                value={inputs[index] ?? ''}
                onChange={(value) =>
                  setInputs((current) => ({ ...current, [index]: value }))
                }
              />
            </label>
          </p>
        ))}
        <button type='button' onClick={run}>
          {pending ? '実行中…' : '実行'}
        </button>
        {result !== undefined && <pre>{result}</pre>}
      </fieldset>
      {error !== undefined && (
        <p role='alert'>
          <strong>Error:</strong> {error}
        </p>
      )}
    </div>
  )
}

export default function App() {
  const [methods, setMethods] = useState<Method[]>()
  const [selected, setSelected] = useState('')
  const [error, setError] = useState<string>()

  useEffect(() => {
    let active = true
    listMethods(clientRaw).then(
      (methods) => {
        if (active) {
          setMethods(
            methods.filter(({ name }) => typeof functions[name] === 'function')
          )
          setError(undefined)
        }
      },
      (error: unknown) => {
        if (active) setError(errorMessage(error))
      }
    )
    return () => {
      active = false
    }
  }, [clientRaw])

  const method = methods?.find(({ name }) => name === selected) ?? methods?.[0]

  return (
    <main>
      <h1>Ramen API Dashboard</h1>
      {error !== undefined ? (
        <p role='alert'>
          <strong>Error:</strong> {error}
        </p>
      ) : method ? (
        <div className='dashboard-layout'>
          <nav className='method-list' aria-label='関数一覧'>
            <ul>
              {methods?.map(({ name }) => (
                <li key={name}>
                  <button
                    type='button'
                    aria-pressed={method.name === name}
                    onClick={() => setSelected(name)}
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <MethodPanel key={JSON.stringify(method)} method={method} />
        </div>
      ) : (
        <p>{methods ? '実行できる関数がありません。' : '関数を読み込み中…'}</p>
      )}
    </main>
  )
}

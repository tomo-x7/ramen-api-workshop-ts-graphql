/**
 * なるべく書き換えないこと
 */

import { readFile, readdir } from 'node:fs/promises'

export interface ShopData {
  id: string
  name: string
  prefecture?: string
  photos: {
    name: string
    width: number
    height: number
    authorId: string
  }[]
}

export interface AuthorData {
  id: string
  name: string
  url: string
}

const shopsDirectory = new URL('../../content/shops/', import.meta.url)
const authorsDirectory = new URL('../../content/authors/', import.meta.url)

function getEntryDirectory(directory: URL, id: string): URL {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error('Invalid ID')
  }

  return new URL(`${id}/`, directory)
}

async function readInfo<T>(directory: URL, id: string): Promise<T> {
  const json = await readFile(
    new URL('info.json', getEntryDirectory(directory, id)),
    'utf8'
  )
  return JSON.parse(json) as T
}

export async function listShopIds(): Promise<string[]> {
  const entries = await readdir(shopsDirectory, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
}

export function getShop(shopId: string): Promise<ShopData> {
  return readInfo<ShopData>(shopsDirectory, shopId)
}

export function getAuthor(authorId: string): Promise<AuthorData> {
  return readInfo<AuthorData>(authorsDirectory, authorId)
}

export async function getImage(
  shopId: string,
  fileName: string
): Promise<Buffer> {
  if (!/^[a-z0-9.-]+\.(jpe?g|png|gif)$/i.test(fileName)) {
    throw new Error('Invalid image filename')
  }

  return readFile(new URL(fileName, getEntryDirectory(shopsDirectory, shopId)))
}

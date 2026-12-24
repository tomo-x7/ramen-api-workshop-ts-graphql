export interface Author {
  id: string
  name: string
  url: string
}

export interface Photo {
  name: string
  url: string
  width: number
  height: number
  authorId?: string
  author?: Author
}

export interface Shop {
  id: string
  name?: string
  prefecture?: string
  photos?: Photo[]
}

export interface ListShopsResponse {
  shops: Shop[]
  totalCount: number
}

export async function listShops(): Promise<ListShopsResponse> {
  throw new Error('NotImplemented')
}

export async function getShop(_shopId: string): Promise<Shop> {
  throw new Error('NotImplemented')
}

export async function getAuthor(_authorId: string): Promise<Author> {
  throw new Error('NotImplemented')
}

// 他にも関数を追加してみよう

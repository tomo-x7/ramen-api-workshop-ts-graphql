# 概要

Ramen APIを作ってみるワークショップ等のテンプレートです。
https://github.com/yusukebe/ramen-api のフォークです。

# How to use

1. `src/server/index.ts`がサーバー側のエントリポイントになるようにサーバー側を実装する
   - `src/server/data.ts`にデータ取得関数(リポジトリ層に相当)があるので使う
1. `src/client/client.ts`にクライアント側の取得関数を実装する
   - 現状ファイル分割には非対応
1. `pnpm run dev`すると`http://localhost:5173/dashboard/`で取得関数が叩けるので試してみる

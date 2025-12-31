# Next.js キャッシュ検証用Todoアプリ

Next.js 16のキャッシュ挙動を体系的に検証するためのシンプルなTodoアプリです。

## 技術スタック

- **Next.js 16** - App Router, Server Actions, `use cache`
- **React 19** - Server Components
- **Drizzle ORM** - 型安全なORM
- **SQLite (libsql)** - ローカルデータベース
- **Biome** - Linter & Formatter

## セットアップ

### 1. 依存関係のインストール

```bash
npm install
```

### 2. 環境変数の設定

`.env`ファイルがない場合は作成：

```bash
echo "DB_FILE_NAME=file:local.db" > .env
```

### 3. データベースのセットアップ

```bash
npm run db:push
```

これでSQLiteデータベース（`local.db`）が作成され、テーブルがセットアップされます。

### 4. 開発サーバーの起動

```bash
npm run dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開きます。

## 使い方

### キャッシュ検証の手順

1. **開発者ツール（F12）を開く**
2. **Networkタブを選択し、「Preserve log」にチェック**
3. **テストパターンを選択してTodoを追加**
4. **ネットワークリクエストとデータ更新を確認**

### 8つの検証パターン

| パターン | 説明 |
|---------|------|
| 1. updateTag()のみ | Data Cacheのみ無効化 |
| 2. revalidatePath()のみ | 全キャッシュ無効化（推奨） |
| 3. updateTag() + revalidatePath() | 両方使用（冗長だが安全） |
| 4. Server Actionでredirect() | 公式推奨パターン |
| 5. Server Actionでrefresh() | 現在ページのリフレッシュ |
| 6. router.push() | Client Componentで遷移 |
| 7. router.refresh() + router.push() | 非推奨（タイミング問題） |
| 8. window.location.href | 完全リロード |

### 別ページからの遷移検証

「別ページでTodoを追加」ボタンをクリックすると、`/add`ページに移動します。
そこでTodoを追加後、ホームに戻った際のRouter Cacheの挙動を検証できます。

## スクリプト

```bash
# 開発サーバー起動
npm run dev

# 本番ビルド
npm run build

# 本番サーバー起動
npm run start

# Lintチェック
npm run lint

# フォーマット
npm run format

# Lint + Format（自動修正）
npm run check

# データベース操作
npm run db:push      # スキーマをDBに反映
npm run db:generate  # マイグレーションファイル生成
npm run db:migrate   # マイグレーション実行
npm run db:studio    # Drizzle Studio（GUIツール）
```

## プロジェクト構造

```
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx           # ホーム（Todo一覧）
│   ├── globals.css
│   ├── add/
│   │   └── page.tsx       # Todo追加ページ
│   └── actions/
│       └── todos.ts       # Server Actions
├── components/
│   ├── todo-list.tsx      # Server Component（キャッシュ対象）
│   └── add-todo-form.tsx  # Client Component
├── db/
│   ├── schema.ts          # Drizzleスキーマ
│   └── index.ts           # DB接続
└── lib/
    └── db.ts              # リポジトリ
```

## 期待される結果

| パターン | ネットワークリクエスト | データ更新 |
|---------|---------------------|-----------|
| updateTag-only | なし | ❌ |
| revalidatePath-only | あり | ✅ |
| updateTag-revalidatePath | あり | ✅ |
| redirect-in-action | あり | ✅ |
| refresh-in-action | なし | ✅ |
| router-push | なし | ❌ |
| router-refresh-push | なし | ❌ |
| window-location | あり | ✅ |

## 参考リンク

- [Next.js Caching Documentation](https://nextjs.org/docs/app/guides/caching)
- [Server Actions Documentation](https://nextjs.org/docs/app/getting-started/updating-data)
- [Drizzle ORM Documentation](https://orm.drizzle.team/docs/overview)

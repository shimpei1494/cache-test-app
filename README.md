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

### 9つの検証パターン

| パターン | 説明 |
|---------|------|
| 0. キャッシュ無効化なし | 何もしない（比較用） |
| 1. updateTag()のみ | Data Cacheのみ無効化 |
| 2. revalidatePath()のみ | 全キャッシュ無効化（推奨） |
| 3. updateTag() + revalidatePath() | 両方使用（冗長だが安全） |
| 4. Server Actionでredirect() | 公式推奨パターン |
| 5. Server Actionでrefresh() | 現在ページのリフレッシュ |
| 6. router.push() | Client Componentで遷移 |
| 7. router.refresh() + router.push() | 非推奨（タイミング問題） |
| 8. window.location.href | 完全リロード |

### 別ページからの遷移検証

**ホームページから**「別ページでTodoを追加」ボタンをクリックすると、`/add`ページに移動します。

`/add`ページでは：
- 同じAddTodoFormコンポーネントを使用
- 各パターンでTodoを追加後、ホームに戻った際のRouter Cacheの挙動を検証可能
- `redirect()`パターンは自動的にホームに遷移
- 他のパターンは`router.push()`や`window.location.href`でホームに遷移
- ページ上部のLinkコンポーネントで戻ると、Router Cacheの影響を確認可能

**検証ポイント**:
- ホームに戻った時に、新しく追加したTodoがすぐに表示されるか
- ネットワークタブで再フェッチが発生しているか
- パターンごとのキャッシュ無効化の挙動の違い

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
│   ├── layout.tsx         # アプリケーションのルートレイアウト
│   ├── page.tsx           # ホームページ（Todo一覧表示）
│   ├── globals.css        # グローバルスタイル
│   ├── add/
│   │   └── page.tsx       # Todo追加専用ページ（別ページ遷移検証用）
│   └── actions/
│       └── todos.ts       # Server Actions（9パターンの実装）
├── components/
│   ├── todo-list.tsx      # Todo一覧表示（Server Component、キャッシュ対象）
│   └── add-todo-form.tsx  # Todo追加フォーム（Client Component）
├── db/
│   ├── schema.ts          # Drizzleスキーマ定義
│   └── index.ts           # libsqlクライアント初期化
└── lib/
    └── db.ts              # Todoリポジトリ（CRUD操作）
```

### 主要コンポーネントの説明

### ホームページでの追加（同一ページ）

| パターン | ネットワークリクエスト | データ更新 | 備考 |
|---------|---------------------|-----------|------|
| 0. キャッシュ無効化なし | なし | ❌ | 比較用ベースライン |
| 1. updateTag-only | なし | ❌ | Data Cacheのみ無効化、Router Cache残る |
| 2. revalidatePath-only | あり | ✅ | 推奨パターン |
| 3. updateTag-revalidatePath | あり | ✅ | 冗長だが安全 |
| 4. redirect-in-action | あり | ✅ | 公式推奨（同じページに遷移） |
| 5. refresh-in-action | なし | ✅ | 現在ページのリフレッシュ |
| 6. router-push | なし | ❌ | Router Cacheが残る |
| 7. router-refresh-push | なし | ❌ | タイミング問題あり |
| 8. window-location | あり | ✅ | 完全リロード |

### 別ページ（/add）からの追加

| パターン | ネットワークリクエスト | データ更新 | 備考 |
|---------|---------------------|-----------|------|
| 0. キャッシュ無効化なし | なし | ❌ | Router Cacheが使われる |
| 1. updateTag-only | なし | ❌ | Router Cacheが残る |
| 2. revalidatePath-only | あり | ✅ | Router Cacheも無効化 |
| 3. updateTag-revalidatePath | あり | ✅ | 確実に更新 |
| 4. redirect-in-action | あり | ✅ | ホームに自動遷移 |
| 5. refresh-in-action + push | あり | ✅ | refresh後に手動遷移 |
| 6. router-push | なし | ❌ | Router Cacheが使われる |
| 7. router-refresh-push | 不定 | 🔶 | タイミング依存 |
| 8. window-location | あり | ✅ | 完全リロードで確実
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

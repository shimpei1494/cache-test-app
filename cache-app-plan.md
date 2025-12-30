# Next.jsキャッシュ検証用Todoアプリ実装計画

## 目的

Next.js 16のキャッシュ挙動を体系的に検証するためのシンプルなTodoアプリを作成する。

## プロジェクト構造

```
cache-test-app/
├── package.json
├── biome.json             # Biome設定（Linter & Formatter）
├── next.config.ts
├── tsconfig.json
├── app/
│   ├── layout.tsx
│   ├── page.tsx              # Todo一覧ページ
│   ├── globals.css           # プレーンCSS（Tailwindなし）
│   └── actions/
│       └── todos.ts          # Server Actions（各種パターン）
├── components/
│   ├── todo-list.tsx         # Server Component（キャッシュ対象）
│   └── add-todo-form.tsx     # Client Component（各種遷移パターン）
└── lib/
    └── db.ts                 # インメモリDB（簡易実装）
```

## 機能仕様

### 1. Todo一覧画面（ホーム）

**表示内容：**
- Todo一覧（Server Componentでキャッシュ）
- 作成日時のタイムスタンプ表示（キャッシュ確認用）
- 現在のレンダリング時刻（キャッシュヒット/ミスの確認）

**機能：**
- Todoの追加（複数のパターンを選択可能）
- Todoの削除
- 完了/未完了の切り替え

### 2. 追加パターン選択機能

フォームで以下のパターンを選択してテストできるようにする：

```typescript
type AddPattern = 
  | 'updateTag-only'                    // updateTag()のみ
  | 'revalidatePath-only'               // revalidatePath()のみ
  | 'updateTag-revalidatePath'          // 両方使用
  | 'redirect-in-action'                // Server Actionでredirect()
  | 'refresh-in-action'                 // Server Actionでrefresh()
  | 'router-push'                       // Client Componentでrouter.push()
  | 'router-refresh-push'               // router.refresh() + router.push()
  | 'window-location'                   // window.location.href
```

### 3. デバッグ情報表示

画面上部に以下の情報を常時表示：

- 最終レンダリング時刻
- キャッシュ状態（推測）
- 最後に追加されたTodoのタイムスタンプ
- ネットワークリクエストの有無（ユーザーが目視確認）

## 実装コード

### 1. インメモリDB (`lib/db.ts`)

```typescript
export type Todo = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
};

// グローバル変数でデータを保持（開発環境用）
let todos: Todo[] = [
  {
    id: '1',
    title: '初期Todo',
    completed: false,
    createdAt: new Date(),
  },
];

export const db = {
  async getTodos(): Promise<Todo[]> {
    // 非同期をシミュレート
    await new Promise(resolve => setTimeout(resolve, 100));
    return [...todos];
  },

  async addTodo(title: string): Promise<Todo> {
    const newTodo: Todo = {
      id: Date.now().toString(),
      title,
      completed: false,
      createdAt: new Date(),
    };
    todos.unshift(newTodo);
    return newTodo;
  },

  async deleteTodo(id: string): Promise<void> {
    todos = todos.filter(t => t.id !== id);
  },

  async toggleTodo(id: string): Promise<void> {
    todos = todos.map(t =>
      t.id === id ? { ...t, completed: !t.completed } : t
    );
  },
};
```

### 2. Server Actions (`app/actions/todos.ts`)

```typescript
'use server';

import { cacheTag, updateTag, revalidatePath, refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';

export type AddPattern =
  | 'updateTag-only'
  | 'revalidatePath-only'
  | 'updateTag-revalidatePath'
  | 'redirect-in-action'
  | 'refresh-in-action'
  | 'router-push'
  | 'router-refresh-push'
  | 'window-location';

export type TodoResult = {
  success: boolean;
  error?: string;
  pattern?: AddPattern;
};

/**
 * Todoを取得（キャッシュされる）
 */
export async function getTodos() {
  'use cache';
  cacheTag('todos');
  
  console.log('[Server] getTodos called at:', new Date().toISOString());
  
  const todos = await db.getTodos();
  return {
    todos,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * パターン1: updateTag()のみ
 */
export async function addTodoUpdateTagOnly(title: string): Promise<TodoResult> {
  try {
    await db.addTodo(title);
    console.log('[Pattern] updateTag-only');
    
    updateTag('todos');
    
    return { success: true, pattern: 'updateTag-only' };
  } catch (error) {
    return { success: false, error: 'Failed to add todo' };
  }
}

/**
 * パターン2: revalidatePath()のみ
 */
export async function addTodoRevalidatePathOnly(title: string): Promise<TodoResult> {
  try {
    await db.addTodo(title);
    console.log('[Pattern] revalidatePath-only');
    
    revalidatePath('/');
    
    return { success: true, pattern: 'revalidatePath-only' };
  } catch (error) {
    return { success: false, error: 'Failed to add todo' };
  }
}

/**
 * パターン3: updateTag() + revalidatePath()
 */
export async function addTodoUpdateTagAndRevalidatePath(title: string): Promise<TodoResult> {
  try {
    await db.addTodo(title);
    console.log('[Pattern] updateTag-revalidatePath');
    
    updateTag('todos');
    revalidatePath('/');
    
    return { success: true, pattern: 'updateTag-revalidatePath' };
  } catch (error) {
    return { success: false, error: 'Failed to add todo' };
  }
}

/**
 * パターン4: redirect()使用
 */
export async function addTodoWithRedirect(title: string): Promise<never> {
  await db.addTodo(title);
  console.log('[Pattern] redirect-in-action');
  
  updateTag('todos');
  revalidatePath('/');
  redirect('/');
  
  // この行には到達しない
}

/**
 * パターン5: refresh()使用
 */
export async function addTodoWithRefresh(title: string): Promise<TodoResult> {
  try {
    await db.addTodo(title);
    console.log('[Pattern] refresh-in-action');
    
    updateTag('todos');
    refresh();
    
    return { success: true, pattern: 'refresh-in-action' };
  } catch (error) {
    return { success: false, error: 'Failed to add todo' };
  }
}

/**
 * Client Component用（router.push）
 */
export async function addTodoForRouterPush(title: string): Promise<TodoResult> {
  try {
    await db.addTodo(title);
    console.log('[Pattern] router-push (client will handle navigation)');
    
    updateTag('todos');
    revalidatePath('/');
    
    return { success: true, pattern: 'router-push' };
  } catch (error) {
    return { success: false, error: 'Failed to add todo' };
  }
}

/**
 * Todoの削除
 */
export async function deleteTodo(id: string): Promise<TodoResult> {
  try {
    await db.deleteTodo(id);
    
    updateTag('todos');
    revalidatePath('/');
    
    return { success: true };
  } catch (error) {
    return { success: false, error: 'Failed to delete todo' };
  }
}
```

### 3. Todo一覧コンポーネント (`components/todo-list.tsx`)

```typescript
import { getTodos } from '@/app/actions/todos';

export async function TodoList() {
  const { todos, fetchedAt } = await getTodos();
  const renderTime = new Date().toISOString();
  
  return (
    <div className="space-y-4">
      {/* デバッグ情報 */}
      <div className="bg-gray-100 p-4 rounded text-sm space-y-1">
        <div><strong>データ取得時刻:</strong> {fetchedAt}</div>
        <div><strong>レンダリング時刻:</strong> {renderTime}</div>
        <div><strong>Todo数:</strong> {todos.length}件</div>
        {todos[0] && (
          <div><strong>最新Todo:</strong> {todos[0].title} ({new Date(todos[0].createdAt).toLocaleTimeString()})</div>
        )}
      </div>
      
      {/* Todo一覧 */}
      <div className="space-y-2">
        {todos.length === 0 ? (
          <p className="text-gray-500">Todoがありません</p>
        ) : (
          todos.map(todo => (
            <div key={todo.id} className="border p-3 rounded flex justify-between items-center">
              <div>
                <div className={todo.completed ? 'line-through text-gray-500' : ''}>
                  {todo.title}
                </div>
                <div className="text-xs text-gray-400">
                  {new Date(todo.createdAt).toLocaleString()}
                </div>
              </div>
              <button
                className="text-red-500 hover:text-red-700 text-sm"
                onClick={() => {/* Client Componentで実装 */}}
              >
                削除
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
```

### 4. 追加フォーム (`components/add-todo-form.tsx`)

```typescript
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  addTodoUpdateTagOnly,
  addTodoRevalidatePathOnly,
  addTodoUpdateTagAndRevalidatePath,
  addTodoWithRedirect,
  addTodoWithRefresh,
  addTodoForRouterPush,
  type AddPattern,
} from '@/app/actions/todos';

const patterns: { value: AddPattern; label: string; description: string }[] = [
  {
    value: 'updateTag-only',
    label: '1. updateTag()のみ',
    description: 'Data Cacheのみ無効化。Router Cacheは残る。',
  },
  {
    value: 'revalidatePath-only',
    label: '2. revalidatePath()のみ',
    description: '全キャッシュ無効化。推奨パターン。',
  },
  {
    value: 'updateTag-revalidatePath',
    label: '3. updateTag() + revalidatePath()',
    description: '両方使用。冗長だが安全。',
  },
  {
    value: 'redirect-in-action',
    label: '4. Server Actionでredirect()',
    description: '公式推奨。revalidatePath()後にredirect()。',
  },
  {
    value: 'refresh-in-action',
    label: '5. Server Actionでrefresh()',
    description: '現在ページのリフレッシュ（遷移なし用）。',
  },
  {
    value: 'router-push',
    label: '6. router.push()',
    description: 'Client Componentで遷移。',
  },
  {
    value: 'router-refresh-push',
    label: '7. router.refresh() + router.push()',
    description: '非推奨。タイミング問題あり。',
  },
  {
    value: 'window-location',
    label: '8. window.location.href',
    description: '完全リロード。確実だが遅い。',
  },
];

export function AddTodoForm() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [pattern, setPattern] = useState<AddPattern>('revalidatePath-only');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<string>('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    
    setIsSubmitting(true);
    setLastResult('');
    
    try {
      console.log(`[Client] Submitting with pattern: ${pattern}`);
      const startTime = Date.now();
      
      switch (pattern) {
        case 'updateTag-only':
          await addTodoUpdateTagOnly(title);
          router.push('/');
          break;
          
        case 'revalidatePath-only':
          await addTodoRevalidatePathOnly(title);
          router.push('/');
          break;
          
        case 'updateTag-revalidatePath':
          await addTodoUpdateTagAndRevalidatePath(title);
          router.push('/');
          break;
          
        case 'redirect-in-action':
          await addTodoWithRedirect(title);
          // redirect()によりここには到達しない
          break;
          
        case 'refresh-in-action':
          await addTodoWithRefresh(title);
          // ページ遷移なし（現在ページをリフレッシュ）
          break;
          
        case 'router-push':
          await addTodoForRouterPush(title);
          router.push('/');
          break;
          
        case 'router-refresh-push':
          await addTodoForRouterPush(title);
          router.refresh();
          router.push('/');
          break;
          
        case 'window-location':
          await addTodoForRouterPush(title);
          window.location.href = '/';
          break;
      }
      
      const elapsed = Date.now() - startTime;
      setLastResult(`成功（${elapsed}ms）- ネットワークタブを確認`);
      setTitle('');
      
    } catch (error) {
      console.error('[Client] Error:', error);
      // redirect()のエラーは再throw
      if (error && typeof error === 'object' && 'digest' in error) {
        throw error;
      }
      setLastResult('エラーが発生しました');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 border p-4 rounded">
      <h2 className="text-xl font-bold">Todoを追加</h2>
      
      {/* パターン選択 */}
      <div className="space-y-2">
        <label className="block font-medium">テストパターン:</label>
        <select
          value={pattern}
          onChange={(e) => setPattern(e.target.value as AddPattern)}
          className="w-full border p-2 rounded"
        >
          {patterns.map(p => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <p className="text-sm text-gray-600">
          {patterns.find(p => p.value === pattern)?.description}
        </p>
      </div>
      
      {/* 入力フォーム */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Todoを入力..."
          className="w-full border p-2 rounded"
          disabled={isSubmitting}
        />
        <button
          type="submit"
          disabled={isSubmitting || !title.trim()}
          className="w-full bg-blue-500 text-white p-2 rounded disabled:bg-gray-300"
        >
          {isSubmitting ? '追加中...' : '追加'}
        </button>
      </form>
      
      {/* 結果表示 */}
      {lastResult && (
        <div className="text-sm text-green-600 bg-green-50 p-2 rounded">
          {lastResult}
        </div>
      )}
      
      {/* 確認ポイント */}
      <div className="text-xs bg-yellow-50 p-3 rounded space-y-1">
        <div className="font-bold">確認ポイント:</div>
        <ul className="list-disc list-inside space-y-1">
          <li>ブラウザのネットワークタブでリクエストの有無を確認</li>
          <li>「データ取得時刻」が更新されているか確認</li>
          <li>追加したTodoがすぐに表示されるか確認</li>
          <li>複数回試して挙動の一貫性を確認</li>
        </ul>
      </div>
    </div>
  );
}
```

### 5. メインページ (`app/page.tsx`)

```typescript
import { Suspense } from 'react';
import { TodoList } from '@/components/todo-list';
import { AddTodoForm } from '@/components/add-todo-form';

export default function Home() {
  return (
    <main className="container mx-auto max-w-4xl p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">
          Next.js キャッシュ検証用Todoアプリ
        </h1>
        <p className="text-gray-600">
          各種キャッシュ無効化パターンの挙動を確認できます
        </p>
      </div>
      
      {/* 注意事項 */}
      <div className="bg-blue-50 border border-blue-200 p-4 rounded">
        <h3 className="font-bold mb-2">使い方:</h3>
        <ol className="list-decimal list-inside space-y-1 text-sm">
          <li>ブラウザの開発者ツール（F12）を開く</li>
          <li>Networkタブを選択し、「Preserve log」にチェック</li>
          <li>テストパターンを選択してTodoを追加</li>
          <li>ネットワークリクエストとデータ更新を確認</li>
          <li>複数のパターンを試して比較する</li>
        </ol>
      </div>
      
      {/* 追加フォーム */}
      <AddTodoForm />
      
      {/* Todo一覧 */}
      <div>
        <h2 className="text-2xl font-bold mb-4">Todo一覧</h2>
        <Suspense fallback={<div>読み込み中...</div>}>
          <TodoList />
        </Suspense>
      </div>
    </main>
  );
}
```

### 6. 最小限のCSS (`app/globals.css`)

**推奨：Tailwindを使わないバージョン**

このプロジェクトではキャッシュの挙動確認が目的なので、**Tailwindを使わない方がシンプル**です：
- 依存関係が少ない
- セットアップが早い
- CSSの問題とキャッシュの問題を切り分けやすい
- デバッグがシンプル

```css
/* ベーススタイル */
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  line-height: 1.5;
  background: #f9fafb;
  color: #111827;
}

main {
  max-width: 64rem;
  margin: 0 auto;
  padding: 2rem 1rem;
}

/* ユーティリティ（Tailwindクラスと同じ名前） */
.space-y-2 > * + * { margin-top: 0.5rem; }
.space-y-4 > * + * { margin-top: 1rem; }
.space-y-8 > * + * { margin-top: 2rem; }

.border { border: 1px solid #e5e7eb; }
.rounded { border-radius: 0.5rem; }

.p-4 { padding: 1rem; }
.p-8 { padding: 2rem; }

.bg-gray-100 { background-color: #f3f4f6; }
.bg-blue-50 { background-color: #eff6ff; }
.bg-yellow-50 { background-color: #fefce8; }
.bg-blue-500 { background-color: #3b82f6; }
.bg-white { background-color: #fff; }

.text-xs { font-size: 0.75rem; }
.text-sm { font-size: 0.875rem; }
.text-xl { font-size: 1.25rem; }
.text-2xl { font-size: 1.5rem; }
.text-3xl { font-size: 1.875rem; }

.text-white { color: #fff; }
.text-gray-400 { color: #9ca3af; }
.text-gray-500 { color: #6b7280; }
.text-red-500 { color: #ef4444; }
.text-green-600 { color: #16a34a; }

.font-bold { font-weight: 700; }
.font-medium { font-weight: 500; }
.line-through { text-decoration: line-through; }

button {
  cursor: pointer;
  border: none;
  font-family: inherit;
  transition: opacity 0.15s;
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

button:not(:disabled):hover {
  opacity: 0.9;
}

select, input[type="text"] {
  font-family: inherit;
  border: 1px solid #e5e7eb;
  padding: 0.5rem;
  border-radius: 0.375rem;
}

.w-full { width: 100%; }
.flex { display: flex; }
.justify-between { justify-content: space-between; }
.items-center { align-items: center; }
```

**（オプション）Tailwindを使いたい場合:**

Tailwindを使う場合は以下の内容で：

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

ただし、以下のセットアップが追加で必要：
- `npm install -D tailwindcss postcss autoprefixer`
- `npx tailwindcss init -p`
- `tailwind.config.ts`の設定

**検証目的ではTailwindなしを推奨します。**
```

### 7. Layout (`app/layout.tsx`)

```typescript
import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Next.js Cache Verification App',
  description: 'Testing Next.js cache invalidation patterns',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
```

### 8. Next.js設定 (`next.config.ts`)

```typescript
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // キャッシュ検証のためログを有効化
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  
  experimental: {
    // 必要に応じて設定
  },
};

export default nextConfig;
```

### 9. TypeScript設定 (`tsconfig.json`)

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [
      {
        "name": "next"
      }
    ],
    "paths": {
      "@/*": ["./*"]
    }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

### 10. Biome設定 (`biome.json`)

```json
{
  "$schema": "https://biomejs.dev/schemas/2.3.8/schema.json",
  "vcs": {
    "enabled": true,
    "clientKind": "git",
    "useIgnoreFile": true
  },
  "files": {
    "ignoreUnknown": false
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 120,
    "formatWithErrors": false
  },
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "correctness": {
        "useExhaustiveDependencies": "warn"
      },
      "style": {
        "useImportType": "error"
      },
      "suspicious": {
        "noUnknownAtRules": {
          "level": "warn",
          "options": {
            "ignore": ["custom-variant", "theme", "apply"]
          }
        }
      }
    }
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "double",
      "jsxQuoteStyle": "double",
      "semicolons": "always",
      "trailingCommas": "all",
      "arrowParentheses": "always"
    }
  },
  "css": {
    "formatter": {
      "enabled": true,
      "indentStyle": "space",
      "indentWidth": 2,
      "lineWidth": 120
    }
  },
  "json": {
    "formatter": {
      "enabled": true,
      "indentStyle": "space",
      "indentWidth": 2,
      "lineWidth": 120,
      "trailingCommas": "none"
    }
  },
  "assist": {
    "enabled": true,
    "actions": {
      "source": {
        "organizeImports": "on"
      }
    }
  }
}
```

### 11. .gitignore

```
# dependencies
/node_modules
/.pnp
.pnp.js

# testing
/coverage

# next.js
/.next/
/out/

# production
/build

# misc
.DS_Store
*.pem

# debug
npm-debug.log*
yarn-debug.log*
yarn-error.log*

# local env files
.env*.local

# vercel
.vercel

# typescript
*.tsbuildinfo
next-env.d.ts
```

### 12. package.json

```json
{
  "name": "cache-test-app",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "biome lint .",
    "format": "biome format --write .",
    "check": "biome check --write ."
  },
  "dependencies": {
    "next": "^16.1.1",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@biomejs/biome": "^2.3.8",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "typescript": "^5"
  }
}
```

**注意:** Linter/FormatterはBiomeを使用します（ESLintより高速）。

---

## セットアップ手順

### 推奨：Tailwindなしでシンプルに

**このプロジェクトではTailwindを使わないことを強く推奨します：**

- **Next.js 15以前は動作しません**（MCPやrefresh()がない）
- **Next.js 16.0.0以降を使用**してください
- ベータバージョンは避け、安定版を使用

確認方法：
```bash
npm list next
# next@16.1.1 などと表示されればOK
```

### 2. 開発環境での注意

**Fast Refreshについて:**
- コード変更時に自動リロードされます
- キャッシュ挙動のテスト中は**コードを変更しない**でください
- テスト中は保存せず、完成してから保存

**ブラウザキャッシュについて:**
- 開発者ツールで「Disable cache」にチェック推奨
- これはブラウザのHTTPキャッシュのみ無効化
- Next.jsのRouter Cacheは別物なので影響なし

**ハードリフレッシュ:**
- Cmd+Shift+R（Mac）/ Ctrl+Shift+R（Windows）
- すべてのキャッシュをクリア
- テストをリセットしたい時に使用

### 3. TypeScriptのエラーについて

`redirect()`の型エラーが出る場合：

```typescript
// ❌ これはTypeScriptエラーになる
export async function addTodoWithRedirect(title: string): Promise<TodoResult> {
  redirect('/');  // TypeScriptエラー: never型を返す
}

// ✅ 正しい型定義
export async function addTodoWithRedirect(title: string): Promise<never> {
  redirect('/');  // OK
}
```

### 4. エラーハンドリング

`redirect()`は`NEXT_REDIRECT`エラーをthrowします。これは正常動作です：

```typescript
try {
  await addTodoWithRedirect(title);
} catch (error) {
  // redirect()のエラーは再throw（Next.jsが処理）
  if (error && typeof error === 'object' && 'digest' in error) {
    throw error;  // 必須！
  }
  // その他のエラーのみ処理
  console.error('Real error:', error);
}
```

### 5. インメモリDBの制限

- サーバー再起動でデータがリセットされます
- 本番環境では使用できません
- 複数タブで開くとデータが共有されます
- これは検証用の簡易実装です

### 6. Suspenseについて

```typescript
// ✅ 正しい使い方
<Suspense fallback={<div>読み込み中...</div>}>
  <TodoList />  {/* async Server Component */}
</Suspense>

// ❌ 間違い: Client Componentを囲む
<Suspense fallback={<div>読み込み中...</div>}>
  <AddTodoForm />  {/* 'use client' コンポーネント */}
</Suspense>
```

### 7. コンソールログの確認

**サーバーログ（ターミナル）:**
```
[Server] getTodos called at: 2025-12-30T12:34:56.789Z
[Pattern] revalidatePath-only
```

**クライアントログ（ブラウザ）:**
```
[Client] Submitting with pattern: revalidatePath-only
```

両方を確認して、処理の流れを追跡してください。

---

## トラブルシューティング

### 1. **サーバーログを確認**
   - ターミナルに`[Server] getTodos called`が出力されているか
   - `[Pattern] xxx`が出力されているか

2. **ネットワークタブでリクエストを確認**
   - リクエストが送信されているか
   - レスポンスのステータスコード（200, 303など）
   - RSC Payload（React Server Component）のレスポンス

3. **ハードリフレッシュ**
   検証結果の記録方法

### テスト結果シート

各パターンをテストし、以下のフォーマットで記録してください：

```markdown
## テスト結果

**テスト環境:**
- Next.js: 16.1.1
- React: 19.0.0
- ブラウザ: Chrome 131
- 日時: 2025-12-30

### パターン1: updateTag-only

**実行結果:**
- ネットワークリクエスト: なし
- データ更新: ❌
- データ取得時刻: 変わらず
- Todo表示: 古いまま

**結論:**
Router Cacheが無効化されないため、データが更新されない。

---

### パターン2: revalidatePath-only

**実行結果:**
- ネットワークリクエスト: あり（RSC Payload取得）
- データ更新: ✅
- データ取得時刻: 更新された
- Todo表示: 新しいTodoが表示

**結論:**
期待通りに動作。推奨パターン。

---

（以下同様に記録）
```

## 追加の検証項目

### 1. タイミングテスト

複数回連続で実行してタイミング問題を確認：

```typescript
// 5回連続で実行
for (let i = 0; i < 5; i++) {
  await addTodo(`Test ${i}`);
  await new Promise(r => setTimeout(r, 100));
}
```

### 2. 異なるブラウザでのテスト

- Chrome
- Firefox
- Safari
- Edge

ブラウザによって挙動が異なる可能性があります。

### 3. 本番ビルドでのテスト

```bash
npm run build
npm run start
```

開発モードと本番モードで挙動が異なる場合があります。

### 4. ネットワーク遅延のシミュレーション

開発者ツール → Network → Throttling → Slow 3G

遅いネットワークでの挙動を確認。

## よくある質問

**Q: なぜupdateTag()だけでは動作しないのか？**

A: updateTag()はData Cacheのみを無効化します。Router Cache（クライアント側）は無効化されないため、古いキャッシュが使われます。

**Q: revalidatePath()とrevalidateTag()の違いは？**

A: 
- `revalidatePath()`: 特定のパスに関連するすべてのキャッシュを無効化
- `revalidateTag()`: 特定のタグが付いたキャッシュのみを無効化

**Q: redirect()を使わずにrouter.push()ではダメか？**

A: router.push()でも動作しますが、Server Action内でrevalidatePath()を呼んだ後、Client Componentでrouter.push()を呼ぶ形になります。redirect()の方がシンプルです。

**Q: window.location.hrefは推奨されないのか？**

A: 完全リロードなので確実ですが、UXが悪い（遅い）ため、revalidatePath() + redirect()が推奨されます。

**Q: 本番環境でも同じ挙動になるか？**

A: 基本的には同じですが、本番ビルドではキャッシュがより積極的に使われるため、revalidateの重要性が増します。

## デプロイ時の注意事項

### Vercelにデプロイする場合

```bash
# Vercelにログイン
vercel login

# デプロイ
vercel
```

**注意:**
- インメモリDBは使えません（サーバーレス環境）
- 永続化が必要なら、Vercel KVやPostgreSQLを使用
- キャッシュの挙動は開発環境と若干異なる可能性

### 環境変数（必要な場合）

```.env.local
# デバッグ用
NEXT_PUBLIC_DEBUG_MODE=true
```

## 参考リンク

- [Next.js Caching Documentation](https://nextjs.org/docs/app/guides/caching)
- [Server Actions Documentation](https://nextjs.org/docs/app/getting-started/updating-data)
- [revalidatePath API](https://nextjs.org/docs/app/api-reference/functions/revalidatePath)
- [redirect API](https://nextjs.org/docs/app/api-reference/functions/redirect)
- [refresh API](https://nextjs.org/docs/app/api-reference/functions/refresh)

## まとめ

このアプリで各種キャッシュ無効化パターンを体系的にテストし、実際の挙動を確認できます。

**推奨される検証の流れ:**

1. アプリをセットアップ
2. 開発者ツールを開く（Networkタブ）
3. 各パターンを1つずつテスト
4. 結果を記録
5. ブラウザやネットワーク条件を変えて再テスト
6. 本番ビルドでも確認
7. 最適なパターンを特定

この検証結果を元に、実際のプロジェクトで適切なキャッシュ戦略を選択してください
4. **ブラウザキャッシュを完全にクリア**
   - 開発者ツール → Application → Storage → Clear site data

5. **開発サーバーを再起動**
   - Ctrl+C → `npm run dev`
   - インメモリDBがリセットされる

### redirect()がエラーになる場合

**これは正常な動作です！**

```
Error: NEXT_REDIRECT
  digest: "NEXT_REDIRECT;replace;/;303"
```

- Next.jsの内部エラー（フレームワークが処理）
- エラーを**再throw**することで正しく動作する
- キャッチして握りつぶすと動作しない

### TypeScriptエラーが出る場合

**エラー例:**
```
Type 'Promise<never>' is not assignable to type 'Promise<TodoResult>'
```

**解決策:**
```typescript
// ❌ 間違い
export async function addTodoWithRedirect(title: string): Promise<TodoResult>

// ✅ 正しい
export async function addTodoWithRedirect(title: string): Promise<never>
```

### ビルドエラーが出る場合

```bash
npm run build
```

よくあるエラー：
- `'use cache' is not defined` → Next.js 16を使用しているか確認
- `Cannot find module '@/lib/db'` → パスエイリアスの設定確認
- `refresh is not exported from 'next/cache'` → Next.jsのバージョン確認

### パフォーマンスが遅い場合

開発モードは遅いです：
- 本番ビルドでテスト: `npm run build && npm run start`
- ただし、キャッシュの挙動が変わる可能性あり

### データベースのリセット方法

インメモリDBをリセット：
```bash
# 開発サーバーを再起動
Ctrl+C
npm run dev
```

または、`lib/db.ts`に追加：
```typescript
export const resetDb = () => {
  todos = [];
};
```

---

## セットアップ手順

### 推奨：Tailwindなしでシンプルに

**このプロジェクトではTailwindを使わないことを強く推奨します：**

✅ **メリット:**
- 依存関係が少なく、セットアップが高速
- CSSの問題とNext.jsキャッシュの問題を切り分けやすい
- Tailwindのビルドプロセスが介在しない
- デバッグがシンプル
- コピペで即動作

❌ **Tailwindを使うと:**
- PostCSS、Autoprefixerの設定が必要
- `tailwind.config.ts`の設定が必要
- ビルド時間が増える
- 検証に関係ない複雑さが増す

```bash
# 1. 新しいNext.jsプロジェクトを作成（Tailwindなし・ESLintなし）
npx create-next-app@latest cache-test-app \
  --typescript \
  --app \
  --no-tailwind \
  --no-eslint \
  --import-alias "@/*"

# 2. プロジェクトディレクトリに移動
cd cache-test-app

# 3. Next.js 16の特定バージョンとBiomeをインストール（重要！）
npm install next@16.1.1 react@19 react-dom@19
npm install -D @biomejs/biome

# 4. 上記のファイルをすべて作成
# - app/layout.tsx
# - app/page.tsx
# - app/actions/todos.ts
# - components/todo-list.tsx
# - components/add-todo-form.tsx
# - lib/db.ts
# - app/globals.css（上記のTailwindなし版を使用）
# - next.config.ts
# - biome.json（上記のBiome設定）

# 5. （オプション）コードをフォーマット
npm run format

# 6. 開発サーバーを起動
npm run dev

# 6. ブラウザで http://localhost:3000 を開く
```

### （参考）Tailwindを使う場合の追加手順

どうしてもTailwindを使いたい場合：

```bash
# プロジェクト作成時に --tailwind を指定
npx create-next-app@latest cache-test-app \
  --typescript \
  --app \
  --tailwind \
  --import-alias "@/*"

# または、後から追加
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

# globals.cssの内容を以下に変更
# @tailwind base;
# @tailwind components;
# @tailwind utilities;
```

**ただし、検証目的では不要な複雑さなので推奨しません。**

---

## 重要な注意事項

### Next.js 16が必須

- **Next.js 15以前は動作しません**（MCPやrefresh()がない）
- **Next.js 16.0.0以降を使用**してください
- ベータバージョンは避け、安定版を使用

確認方法：
```bash
npm list next
# next@16.1.1 などと表示されればOK
```

### 開発環境での注意

**Fast Refreshについて:**
- コード変更時に自動リロードされます
- キャッシュ挙動のテスト中は**コードを変更しない**でください
- テスト中は保存せず、完成してから保存

**ブラウザキャッシュについて:**
- 開発者ツールで「Disable cache」にチェック推奨
- これはブラウザのHTTPキャッシュのみ無効化
- Next.jsのRouter Cacheは別物なので影響なし

**ハードリフレッシュ:**
- Cmd+Shift+R（Mac）/ Ctrl+Shift+R（Windows）
- すべてのキャッシュをクリア
- テストをリセットしたい時に使用

### TypeScriptのエラーについて

1. **ベースライン確認**
   - ページを開いて初期状態を確認
   - ネットワークタブをクリア

2. **各パターンのテスト**
   - パターンを選択してTodoを追加
   - ネットワークタブでリクエストを確認
   - データ取得時刻が更新されているか確認
   - 追加したTodoが表示されているか確認

3. **結果の記録**
   - リクエストの有無
   - データの更新状況
   - ページ遷移の速度感

4. **比較と分析**
   - どのパターンが最も確実か
   - どのパターンが最も高速か
   - 推奨パターンの特定

## 期待される結果

| パターン | リクエスト | データ更新 | 備考 |
|---------|----------|-----------|------|
| updateTag-only | なし | ❌ | Router Cacheが残る |
| revalidatePath-only | あり | ✅ | 推奨パターン |
| updateTag-revalidatePath | あり | ✅ | 冗長だが確実 |
| redirect-in-action | あり | ✅ | 公式推奨 |
| refresh-in-action | なし | ✅ | 現在ページのみ |
| router-push | なし | ❌ | Router Cacheが残る |
| router-refresh-push | なし | ❌ | タイミング問題 |
| window-location | あり | ✅ | 完全リロード |

## トラブルシューティング

### データが更新されない場合

1. サーバーログを確認（`console.log`の出力）
2. ネットワークタブでリクエストを確認
3. ハードリフレッシュ（Ctrl+Shift+R / Cmd+Shift+R）
4. ブラウザキャッシュをクリア

### redirect()がエラーになる場合

- これは正常な動作（`NEXT_REDIRECT`エラー）
- エラーを再throwすることでNext.jsが処理する

## まとめ

このアプリで各種キャッシュ無効化パターンを体系的にテストし、実際の挙動を確認できます。結果をmdファイルに記録して、最適なパターンを特定しましょう。

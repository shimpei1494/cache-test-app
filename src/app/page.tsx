import Link from "next/link";
import { Suspense } from "react";
import { AddTodoForm } from "@/components/add-todo-form";
import { TodoList } from "@/components/todo-list";

export default function Home() {
  return (
    <main className="container mx-auto max-w-4xl p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">Next.js キャッシュ検証用Todoアプリ</h1>
        <p className="text-gray-600">各種キャッシュ無効化パターンの挙動を確認できます</p>
      </div>

      {/* 別ページでの追加リンク */}
      <div className="bg-green-50 border border-green-200 p-4 rounded">
        <h3 className="font-bold mb-2">別ページからの遷移検証:</h3>
        <p className="text-sm mb-2">別ページでTodoを追加し、ホームに戻った際のRouter Cacheの挙動を検証できます。</p>
        <Link href="/add" className="inline-block bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600">
          別ページでTodoを追加 →
        </Link>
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

import Link from "next/link";
import { AddTodoForm } from "@/components/add-todo-form";

export default function AddTodoPage() {
  return (
    <main className="container mx-auto max-w-4xl p-8 space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">Todo新規追加</h1>
        <p className="text-gray-600">別ページからの遷移時のキャッシュ挙動を検証できます</p>
      </div>

      {/* 戻るリンク */}
      <div>
        <Link href="/" className="text-blue-500 hover:underline">
          ← ホームに戻る（Linkコンポーネント）
        </Link>
      </div>

      {/* 注意事項 */}
      <div className="bg-blue-50 border border-blue-200 p-4 rounded">
        <h3 className="font-bold mb-2">検証ポイント:</h3>
        <ul className="list-disc list-inside space-y-1 text-sm">
          <li>各パターンで追加後、ホームに戻った時に新しいTodoが表示されるか</li>
          <li>redirect()パターンは自動的にホームに遷移する</li>
          <li>他のパターンはrouter.push()やwindow.locationでホームに遷移</li>
          <li>上のLinkをクリックして戻ると、Router Cacheが使われる可能性がある</li>
        </ul>
      </div>

      {/* 追加フォーム */}
      <AddTodoForm redirectTo="/" />
    </main>
  );
}

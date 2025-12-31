"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  type AddPattern,
  addTodoForRouterPush,
  addTodoNoRevalidation,
  addTodoRevalidatePathOnly,
  addTodoUpdateTagAndRevalidatePath,
  addTodoUpdateTagOnly,
  addTodoWithRedirect,
  addTodoWithRefresh,
} from "@/app/actions/todos";

const patterns: { value: AddPattern; label: string; description: string }[] = [
  {
    value: "no-revalidation",
    label: "0. キャッシュ無効化なし",
    description: "何もしない。キャッシュが残る。",
  },
  {
    value: "updateTag-only",
    label: "1. updateTag()のみ",
    description: "Data Cacheのみ無効化。Router Cacheは残る。",
  },
  {
    value: "revalidatePath-only",
    label: "2. revalidatePath()のみ",
    description: "全キャッシュ無効化。推奨パターン。",
  },
  {
    value: "updateTag-revalidatePath",
    label: "3. updateTag() + revalidatePath()",
    description: "両方使用。冗長だが安全。",
  },
  {
    value: "redirect-in-action",
    label: "4. Server Actionでredirect()",
    description: "公式推奨。revalidatePath()後にredirect()。",
  },
  {
    value: "refresh-in-action",
    label: "5. Server Actionでrefresh()",
    description: "現在ページのリフレッシュ（遷移なし用）。",
  },
  {
    value: "router-push",
    label: "6. router.push()",
    description: "Client Componentで遷移。",
  },
  {
    value: "router-refresh-push",
    label: "7. router.refresh() + router.push()",
    description: "非推奨。タイミング問題あり。",
  },
  {
    value: "window-location",
    label: "8. window.location.href",
    description: "完全リロード。確実だが遅い。",
  },
];

type AddTodoFormProps = {
  /** ホームページと同じ画面かどうか。falseの場合は別ページからの遷移 */
  redirectTo?: string;
};

export function AddTodoForm({ redirectTo }: AddTodoFormProps) {
  const isSamePage = !redirectTo;
  const targetPath = redirectTo || "/";
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [pattern, setPattern] = useState<AddPattern>("revalidatePath-only");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<string>("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    setLastResult("");

    try {
      console.log(`[Client] Submitting with pattern: ${pattern}`);
      const startTime = Date.now();

      switch (pattern) {
        case "no-revalidation": {
          const result = await addTodoNoRevalidation(title);
          if (!result.success) throw new Error(result.error);
          // Server Actionで何もしていないので、リフレッシュなし
          break;
        }
        case "updateTag-only":
          await addTodoUpdateTagOnly(title);
          router.push(targetPath);
          break;

        case "revalidatePath-only":
          await addTodoRevalidatePathOnly(title);
          router.push(targetPath);
          break;

        case "updateTag-revalidatePath":
          await addTodoUpdateTagAndRevalidatePath(title);
          router.push(targetPath);
          break;

        case "redirect-in-action":
          await addTodoWithRedirect(title);
          // redirect()によりここには到達しない
          break;

        case "refresh-in-action":
          await addTodoWithRefresh(title);
          // 同じページの場合はリフレッシュのみ、別ページの場合は遷移も
          if (!isSamePage) {
            router.push(targetPath);
          }
          break;

        case "router-push":
          await addTodoForRouterPush(title);
          router.push(targetPath);
          break;

        case "router-refresh-push":
          await addTodoForRouterPush(title);
          router.refresh();
          router.push(targetPath);
          break;

        case "window-location":
          await addTodoForRouterPush(title);
          window.location.href = targetPath;
          break;
      }

      const elapsed = Date.now() - startTime;
      setLastResult(`成功（${elapsed}ms）- ネットワークタブを確認`);
      setTitle("");
    } catch (error) {
      console.error("[Client] Error:", error);
      // redirect()のエラーは再throw
      if (error && typeof error === "object" && "digest" in error) {
        throw error;
      }
      setLastResult("エラーが発生しました");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 border p-4 rounded">
      <h2 className="text-xl font-bold">Todoを追加</h2>

      {/* パターン選択 */}
      <div className="space-y-2">
        <label htmlFor="pattern-select" className="block font-medium">
          テストパターン:
        </label>
        <select
          id="pattern-select"
          value={pattern}
          onChange={(e) => setPattern(e.target.value as AddPattern)}
          className="w-full border p-2 rounded"
        >
          {patterns.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
        <p className="text-sm text-gray-600">{patterns.find((p) => p.value === pattern)?.description}</p>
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
          {isSubmitting ? "追加中..." : "追加"}
        </button>
      </form>

      {/* 結果表示 */}
      {lastResult && <div className="text-sm text-green-600 bg-green-50 p-2 rounded">{lastResult}</div>}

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

"use server";

import { cacheLife, cacheTag, refresh, revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { todoRepository } from "@/lib/db";

export type AddPattern =
  | "no-revalidation"
  | "updateTag-only"
  | "revalidatePath-only"
  | "updateTag-revalidatePath"
  | "redirect-in-action"
  | "refresh-in-action"
  | "router-push"
  | "router-refresh-push"
  | "window-location";

export type TodoResult = {
  success: boolean;
  error?: string;
  pattern?: AddPattern;
};

/**
 * Todoを取得（キャッシュされる）
 */
export async function getTodos() {
  "use cache";
  cacheLife("weeks");
  cacheTag("todos");

  console.log("[Server] getTodos called at:", new Date().toISOString());

  const todos = await todoRepository.getTodos();
  const now = new Date().toISOString();
  return {
    todos,
    fetchedAt: now,
    renderTime: now,
  };
}

/**
 * パターン1: キャッシュ無効化なし
 */
export async function addTodoNoRevalidation(title: string): Promise<TodoResult> {
  try {
    await todoRepository.addTodo(title);
    console.log("[Pattern] no-revalidation");

    // 何もしない

    return { success: true, pattern: "no-revalidation" };
  } catch (_error) {
    return { success: false, error: "Failed to add todo" };
  }
}

/**
 * パターン2: updateTag()のみ
 */
export async function addTodoUpdateTagOnly(title: string): Promise<TodoResult> {
  try {
    await todoRepository.addTodo(title);
    console.log("[Pattern] updateTag-only");

    updateTag("todos");

    return { success: true, pattern: "updateTag-only" };
  } catch (_error) {
    return { success: false, error: "Failed to add todo" };
  }
}

/**
 * パターン3: revalidatePath()のみ
 */
export async function addTodoRevalidatePathOnly(title: string): Promise<TodoResult> {
  try {
    await todoRepository.addTodo(title);
    console.log("[Pattern] revalidatePath-only");

    revalidatePath("/");

    return { success: true, pattern: "revalidatePath-only" };
  } catch (_error) {
    return { success: false, error: "Failed to add todo" };
  }
}

/**
 * パターン4: updateTag() + revalidatePath()
 */
export async function addTodoUpdateTagAndRevalidatePath(title: string): Promise<TodoResult> {
  try {
    await todoRepository.addTodo(title);
    console.log("[Pattern] updateTag-revalidatePath");

    updateTag("todos");
    revalidatePath("/");

    return { success: true, pattern: "updateTag-revalidatePath" };
  } catch (_error) {
    return { success: false, error: "Failed to add todo" };
  }
}

/**
 * パターン5: redirect()使用
 */
export async function addTodoWithRedirect(title: string): Promise<never> {
  await todoRepository.addTodo(title);
  console.log("[Pattern] redirect-in-action");

  updateTag("todos");
  revalidatePath("/");
  redirect("/");

  // この行には到達しない
}

/**
 * パターン6: refresh()使用
 */
export async function addTodoWithRefresh(title: string): Promise<TodoResult> {
  try {
    await todoRepository.addTodo(title);
    console.log("[Pattern] refresh-in-action");

    updateTag("todos");
    refresh();

    return { success: true, pattern: "refresh-in-action" };
  } catch (_error) {
    return { success: false, error: "Failed to add todo" };
  }
}

/**
 * Client Component用（router.push）
 */
export async function addTodoForRouterPush(title: string): Promise<TodoResult> {
  try {
    await todoRepository.addTodo(title);
    console.log("[Pattern] router-push (client will handle navigation)");

    updateTag("todos");
    revalidatePath("/");

    return { success: true, pattern: "router-push" };
  } catch (_error) {
    return { success: false, error: "Failed to add todo" };
  }
}

/**
 * Todoの削除
 */
export async function deleteTodo(id: string): Promise<TodoResult> {
  try {
    await todoRepository.deleteTodo(id);

    updateTag("todos");
    revalidatePath("/");

    return { success: true };
  } catch (_error) {
    return { success: false, error: "Failed to delete todo" };
  }
}

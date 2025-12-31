import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import type { NewTodo, Todo } from "@/db/schema";
import { todosTable } from "@/db/schema";

// Re-export types
export type { Todo, NewTodo };

export const todoRepository = {
  async getTodos(): Promise<Todo[]> {
    const todos = await db.select().from(todosTable).orderBy(desc(todosTable.createdAt));
    return todos;
  },

  async addTodo(title: string): Promise<Todo> {
    const newTodo: NewTodo = {
      id: Date.now().toString(),
      title,
      completed: false,
      createdAt: new Date(),
    };
    await db.insert(todosTable).values(newTodo);
    return newTodo as Todo;
  },

  async deleteTodo(id: string): Promise<void> {
    await db.delete(todosTable).where(eq(todosTable.id, id));
  },

  async toggleTodo(id: string): Promise<void> {
    const todo = await db.select().from(todosTable).where(eq(todosTable.id, id)).get();
    if (todo) {
      await db.update(todosTable).set({ completed: !todo.completed }).where(eq(todosTable.id, id));
    }
  },
};

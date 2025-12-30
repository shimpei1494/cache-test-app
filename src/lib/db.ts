export type Todo = {
  id: string;
  title: string;
  completed: boolean;
  createdAt: Date;
};

// グローバル変数でデータを保持（開発環境用）
let todos: Todo[] = [
  {
    id: "1",
    title: "初期Todo",
    completed: false,
    createdAt: new Date(),
  },
];

export const db = {
  async getTodos(): Promise<Todo[]> {
    // 非同期をシミュレート
    await new Promise((resolve) => setTimeout(resolve, 100));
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
    todos = todos.filter((t) => t.id !== id);
  },

  async toggleTodo(id: string): Promise<void> {
    todos = todos.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t));
  },
};

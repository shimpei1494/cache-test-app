import { getTodos } from "@/app/actions/todos";

export async function TodoList() {
  const { todos, fetchedAt, renderTime } = await getTodos();

  return (
    <div className="space-y-4">
      {/* デバッグ情報 */}
      <div className="bg-gray-100 p-4 rounded text-sm space-y-1">
        <div>
          <strong>データ取得時刻:</strong> {fetchedAt}
        </div>
        <div>
          <strong>レンダリング時刻:</strong> {renderTime}
        </div>
        <div>
          <strong>Todo数:</strong> {todos.length}件
        </div>
        {todos[0] && (
          <div>
            <strong>最新Todo:</strong> {todos[0].title} ({new Date(todos[0].createdAt).toLocaleTimeString()})
          </div>
        )}
      </div>

      {/* Todo一覧 */}
      <div className="space-y-2">
        {todos.length === 0 ? (
          <p className="text-gray-500">Todoがありません</p>
        ) : (
          todos.map((todo) => (
            <div key={todo.id} className="border p-3 rounded flex justify-between items-center">
              <div>
                <div className={todo.completed ? "line-through text-gray-500" : ""}>{todo.title}</div>
                <div className="text-xs text-gray-400">{new Date(todo.createdAt).toLocaleString()}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

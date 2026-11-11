const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

export function createTaskElement(task, category) {
  const item = document.createElement("li");
  item.className = `task-card${task.completed ? " is-completed" : ""}`;
  item.dataset.taskId = String(task.id);

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  const meta = document.createElement("div");
  meta.className = "task-meta";

  const status = document.createElement("span");
  status.className = "task-status";
  status.textContent = task.completed ? "Выполнено" : "В работе";

  const priority = document.createElement("span");
  priority.className = "task-priority";
  priority.textContent = `Приоритет: ${PRIORITY_LABELS[task.priority] ?? task.priority}`;

  const categoryNode = document.createElement("span");
  categoryNode.className = "task-category";
  categoryNode.textContent = category?.name ?? "Без категории";

  meta.append(status, priority, categoryNode);

  const actions = document.createElement("div");
  actions.className = "task-actions";

  function createAction(action, label) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.action = action;

    const span = document.createElement("span");
    span.className = "action-label";
    span.textContent = label;

    button.append(span);
    return button;
  }

  actions.append(
    createAction("toggle", task.completed ? "Вернуть в работу" : "Завершить"),
    createAction("edit", "Изменить"),
    createAction("delete", "Удалить"),
  );

  item.append(title, meta, actions);

  return item;
}

export function renderTaskList(list, tasks, categories) {
  const byId = new Map(categories.map((category) => [category.id, category]));
  const nodes = tasks.map((task) => createTaskElement(task, byId.get(task.categoryId)));
  list.replaceChildren(...nodes);
}
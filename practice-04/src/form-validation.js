const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Чистая проверка данных формы. DOM и показ сообщений выполняются в main.js.
export function validateTaskDraft(draft, tasks, editingId = null) {
  const errors = {};
  let id;
  let title;
  let priority;

  if (editingId === null) {
    let parsedId;
    if (typeof draft.id === "number") {
      parsedId = draft.id;
    } else if (typeof draft.id === "string" && draft.id.trim() !== "") {
      parsedId = Number(draft.id);
    } else {
      parsedId = NaN;
    }

    if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
      errors.id = "Укажите положительное целое число.";
    } else if (tasks.some((task) => task.id === parsedId)) {
      errors.id = "Задача с таким идентификатором уже существует.";
    } else {
      id = parsedId;
    }
  } else if (!Number.isSafeInteger(editingId) || editingId <= 0) {
    errors.id = "Некорректный идентификатор редактируемой задачи.";
  } else if (!tasks.some((task) => task.id === editingId)) {
    errors.id = "Редактируемая задача не найдена.";
  } else {
    id = editingId;
  }

  if (typeof draft.title !== "string") {
    errors.title = "Название должно быть строкой.";
  } else {
    const trimmed = draft.title.trim();
    if (trimmed.length < 1 || trimmed.length > 100) {
      errors.title = "Название должно содержать от 1 до 100 символов.";
    } else {
      title = trimmed;
    }
  }

  if (!ALLOWED_PRIORITIES.has(draft.priority)) {
    errors.priority = 'Выберите приоритет: "low", "medium" или "high".';
  } else {
    priority = draft.priority;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { id, title, priority } };
}
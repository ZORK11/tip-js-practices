const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Возвращает { valid, value, errors }.
// value содержит нормализованные title, priority и числовой categoryId.
export function validateTaskDraft(draft, categories) {
  const errors = {};
  const categoryList = Array.isArray(categories) ? categories : [];

  const title = typeof draft?.title === "string" ? draft.title.trim() : "";
  const priority = draft?.priority;
  const categoryId = Number(draft?.categoryId);

  if (title.length < 1) {
    errors.title = "Введите название задачи.";
  } else if (title.length > 100) {
    errors.title = "Название не должно быть длиннее 100 символов.";
  }

  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Выберите приоритет.";
  }

  if (!Number.isSafeInteger(categoryId)
      || categoryId <= 0
      || !categoryList.some((category) => category.id === categoryId)) {
    errors.categoryId = "Выберите существующую категорию.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    value: {
      title,
      priority,
      categoryId,
    },
    errors,
  };
}
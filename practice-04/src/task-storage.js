export const STORAGE_VERSION = 1;

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

function isValidTask(task) {
  if (!task || typeof task !== "object") return false;
  if (!Number.isSafeInteger(task.id) || task.id <= 0) return false;
  if (typeof task.title !== "string") return false;
  // Данные должны соответствовать уже нормализованной схеме.
  if (task.title !== task.title.trim()) return false;
  if (task.title.length < 1 || task.title.length > 100) return false;
  if (typeof task.completed !== "boolean") return false;
  if (!ALLOWED_PRIORITIES.has(task.priority)) return false;
  return true;
}

export function isValidTaskList(value) {
  if (!Array.isArray(value)) return false;
  const seen = new Set();
  for (const task of value) {
    if (!isValidTask(task)) return false;
    if (seen.has(task.id)) return false;
    seen.add(task.id);
  }
  return true;
}

function copyList(tasks) {
  return tasks.map((task) => ({ ...task }));
}

export function loadTasks(storage, key, fallbackTasks) {
  const fallbackCopy = copyList(fallbackTasks);

  let raw;
  try {
    raw = storage.getItem(key);
  } catch (error) {
    return {
      ok: false,
      source: "fallback",
      tasks: fallbackCopy,
      error: `Не удалось прочитать сохранённые данные: ${error.message}`,
    };
  }

  if (raw === null) {
    return { ok: true, source: "initial", tasks: fallbackCopy };
  }

  try {
    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object") {
      return {
        ok: false,
        source: "fallback",
        tasks: fallbackCopy,
        error: "Сохранённая запись не является объектом.",
      };
    }

    if (parsed.version !== STORAGE_VERSION) {
      return {
        ok: false,
        source: "fallback",
        tasks: fallbackCopy,
        error: `Неподдерживаемая версия данных: ${String(parsed.version)}.`,
      };
    }

    if (!isValidTaskList(parsed.tasks)) {
      return {
        ok: false,
        source: "fallback",
        tasks: fallbackCopy,
        error: "Сохранённые задачи не соответствуют схеме.",
      };
    }

    return {
      ok: true,
      source: "storage",
      tasks: copyList(parsed.tasks),
    };
  } catch (error) {
    return {
      ok: false,
      source: "fallback",
      tasks: fallbackCopy,
      error: `Не удалось разобрать сохранённую запись: ${error.message}`,
    };
  }
}

export function saveTasks(storage, key, tasks) {
  if (!isValidTaskList(tasks)) {
    return { ok: false, error: "Некорректный список задач не может быть сохранён." };
  }

  try {
    storage.setItem(key, JSON.stringify({ version: STORAGE_VERSION, tasks }));
    return { ok: true };
  } catch (error) {
    return { ok: false, error: `Не удалось сохранить данные: ${error.message}` };
  }
}

export function removeSavedTasks(storage, key) {
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch (error) {
    return { ok: false, error: `Не удалось удалить сохранённые данные: ${error.message}` };
  }
}
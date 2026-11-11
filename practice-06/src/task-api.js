import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function assertId(id) {
  if (!isPositiveSafeInteger(id)) {
    throw new TypeError("id должен быть положительным целым числом.");
  }
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function normalizeFilters(filters = {}) {
  if (!filters || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("filters должен быть объектом.");
  }

  const normalized = {};

  for (const [key, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}.`);
    }

    if (key === "completed") {
      if (typeof value !== "boolean") {
        throw new TypeError("completed должен быть логическим значением.");
      }
      normalized.completed = value;
      continue;
    }

    if (key === "priority") {
      if (!ALLOWED_PRIORITIES.has(value)) {
        throw new TypeError("priority должен быть low, medium или high.");
      }
      normalized.priority = value;
      continue;
    }

    if (key === "categoryId") {
      if (!isPositiveSafeInteger(value)) {
        throw new TypeError("categoryId должен быть положительным целым числом.");
      }
      normalized.categoryId = value;
      continue;
    }

    if (key === "q") {
      if (typeof value !== "string") {
        throw new TypeError("q должен быть строкой.");
      }

      const q = value.trim();

      if (q.length > 100) {
        throw new TypeError("q не должен быть длиннее 100 символов.");
      }

      if (q) normalized.q = q;
    }
  }

  return normalized;
}

function readMeta(payload) {
  if (!payload || typeof payload !== "object") {
    throw invalidResponse("Ответ сервера не является объектом.");
  }

  if (!payload.meta || typeof payload.meta !== "object") {
    throw invalidResponse("В ответе отсутствует meta.");
  }

  if (!Number.isSafeInteger(payload.meta.total) || payload.meta.total < 0) {
    throw invalidResponse("В ответе неверное значение meta.total.");
  }

  return payload.meta;
}

// Методы результата:
// getTasks, getTaskById, getCategories, loadInitialData, createTask, updateTask,
// setTaskCompleted, deleteTask и resetDemoData.
// Последний аргумент каждого метода данных — { signal }.
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("createTaskApi требует client.requestJson.");
  }

  async function getTasks(filters = {}, options = {}) {
    const query = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", {
      query,
      signal: options.signal,
    });

    if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
      throw invalidResponse("Список задач имеет неверный формат.");
    }

    if (!payload.data.every(isTask)) {
      throw invalidResponse("Одна из задач имеет неверную схему.");
    }

    const meta = readMeta(payload);

    return {
      tasks: payload.data,
      meta,
    };
  }

  async function getCategories(options = {}) {
    const payload = await client.requestJson("/categories", {
      signal: options.signal,
    });

    if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
      throw invalidResponse("Список категорий имеет неверный формат.");
    }

    if (!payload.data.every(isCategory)) {
      throw invalidResponse("Одна из категорий имеет неверную схему.");
    }

    readMeta(payload);

    return payload.data;
  }

  async function loadInitialData(filters = {}, options = {}) {
    const [taskResult, categories] = await Promise.all([
      getTasks(filters, options),
      getCategories(options),
    ]);

    return {
      tasks: taskResult.tasks,
      categories,
      meta: taskResult.meta,
    };
  }

  async function getTaskById(id, options = {}) {
    assertId(id);

    const payload = await client.requestJson(`/tasks/${id}`, {
      signal: options.signal,
    });

    if (!payload || typeof payload !== "object" || !isTask(payload.data)) {
      throw invalidResponse("Задача имеет неверную схему.");
    }

    return payload.data;
  }

  async function createTask(draft, options = {}) {
    const body = {
      title: draft?.title,
      priority: draft?.priority,
      categoryId: draft?.categoryId,
    };

    const payload = await client.requestJson("/tasks", {
      method: "POST",
      body,
      signal: options.signal,
    });

    if (!payload || typeof payload !== "object" || !isTask(payload.data)) {
      throw invalidResponse("Созданная задача имеет неверную схему.");
    }

    return payload.data;
  }

  async function updateTask(id, changes, options = {}) {
    assertId(id);

    if (!changes || typeof changes !== "object" || Array.isArray(changes)) {
      throw new TypeError("changes должен быть объектом.");
    }

    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body: { ...changes },
      signal: options.signal,
    });

    if (!payload || typeof payload !== "object" || !isTask(payload.data)) {
      throw invalidResponse("Изменённая задача имеет неверную схему.");
    }

    return payload.data;
  }

  async function setTaskCompleted(id, completed, options = {}) {
    assertId(id);

    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен быть логическим значением.");
    }

    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body: { completed },
      signal: options.signal,
    });

    if (!payload || typeof payload !== "object" || !isTask(payload.data)) {
      throw invalidResponse("Задача после смены статуса имеет неверную схему.");
    }

    return payload.data;
  }

  async function deleteTask(id, options = {}) {
    assertId(id);

    const result = await client.requestJson(`/tasks/${id}`, {
      method: "DELETE",
      signal: options.signal,
    });

    if (result !== null) {
      throw invalidResponse("Ответ DELETE должен быть пустым.");
    }

    return null;
  }

  async function resetDemoData(options = {}) {
    const payload = await client.requestJson("/debug/reset", {
      method: "POST",
      signal: options.signal,
    });

    const data = payload?.data;

    if (!data || typeof data !== "object" || data.reset !== true
        || !Number.isSafeInteger(data.total) || data.total < 0) {
      throw invalidResponse("Ответ reset имеет неверную схему.");
    }

    return data;
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
    createTask,
    updateTask,
    setTaskCompleted,
    deleteTask,
    resetDemoData,
  };
}
import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

function isTask(value) {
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

function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function normalizeFilters(filters) {
  if (filters === undefined) return {};
  if (filters === null || typeof filters !== "object" || Array.isArray(filters)) {
    throw new TypeError("filters должен быть объектом");
  }
  for (const key of Object.keys(filters)) {
    if (!ALLOWED_FILTERS.has(key)) {
      throw new TypeError(`Неизвестный фильтр: ${key}`);
    }
  }

  const result = {};

  if (filters.completed !== undefined) {
    if (typeof filters.completed !== "boolean") {
      throw new TypeError("completed должен быть логическим значением");
    }
    result.completed = filters.completed;
  }

  if (filters.priority !== undefined) {
    if (!ALLOWED_PRIORITIES.has(filters.priority)) {
      throw new TypeError("priority должен быть low, medium или high");
    }
    result.priority = filters.priority;
  }

  if (filters.categoryId !== undefined) {
    if (!isPositiveSafeInteger(filters.categoryId)) {
      throw new TypeError("categoryId должен быть положительным целым");
    }
    result.categoryId = filters.categoryId;
  }

  if (filters.q !== undefined) {
    if (typeof filters.q !== "string") {
      throw new TypeError("q должен быть строкой");
    }
    const trimmed = filters.q.trim();
    if (trimmed.length > 100) {
      throw new TypeError("q не должен превышать 100 символов");
    }
    if (trimmed !== "") {
      result.q = trimmed;
    }
  }

  return result;
}

function validateTasksPayload(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
    throw invalidResponse("Ответ не содержит массива задач");
  }
  const seen = new Set();
  const tasks = [];
  for (const item of payload.data) {
    if (!isTask(item)) {
      throw invalidResponse("Задача не соответствует схеме");
    }
    if (seen.has(item.id)) {
      throw invalidResponse("Повторяющийся id задачи");
    }
    seen.add(item.id);
    tasks.push({ ...item });
  }
  const meta = payload.meta;
  if (!meta || typeof meta !== "object"
      || !Number.isSafeInteger(meta.total)
      || meta.total !== tasks.length) {
    throw invalidResponse("meta.total не совпадает с длиной коллекции");
  }
  return { tasks, meta };
}

function validateCategoriesPayload(payload) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
    throw invalidResponse("Ответ не содержит массива категорий");
  }
  const seen = new Set();
  const categories = [];
  for (const item of payload.data) {
    if (!isCategory(item)) {
      throw invalidResponse("Категория не соответствует схеме");
    }
    if (seen.has(item.id)) {
      throw invalidResponse("Повторяющийся id категории");
    }
    seen.add(item.id);
    categories.push({ ...item });
  }
  return categories;
}

export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("client должен содержать метод requestJson");
  }

  async function getTasks(filters) {
    const normalized = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", { query: normalized });
    return validateTasksPayload(payload);
  }

  async function getTaskById(id) {
    if (!isPositiveSafeInteger(id)) {
      throw new TypeError("id должен быть положительным целым");
    }
    const payload = await client.requestJson(`/tasks/${id}`);
    if (!payload || typeof payload !== "object" || !isTask(payload.data)) {
      throw invalidResponse("Ответ не содержит корректной задачи");
    }
    return { ...payload.data };
  }

  async function getCategories() {
    const payload = await client.requestJson("/categories");
    return validateCategoriesPayload(payload);
  }

  async function loadInitialData(filters) {
    const tasksPromise = getTasks(filters);
    const categoriesPromise = getCategories();
    const [tasksResult, categories] = await Promise.all([tasksPromise, categoriesPromise]);
    return {
      tasks: tasksResult.tasks,
      categories,
      meta: tasksResult.meta,
    };
  }

  return { getTasks, getTaskById, getCategories, loadInitialData };
}
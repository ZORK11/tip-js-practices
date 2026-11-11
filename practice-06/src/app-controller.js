import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

const REQUIRED_API_METHODS = [
  "loadInitialData",
  "getTasks",
  "createTask",
  "updateTask",
  "setTaskCompleted",
  "deleteTask",
  "resetDemoData",
];

const REQUIRED_VIEW_METHODS = [
  "setListState",
  "setTasks",
  "setCategories",
  "setTotal",
  "setFormTask",
  "showFormErrors",
  "setMutationPending",
  "notify",
];

// view — адаптер из dom-app.js. Контроллер не должен обращаться к document.
export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  if (!api || typeof api !== "object") {
    throw new TypeError("createAppController требует api.");
  }

  for (const method of REQUIRED_API_METHODS) {
    if (typeof api[method] !== "function") {
      throw new TypeError(`api.${method} должен быть функцией.`);
    }
  }

  if (!view || typeof view !== "object") {
    throw new TypeError("createAppController требует view.");
  }

  for (const method of REQUIRED_VIEW_METHODS) {
    if (typeof view[method] !== "function") {
      throw new TypeError(`view.${method} должен быть функцией.`);
    }
  }

  if (typeof validateDraft !== "function") {
    throw new TypeError("validateDraft должен быть функцией.");
  }

  let tasks = [];
  let categories = [];
  let categoriesLoaded = false;
  let filters = {};
  let editingId = null;
  let activeController = null;
  let requestSequence = 0;
  let destroyed = false;

  function isAborted(error) {
    return error instanceof ApiError && error.kind === "aborted";
  }

  async function load() {
    if (destroyed) return;

    const sequence = ++requestSequence;

    if (activeController) {
      activeController.abort();
    }

    const controller = new AbortController();
    activeController = controller;

    view.setListState("loading");

    try {
      let result;

      if (!categoriesLoaded) {
        result = await api.loadInitialData(
          { ...filters },
          { signal: controller.signal },
        );

        if (sequence !== requestSequence) return;

        categories = Array.isArray(result.categories) ? result.categories : [];
        categoriesLoaded = true;
        view.setCategories(categories);
      } else {
        result = await api.getTasks(
          { ...filters },
          { signal: controller.signal },
        );

        if (sequence !== requestSequence) return;
      }

      if (sequence !== requestSequence) return;

      tasks = Array.isArray(result.tasks) ? result.tasks : [];

      view.setTasks(tasks, categories);

      const total = result.meta && Number.isSafeInteger(result.meta.total)
        ? result.meta.total
        : tasks.length;

      view.setTotal(total);
      view.setListState(tasks.length > 0 ? "ready" : "empty");
    } catch (error) {
      if (sequence !== requestSequence) return;
      if (isAborted(error)) return;

      view.setListState("error", messageForError(error));
    } finally {
      if (activeController === controller) {
        activeController = null;
      }
    }
  }

  async function runMutation(action, successMessage) {
    view.setMutationPending(true);

    try {
      await action();
      view.notify(successMessage, "success");
      await load();
      return true;
    } catch (error) {
      if (!isAborted(error)) {
        view.notify(messageForError(error), "error");
      }
      return false;
    } finally {
      view.setMutationPending(false);
    }
  }

  async function start(initialFilters = {}) {
    filters = { ...initialFilters };
    return load();
  }

  async function applyFilters(nextFilters = {}) {
    filters = { ...nextFilters };
    return load();
  }

  async function refresh() {
    return load();
  }

  async function submit(draft) {
    const validation = validateDraft(draft, categories);

    if (!validation.valid) {
      view.showFormErrors(validation.errors);
      return;
    }

    view.showFormErrors({});

    const currentEditingId = editingId;
    const value = validation.value;

    const success = await runMutation(
      () => currentEditingId === null
        ? api.createTask(value)
        : api.updateTask(currentEditingId, value),
      currentEditingId === null ? "Задача создана." : "Задача сохранена.",
    );

    if (success) {
      editingId = null;
      view.setFormTask(null);
    }
  }

  function beginEdit(id) {
    const task = tasks.find((item) => item.id === id);

    if (!task) {
      view.notify("Задача не найдена в текущем списке. Обновите список.", "error");
      return;
    }

    editingId = id;
    view.showFormErrors({});
    view.setFormTask(task);
  }

  function cancelEdit() {
    editingId = null;
    view.showFormErrors({});
    view.setFormTask(null);
  }

  async function toggleTask(id) {
    const task = tasks.find((item) => item.id === id);

    if (!task) {
      view.notify("Задача не найдена в текущем списке. Обновите список.", "error");
      return;
    }

    await runMutation(
      () => api.setTaskCompleted(id, !task.completed),
      "Статус задачи изменён.",
    );
  }

  async function deleteTask(id) {
    const success = await runMutation(
      () => api.deleteTask(id),
      "Задача удалена.",
    );

    if (success && editingId === id) {
      editingId = null;
      view.setFormTask(null);
    }
  }

  async function resetData() {
    view.setMutationPending(true);

    try {
      await api.resetDemoData();
      editingId = null;
      view.setFormTask(null);
      view.notify("Учебные данные восстановлены.", "success");
      await load();
    } catch (error) {
      if (!isAborted(error)) {
        view.notify(messageForError(error), "error");
      }
    } finally {
      view.setMutationPending(false);
    }
  }

  function destroy() {
    destroyed = true;
    requestSequence += 1;

    if (activeController) {
      activeController.abort();
      activeController = null;
    }
  }

  return {
    start,
    applyFilters,
    refresh,
    submit,
    beginEdit,
    cancelEdit,
    toggleTask,
    deleteTask,
    resetData,
    destroy,
  };
}
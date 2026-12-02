// Чистые функции: без React, DOM, сети, случайных значений и изменения аргументов.

export function validateTaskDraft(draft, categories) {
  const errors = {};

  let title = draft?.title;
  if (typeof title !== 'string') {
    errors.title = 'Название должно быть строкой';
    title = '';
  } else {
    title = title.trim();
    if (title.length === 0) {
      errors.title = 'Введите название задачи';
    } else if (title.length > 100) {
      errors.title = 'Название не должно превышать 100 символов';
    }
  }

  const priority = draft?.priority;
  if (!['low', 'medium', 'high'].includes(priority)) {
    errors.priority = 'Выберите корректный приоритет';
  }

  const rawCategoryId = draft?.categoryId;
  let categoryId = null;

  if (typeof rawCategoryId === 'number') {
    if (Number.isInteger(rawCategoryId) && rawCategoryId > 0) {
      categoryId = rawCategoryId;
    }
  } else if (typeof rawCategoryId === 'string') {
    const normalized = rawCategoryId.trim();
    if (/^\d+$/.test(normalized)) {
      categoryId = Number(normalized);
    }
  }

  if (
    categoryId === null ||
    !categories.some(category => category.id === categoryId)
  ) {
    errors.categoryId = 'Выберите существующую категорию';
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

export function selectTasks(tasks, filters) {
  const q = typeof filters.q === 'string' ? filters.q.trim().toLowerCase() : '';

  return tasks.filter(task => {
    if (q && !task.title.toLowerCase().includes(q)) {
      return false;
    }

    if (filters.completed === 'true' && task.completed !== true) {
      return false;
    }

    if (filters.completed === 'false' && task.completed !== false) {
      return false;
    }

    if (filters.priority && task.priority !== filters.priority) {
      return false;
    }

    if (
      filters.categoryId &&
      String(task.categoryId) !== String(filters.categoryId)
    ) {
      return false;
    }

    return true;
  });
}

export function getTaskStats(tasks) {
  const total = tasks.length;
  const completed = tasks.filter(task => task.completed).length;

  return {
    total,
    completed,
    active: total - completed,
  };
}

export function addTask(tasks, value, id) {
  if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
    throw new Error('id должен быть положительным целым числом');
  }

  if (tasks.some(task => task.id === id)) {
    throw new Error('Задача с таким id уже существует');
  }

  return [
    ...tasks,
    {
      id,
      ...value,
      completed: false,
    },
  ];
}

export function updateTask(tasks, id, value) {
  const index = tasks.findIndex(task => task.id === id);

  if (index === -1) {
    return tasks;
  }

  return tasks.map(task =>
    task.id === id
      ? {
          ...task,
          title: value.title,
          priority: value.priority,
          categoryId: value.categoryId,
        }
      : task
  );
}

export function toggleTask(tasks, id) {
  const index = tasks.findIndex(task => task.id === id);

  if (index === -1) {
    return tasks;
  }

  return tasks.map(task =>
    task.id === id ? { ...task, completed: !task.completed } : task
  );
}

export function removeTask(tasks, id) {
  const index = tasks.findIndex(task => task.id === id);

  if (index === -1) {
    return tasks;
  }

  return [...tasks.slice(0, index), ...tasks.slice(index + 1)];
}
import { Router } from 'express';
import { ApiError } from './errors.js';
import { parsePositiveId, parseFilters, validateTaskDraft } from './validation.js';

export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  router.get('/health', (req, res) => {
    res.json({ data: { status: 'ok' } });
  });

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    res.json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    const url = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(url.searchParams);
    const data = store.listTasks(filters);

    res.json({
      data,
      meta: { total: data.length, filters },
    });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) {
      throw new ApiError(400, 'INVALID_ID', 'Некорректный id.');
    }

    const task = store.getTask(id);
    if (!task) {
      throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    }

    res.json({ data: task });
  });

  // KR3 задание 4: POST /api/tasks с серверной валидацией.
  router.post('/tasks', (req, res) => {
    const result = validateTaskDraft(req.body);

    if (!result.valid) {
      throw new ApiError(
        400,
        'INVALID_BODY',
        'Некорректные данные задачи.',
        result.errors,
      );
    }

    const task = store.addTask(result.value);
    res.status(201).json({ data: task });
  });

  const readOnly405 = (req, res, next) => {
    res.set('Allow', 'GET, HEAD, OPTIONS');
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.'));
  };

  const tasks405 = (req, res, next) => {
    res.set('Allow', 'GET, HEAD, OPTIONS, POST');
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', 'Метод не поддерживается.'));
  };

  router.all('/health', readOnly405);
  router.all('/categories', readOnly405);
  router.all('/tasks', tasks405);
  router.all('/tasks/:id', readOnly405);

  return router;
}
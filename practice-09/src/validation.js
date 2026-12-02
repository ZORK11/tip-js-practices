import { ApiError } from './errors.js';

const ALLOWED_FILTERS = new Set(['completed', 'priority', 'categoryId', 'q']);

function invalidQuery(message) {
  throw new ApiError(400, 'INVALID_QUERY', message);
}

export function parsePositiveId(raw) {
  if (typeof raw !== 'string') return null;
  if (!/^[1-9]\d*$/.test(raw)) return null;

  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

export function parseFilters(searchParams) {
  for (const name of searchParams.keys()) {
    if (!ALLOWED_FILTERS.has(name)) {
      invalidQuery(`Неизвестный параметр: ${name}.`);
    }
  }

  const getSingle = name => {
    const values = searchParams.getAll(name);
    if (values.length > 1) {
      invalidQuery(`Параметр ${name} не должен повторяться.`);
    }
    return values.length === 0 ? undefined : values[0];
  };

  const completedRaw = getSingle('completed');
  let completed = null;
  if (completedRaw !== undefined) {
    if (completedRaw === 'true') completed = true;
    else if (completedRaw === 'false') completed = false;
    else invalidQuery('Параметр completed должен быть true или false.');
  }

  const priorityRaw = getSingle('priority');
  let priority = null;
  if (priorityRaw !== undefined) {
    if (!['low', 'medium', 'high'].includes(priorityRaw)) {
      invalidQuery('Некорректный приоритет.');
    }
    priority = priorityRaw;
  }

  const categoryRaw = getSingle('categoryId');
  let categoryId = null;
  if (categoryRaw !== undefined) {
    categoryId = parsePositiveId(categoryRaw);
    if (categoryId === null) {
      invalidQuery('Некорректный categoryId.');
    }
  }

  const qRaw = getSingle('q');
  const q = qRaw === undefined ? '' : qRaw.trim();
  if (q.length > 100) {
    invalidQuery('Поисковый запрос не должен превышать 100 символов.');
  }

  return { completed, priority, categoryId, q };
}
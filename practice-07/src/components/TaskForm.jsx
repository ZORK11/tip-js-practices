import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

function createEmptyDraft(categories) {
  return {
    title: '',
    priority: 'medium',
    categoryId: categories[0] ? String(categories[0].id) : '',
  };
}

function createDraftFromTask(task, categories) {
  if (!task) {
    return createEmptyDraft(categories);
  }

  return {
    title: task.title,
    priority: task.priority,
    categoryId: String(task.categoryId),
  };
}

export default function TaskForm({
  categories,
  initialTask = null,
  onSave,
  onCancel,
}) {
  const [draft, setDraft] = useState(() =>
    createDraftFromTask(initialTask, categories)
  );
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');

  const updateField = field => event => {
    setDraft(previous => ({
      ...previous,
      [field]: event.target.value,
    }));
  };

  const handleSubmit = event => {
    event.preventDefault();

    const result = validateTaskDraft(draft, categories);

    if (!result.valid) {
      setErrors(result.errors);
      setSubmitError('');
      return;
    }

    setErrors({});

    const accepted = onSave(result.value);

    if (accepted) {
      setSubmitError('');
      setDraft(createEmptyDraft(categories));
    } else {
      setSubmitError('Не удалось сохранить задачу. Возможно, она уже удалена.');
    }
  };

  const handleCancel = () => {
    setDraft(createDraftFromTask(initialTask, categories));
    setErrors({});
    setSubmitError('');
    onCancel();
  };

  return (
    <section aria-label="Форма задачи">
      <h2>{initialTask ? 'Редактирование задачи' : 'Новая задача'}</h2>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="task-title">Название</label>
        <input
          id="task-title"
          type="text"
          value={draft.title}
          onChange={updateField('title')}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'task-title-error' : undefined}
        />
        {errors.title && (
          <p className="error" id="task-title-error">
            {errors.title}
          </p>
        )}

        <label htmlFor="task-priority">Приоритет</label>
        <select
          id="task-priority"
          value={draft.priority}
          onChange={updateField('priority')}
          aria-invalid={Boolean(errors.priority)}
          aria-describedby={errors.priority ? 'task-priority-error' : undefined}
        >
          <option value="low">Низкий</option>
          <option value="medium">Средний</option>
          <option value="high">Высокий</option>
        </select>
        {errors.priority && (
          <p className="error" id="task-priority-error">
            {errors.priority}
          </p>
        )}

        <label htmlFor="task-category">Категория</label>
        <select
          id="task-category"
          value={draft.categoryId}
          onChange={updateField('categoryId')}
          aria-invalid={Boolean(errors.categoryId)}
          aria-describedby={errors.categoryId ? 'task-category-error' : undefined}
        >
          {categories.map(category => (
            <option key={category.id} value={String(category.id)}>
              {category.name}
            </option>
          ))}
        </select>
        {errors.categoryId && (
          <p className="error" id="task-category-error">
            {errors.categoryId}
          </p>
        )}

        {submitError && (
          <p className="error" role="alert">
            {submitError}
          </p>
        )}

        <div className="actions">
          <button type="submit">Сохранить</button>
          <button type="button" onClick={handleCancel}>
            Отмена
          </button>
        </div>
      </form>
    </section>
  );
}
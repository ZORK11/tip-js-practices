const emptyFilters = {
  q: '',
  completed: '',
  priority: '',
  categoryId: '',
};

export default function TaskFilters({ filters, categories, onChange }) {
  const updateFilter = (field, value) => {
    onChange({ ...filters, [field]: value });
  };

  return (
    <section aria-label="Фильтры">
      <h2>Фильтры</h2>

      <label htmlFor="filter-q">Поиск</label>
      <input
        id="filter-q"
        type="search"
        value={filters.q}
        onChange={event => updateFilter('q', event.target.value)}
      />

      <label htmlFor="filter-completed">Статус</label>
      <select
        id="filter-completed"
        value={filters.completed}
        onChange={event => updateFilter('completed', event.target.value)}
      >
        <option value="">Все</option>
        <option value="false">В работе</option>
        <option value="true">Выполнены</option>
      </select>

      <label htmlFor="filter-priority">Приоритет</label>
      <select
        id="filter-priority"
        value={filters.priority}
        onChange={event => updateFilter('priority', event.target.value)}
      >
        <option value="">Все</option>
        <option value="low">Низкий</option>
        <option value="medium">Средний</option>
        <option value="high">Высокий</option>
      </select>

      <label htmlFor="filter-category">Категория</label>
      <select
        id="filter-category"
        value={filters.categoryId}
        onChange={event => updateFilter('categoryId', event.target.value)}
      >
        <option value="">Все категории</option>
        {categories.map(category => (
          <option key={category.id} value={String(category.id)}>
            {category.name}
          </option>
        ))}
      </select>

      <div className="actions">
        <button type="button" onClick={() => onChange({ ...emptyFilters })}>
          Сбросить фильтры
        </button>
      </div>
    </section>
  );
}
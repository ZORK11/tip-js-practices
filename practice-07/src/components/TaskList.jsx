import TaskItem from './TaskItem.jsx';

export default function TaskList({
  tasks,
  categories,
  onToggle,
  onEdit,
  onDelete,
}) {
  const getCategoryName = categoryId => {
    return categories.find(category => category.id === categoryId)?.name;
  };

  return (
    <section aria-label="Список задач">
      <h2>Задачи</h2>
      <p>Найдено: {tasks.length}</p>

      {tasks.length === 0 ? (
        <p role="status">Задачи не найдены.</p>
      ) : (
        <ul>
          {tasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={getCategoryName(task.categoryId)}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
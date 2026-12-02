export default function TaskStats({ stats }) {
  const { total = 0, completed = 0, active = 0 } = stats ?? {};

  return (
    <section aria-label="Статистика">
      <h2>Статистика</h2>
      <p>Всего: {total}</p>
      <p>Выполнено: {completed}</p>
      <p>В работе: {active}</p>
    </section>
  );
}
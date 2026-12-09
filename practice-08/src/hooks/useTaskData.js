import { useCallback, useEffect, useRef, useState } from 'react';

const initialSnapshot = {
  tasks: [],
  categories: [],
  meta: { total: 0 },
};

export function useTaskData({ api, filters }) {
  const { q, completed, priority, categoryId } = filters;

  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState(null);
  const [mutationError, setMutationError] = useState(null);
  const [pending, setPending] = useState(false);
  const [revision, setRevision] = useState(0);

  const mountedRef = useRef(true);
  const mutationRef = useRef(null);

  // Служебный эффект: отслеживает монтирование и отменяет текущую мутацию
  // при размонтировании. В StrictMode setup выполняется повторно.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (mutationRef.current) {
        mutationRef.current.abort();
        mutationRef.current = null;
      }
    };
  }, []);

  // Эффект загрузки. Зависимости: стабильный api, поля фильтров и revision.
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setStatus('loading');
    setError(null);

    async function load() {
      try {
        const result = await api.loadInitialData(
          { q, completed, priority, categoryId },
          { signal: controller.signal },
        );
        if (!active) return;
        setSnapshot({
          tasks: result.tasks,
          categories: result.categories,
          meta: result.meta,
        });
        setStatus('ready');
      } catch (cause) {
        if (!active || controller.signal.aborted) return;
        setError(cause);
        setStatus('error');
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [api, q, completed, priority, categoryId, revision]);

  const refresh = useCallback(() => {
    setRevision(previous => previous + 1);
  }, []);

  // Общая функция мутации. Блокировка — через ref, а не через state.
  const mutate = useCallback(async operation => {
    if (!mountedRef.current) return false;
    if (mutationRef.current) return false;

    const controller = new AbortController();
    mutationRef.current = controller;
    setPending(true);
    setMutationError(null);

    try {
      await operation(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return false;
      setRevision(previous => previous + 1);
      return true;
    } catch (cause) {
      if (!mountedRef.current || controller.signal.aborted) return false;
      setMutationError(cause);
      return false;
    } finally {
      if (mutationRef.current === controller) {
        mutationRef.current = null;
      }
      if (mountedRef.current) {
        setPending(false);
      }
    }
  }, []);

  const saveTask = useCallback(
    (id, value) =>
      mutate(signal => {
        if (id === null || id === undefined) {
          return api.createTask(value, { signal });
        }
        return api.updateTask(id, value, { signal });
      }),
    [api, mutate],
  );

  const toggleTask = useCallback(
    task =>
      mutate(signal =>
        api.setTaskCompleted(task.id, !task.completed, { signal }),
      ),
    [api, mutate],
  );

  const deleteTask = useCallback(
    id => mutate(signal => api.deleteTask(id, { signal })),
    [api, mutate],
  );


  console.log('[useTaskData]', {
    isLoading: status === 'loading',
    tasks: snapshot.tasks.length,
    error,
  });
  
  const resetData = useCallback(
    () => mutate(signal => api.resetDemoData({ signal })),
    [api, mutate],
  );

  return {
    snapshot,
    status,
    error,
    mutationError,
    pending,
    refresh,
    saveTask,
    toggleTask,
    deleteTask,
    resetData,
  };
}

export default useTaskData;
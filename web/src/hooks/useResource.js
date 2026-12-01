import { useCallback, useEffect, useState } from "react";

export function useResource(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true }));
    try {
      const data = await loader();
      setState({ data, error: null, loading: false });
      return data;
    } catch (error) {
      setState((current) => ({ ...current, error, loading: false }));
      return null;
    }
  }, deps);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload, setData: (updater) => setState((s) => ({ ...s, data: updater(s.data) })) };
}

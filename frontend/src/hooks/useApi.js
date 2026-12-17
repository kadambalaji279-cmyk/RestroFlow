import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '../api/client';

/**
 * Small data-fetching hook for GET requests (or any async function).
 * Keeps the previous `data` while reloading unless `silent` is passed.
 */
export function useApi(fetcher, deps = [], { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(Boolean(immediate));
  const [error, setError] = useState(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const requestId = useRef(0);

  const run = useCallback(async (options = {}) => {
    const id = ++requestId.current;
    if (!options.silent) setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      if (id === requestId.current) {
        setData(result);
        setLoading(false);
      }
      return result;
    } catch (err) {
      if (id === requestId.current) {
        setError(err);
        setLoading(false);
      }
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (immediate) run();
    return () => {
      requestId.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return {
    data,
    setData,
    loading,
    error,
    errorMessage: error ? getErrorMessage(error) : '',
    reload: run,
  };
}

export default useApi;

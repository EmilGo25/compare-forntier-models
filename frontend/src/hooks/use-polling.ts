'use client';

import { useEffect, useRef, useState, useCallback } from 'react';

export function usePolling<T>(
  fetcher: () => Promise<T>,
  isComplete: (data: T) => boolean,
  intervalMs = 2000,
) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const activeRef = useRef(true);

  const poll = useCallback(async () => {
    if (!activeRef.current) return;
    try {
      const result = await fetcher();
      if (!activeRef.current) return;
      setData(result);
      setError(null);
      if (isComplete(result)) {
        setLoading(false);
        return;
      }
    } catch (err: any) {
      if (!activeRef.current) return;
      setError(err.message);
    }
    if (activeRef.current) {
      timerRef.current = setTimeout(poll, intervalMs);
    }
  }, [fetcher, isComplete, intervalMs]);

  useEffect(() => {
    activeRef.current = true;
    poll();
    return () => {
      activeRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [poll]);

  return { data, error, loading };
}

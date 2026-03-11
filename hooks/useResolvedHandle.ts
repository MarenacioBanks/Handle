import { useEffect, useState } from 'react';
import type { ResolvedHandle } from '@/lib/handle-resolver';
import { resolveHandleOrNull } from '@/lib/handle-resolver';

export function useResolvedHandle(handleOrAtHandle: string) {
  const [resolved, setResolved] = useState<ResolvedHandle | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!handleOrAtHandle) {
        setResolved(null);
        setError(null);
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const r = await resolveHandleOrNull(handleOrAtHandle);
        if (!cancelled) setResolved(r);
      } catch (e) {
        if (!cancelled) setError(e as Error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [handleOrAtHandle]);

  return { resolved, isLoading, error };
}

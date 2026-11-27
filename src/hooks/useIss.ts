import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchObservation, IssRequestError } from '../lib/iss-client';
import type { IssPosition } from '../lib/orbit';

export function useIss() {
  const [observation, setObservation] = useState<IssPosition | null>(null);
  const [path, setPath] = useState<IssPosition[]>([]);
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'error'>('connecting');
  const [revision, setRevision] = useState(0);
  const lastRequest = useRef(0);
  const retryAfter = useRef(0);
  const retry = useCallback(() => { setConnection('connecting'); setRevision(n => n + 1); }, []);
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | null = null;
    let orbitUpdated = 0;
    let failures = 0;
    let running = false;
    async function poll() {
      if (disposed || running || document.hidden) return;
      const wait = Math.max(1200 - (Date.now() - lastRequest.current), retryAfter.current - Date.now());
      if (wait > 0) { timer = setTimeout(poll, wait); return; }
      running = true;
      lastRequest.current = Date.now();
      const requestController = new AbortController();
      controller = requestController;
      const timeout = setTimeout(() => requestController.abort(), 9000);
      let next = 10000;
      try {
        const includeOrbit = Date.now() - orbitUpdated > 300000;
        const result = await fetchObservation(includeOrbit, requestController.signal);
        if (disposed) return;
        setObservation(result.position);
        if (includeOrbit) { setPath(result.path); orbitUpdated = Date.now(); }
        failures = 0;
        retryAfter.current = 0;
        setConnection('connected');
      } catch (error) {
        if (disposed || (requestController.signal.aborted && document.hidden)) return;
        failures++;
        next = Math.min(120000, 10000 * 2 ** Math.min(failures, 4));
        if (error instanceof IssRequestError) next = Math.max(next, error.retryAfter);
        retryAfter.current = Date.now() + next;
        setConnection('error');
      } finally {
        clearTimeout(timeout);
        running = false;
        if (!disposed && !document.hidden) timer = setTimeout(poll, next);
      }
    }
    const visibility = () => {
      clearTimeout(timer);
      if (document.hidden) controller?.abort();
      else timer = setTimeout(poll, 1200);
    };
    // Delay the initial fetch so Strict Mode's mount check does not double-poll.
    timer = setTimeout(poll, 300);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [revision]);
  return { observation, path, connection, retry };
}

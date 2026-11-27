import { orbitTimestamps, parsePosition } from './orbit.js';
import type { IssPosition } from './orbit.js';

const API = 'https://api.wheretheiss.at/v1/satellites/25544';
export class IssRequestError extends Error {
  retryAfter: number;
  constructor(message: string, retryAfter = 10000) {
    super(message);
    this.retryAfter = retryAfter;
  }
}

export async function fetchObservation(
  includeOrbit: boolean,
  signal: AbortSignal,
  now = Date.now() / 1000,
  fetcher: typeof fetch = fetch,
): Promise<{ position: IssPosition; path: IssPosition[] }> {
  const url = includeOrbit ? API + '/positions?timestamps=' + orbitTimestamps(now).join(',') : API;
  const response = await fetcher(url, { signal, headers: { Accept: 'application/json' }, cache: 'no-store' });
  if (!response.ok) {
    const seconds = Number(response.headers.get('retry-after'));
    throw new IssRequestError('ISS service returned ' + response.status, response.status === 429 ? Math.max(60000, Number.isFinite(seconds) ? seconds * 1000 : 0) : 10000);
  }
  const data: unknown = await response.json();
  if (!includeOrbit) return { position: parsePosition(data), path: [] };
  if (!Array.isArray(data) || data.length < 2 || data.length > 10) throw new Error('Invalid orbit response');
  const path = data.map(parsePosition).sort((a, b) => a.timestamp - b.timestamp);
  const position = path.reduce((best, p) => Math.abs(p.timestamp - now) < Math.abs(best.timestamp - now) ? p : best);
  if (Math.abs(position.timestamp - now) > 30) throw new Error('Orbit response has no current observation');
  return { position, path };
}

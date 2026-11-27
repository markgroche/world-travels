import { useEffect, useState } from 'react';
import { parsePublicPlaces } from '../lib/locations';
import type { Location } from '../lib/locations';

export function useLocations() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch(import.meta.env.BASE_URL + 'places.public.json', { signal: controller.signal, cache: 'no-cache' })
      .then(response => { if (!response.ok) throw new Error('Places unavailable'); return response.json(); })
      .then(data => setLocations(parsePublicPlaces(data)))
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  return { locations, failed };
}

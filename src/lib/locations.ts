export interface Location { lat: number; lng: number; color?: string; label?: string; hub?: boolean; connectTo?: number; }

export function parsePublicPlaces(value: unknown): Location[] {
  if (!value || typeof value !== 'object' || !('places' in value) || !Array.isArray(value.places) || value.places.length > 500) throw new Error('Invalid places data');
  const places = value.places;
  return places.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') throw new Error('Invalid place');
    const p = entry as Record<string, unknown>;
    if (typeof p.lat !== 'number' || !Number.isFinite(p.lat) || Math.abs(p.lat) > 90 || typeof p.lng !== 'number' || !Number.isFinite(p.lng) || Math.abs(p.lng) > 180) throw new Error('Invalid place coordinates');
    if (p.label !== undefined && (typeof p.label !== 'string' || !p.label.trim() || p.label.length > 242)) throw new Error('Invalid place label');
    if (p.color !== undefined && (typeof p.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color))) throw new Error('Invalid marker color');
    if (p.connectTo !== undefined && (!Number.isInteger(p.connectTo) || (p.connectTo as number) < 0 || (p.connectTo as number) >= places.length)) throw new Error('Invalid connection');
    return { lat: p.lat, lng: p.lng, label: p.label as string | undefined, color: p.color as string | undefined, hub: p.hub === true, connectTo: p.connectTo as number | undefined };
  });
}

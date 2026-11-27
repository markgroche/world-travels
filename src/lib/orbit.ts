export const EARTH_RADIUS_KM = 6371;
export type Point3 = [number, number, number];

export interface IssPosition {
  latitude: number;
  longitude: number;
  altitude: number;
  velocity: number;
  timestamp: number;
  visibility: string;
  solar_lat?: number;
  solar_lon?: number;
}

export function toGlobePoint(latitude: number, longitude: number, altitude = 0): Point3 {
  const lat = latitude * Math.PI / 180;
  const lng = longitude * Math.PI / 180;
  const radius = 1 + altitude / EARTH_RADIUS_KM;
  return [radius * Math.cos(lat) * Math.cos(lng), radius * Math.sin(lat), -radius * Math.cos(lat) * Math.sin(lng)];
}

export function parsePosition(value: unknown): IssPosition {
  if (!value || typeof value !== 'object') throw new Error('Invalid ISS response');
  const data = value as Record<string, unknown>;
  const bounds: Record<string, [number, number]> = {
    latitude: [-90, 90], longitude: [-180, 180], altitude: [100, 2000],
    velocity: [0, 50000], timestamp: [1, 9999999999],
  };
  for (const [key, [min, max]] of Object.entries(bounds)) {
    const number = data[key];
    if (typeof number !== 'number' || !Number.isFinite(number) || number < min || number > max) throw new Error('Invalid ISS ' + key);
  }
  if (data.id !== 25544 || data.units !== 'kilometers') throw new Error('Unexpected satellite or units');
  return {
    latitude: data.latitude as number, longitude: data.longitude as number,
    altitude: data.altitude as number, velocity: data.velocity as number,
    timestamp: data.timestamp as number, visibility: typeof data.visibility === 'string' ? data.visibility : 'unknown',
    solar_lat: typeof data.solar_lat === 'number' && Math.abs(data.solar_lat) <= 90 ? data.solar_lat : undefined,
    solar_lon: typeof data.solar_lon === 'number' && Number.isFinite(data.solar_lon) ? data.solar_lon : undefined,
  };
}

export function orbitTimestamps(now: number): number[] {
  const seconds = Math.floor(now);
  return Array.from({ length: 10 }, (_, i) => seconds + (i - 3) * 600);
}

export function signalIsFresh(position: IssPosition | null, now = Date.now() / 1000): boolean {
  return Boolean(position && now - position.timestamp >= -15 && now - position.timestamp <= 45);
}

export function sunPoint(date: Date, observation: IssPosition | null): Point3 {
  if (observation && signalIsFresh(observation, date.getTime() / 1000) && observation.solar_lat !== undefined && observation.solar_lon !== undefined) {
    return toGlobePoint(observation.solar_lat, observation.solar_lon);
  }
  const day = (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000;
  const latitude = -23.44 * Math.cos(2 * Math.PI * (day + 10) / 365.25);
  const hours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  return toGlobePoint(latitude, 180 - hours * 15);
}

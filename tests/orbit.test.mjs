import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePosition, toGlobePoint, orbitTimestamps, signalIsFresh, sunPoint } from '../.test-build/orbit.js';
import { fetchObservation, IssRequestError } from '../.test-build/iss-client.js';

const now = 1795771831;
const position = (extra = {}) => ({ id: 25544, units: 'kilometers', latitude: 0, longitude: 0, altitude: 416, velocity: 27600, timestamp: now, visibility: 'daylight', ...extra });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, actual + ' vs ' + expected);

test('geographic conversion matches the Earth frame at cardinal points and orbital altitude', () => {
  const greenwich = toGlobePoint(0, 0); near(greenwich[0], 1); near(greenwich[1], 0); near(greenwich[2], 0);
  near(toGlobePoint(0, 90)[2], -1); near(toGlobePoint(90, 0)[1], 1);
  const [x,y,z] = toGlobePoint(51, -179, 416); near(Math.hypot(x,y,z), 1 + 416 / 6371);
  const a = toGlobePoint(0, 179.99), b = toGlobePoint(0, -179.99);
  assert.ok(Math.hypot(...a.map((n,i)=>n-b[i])) < .001, 'antimeridian remains spatially continuous');
});

test('invalid coordinates, wrong units and unrelated satellites cannot reach the scene', () => {
  for (const extra of [{ latitude: 91 }, { longitude: NaN }, { altitude: -1 }, { velocity: Infinity }, { units: 'miles' }, { id: 1 }]) {
    assert.throws(() => parsePosition(position(extra)));
  }
  assert.equal(parsePosition(position()).altitude, 416);
});

test('the orbit request stays within ten samples and includes now in a 90-minute window', () => {
  const stamps = orbitTimestamps(now + .9);
  assert.equal(stamps.length, 10); assert.equal(stamps[3], now);
  assert.equal(stamps[0], now - 1800); assert.equal(stamps[9], now + 3600);
});

test('a stale or future signal is not reported as live', () => {
  const p = parsePosition(position());
  assert.equal(signalIsFresh(p, now + 10), true);
  assert.equal(signalIsFresh(p, now + 46), false);
  assert.equal(signalIsFresh(p, now - 60), false);
  assert.equal(signalIsFresh(null, now), false);
});

test('batched observations choose the current sample, retain predictions and forward abort signals', async () => {
  const controller = new AbortController(); let url;
  const result = await fetchObservation(true, controller.signal, now, async (request, options) => {
    url = request; assert.equal(options.signal, controller.signal);
    assert.equal(options.cache, 'no-store');
    return new Response(JSON.stringify(orbitTimestamps(now).map(timestamp => position({ timestamp }))));
  });
  assert.equal(result.position.timestamp, now); assert.equal(result.path.length, 10);
  assert.ok(url.includes('/positions?timestamps='));
});

test('missing current-time observations and malformed payloads fail instead of inventing a location', async () => {
  const signal = new AbortController().signal;
  for (const payload of [[], [position({timestamp:now-200}), position({timestamp:now-100})], { error: 'unavailable' }]) {
    await assert.rejects(fetchObservation(true, signal, now, async()=>new Response(JSON.stringify(payload))));
  }
});

test('rate limiting preserves the provider retry delay and failed requests stay failures', async () => {
  await assert.rejects(fetchObservation(false, new AbortController().signal, now, async()=>new Response('{}',{status:429,headers:{'retry-after':'90'}})), error => error instanceof IssRequestError && error.retryAfter === 90000);
  await assert.rejects(fetchObservation(false, new AbortController().signal, now, async()=>new Response('{}',{status:503})), IssRequestError);
});

test('sunlight uses a fresh provider position and has a finite normalized offline approximation', () => {
  const date = new Date(now * 1000);
  assert.deepEqual(sunPoint(date, parsePosition(position({solar_lat:0,solar_lon:90}))), toGlobePoint(0,90));
  near(Math.hypot(...sunPoint(date,null)),1);
});

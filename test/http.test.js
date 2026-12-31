import test from 'node:test';
import assert from 'node:assert/strict';
import { EventHub, parseFilters, readPruneRequest, registerRoutes } from '../src/http.js';
import { dayOf, shiftDay } from '../src/config.js';

const now = Date.UTC(2026, 11, 18, 16, 1);
const request = (body, headers = {}) => new Request('https://dsh.example/api/local-token-log/prune', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('query fields are bounded and Shanghai range is inclusive', () => {
  const filters = parseFilters(new URL('https://dsh.example/snapshot?range=7d&groupByRoot=false'), now);
  assert.equal(filters.from, '2026-12-13');
  assert.equal(filters.to, '2026-12-19');
  assert.equal(filters.groupByRoot, false);
  assert.throws(() => parseFilters(new URL('https://dsh.example/?from=2026-02-30'), now));
  assert.throws(() => parseFilters(new URL(`https://dsh.example/?search=${'x'.repeat(129)}`), now));
  assert.throws(() => parseFilters(new URL('https://dsh.example/?status=whatever'), now));
});

test('cleanup requires small JSON, explicit confirmation and same-site mutation', async () => {
  assert.deepEqual(await readPruneRequest(request({ all: true, confirm: 'DELETE' })), { all: true });
  const beforeDay = shiftDay(dayOf(now), -89);
  assert.deepEqual(await readPruneRequest(request({ days: 90, beforeDay, confirm: 'DELETE' }), now), { days: 90, beforeDay });
  await assert.rejects(readPruneRequest(request({ days: 90, confirm: 'DELETE' }), now), error => error.status === 400);
  await assert.rejects(readPruneRequest(request({ all: true })), error => error.status === 400);
  await assert.rejects(readPruneRequest(request({ all: true, confirm: 'DELETE' }, { 'sec-fetch-site': 'cross-site' })), error => error.status === 403);
  await assert.rejects(readPruneRequest(request({ all: true, confirm: 'DELETE' }, { origin: 'https://evil.example' })), error => error.status === 403);
  // DSH bridges requests with base http://dsh.internal while preserving real Host and Origin headers.
  const bridged = new Request('http://dsh.internal/api/local-token-log/prune', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'dsh.example', origin: 'https://dsh.example' },
    body: JSON.stringify({ all: true, confirm: 'DELETE' }),
  });
  assert.deepEqual(await readPruneRequest(bridged, now), { all: true });
  const bridgedPort = new Request('http://dsh.internal/api/local-token-log/prune', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000' },
    body: JSON.stringify({ all: true, confirm: 'DELETE' }),
  });
  assert.deepEqual(await readPruneRequest(bridgedPort, now), { all: true });
  const bridgedWrong = new Request('http://dsh.internal/api/local-token-log/prune', {
    method: 'POST',
    headers: { 'content-type': 'application/json', host: 'dsh.example', origin: 'https://evil.example' },
    body: JSON.stringify({ all: true, confirm: 'DELETE' }),
  });
  await assert.rejects(readPruneRequest(bridgedWrong, now), error => error.status === 403);
  for (const badHeaders of [
    { host: '@dsh.example', origin: 'https://dsh.example' },
    { host: 'dsh.example/', origin: 'https://dsh.example' },
    { host: 'dsh.example', origin: 'https://u:p@dsh.example/path' },
    { origin: 'http://dsh.example' },
  ]) {
    const req = new Request(badHeaders.host ? 'http://dsh.internal/api/local-token-log/prune' : 'https://dsh.example/api/local-token-log/prune', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...badHeaders },
      body: JSON.stringify({ all: true, confirm: 'DELETE' }),
    });
    await assert.rejects(readPruneRequest(req, now), error => error.status === 403);
  }
  await assert.rejects(readPruneRequest(request({ all: true, confirm: 'DELETE', padding: 'x'.repeat(4096) })), error => error.status === 413);
});

test('SSE has no idle timer, caps clients, coalesces unread updates and disposes', async () => {
  let revision = 1;
  const hub = new EventHub(() => ({ revision, pendingRecords: 0 }), { maxClients: 1 });
  assert.equal(hub.timer, null);
  const response = hub.response(new Request('https://dsh.example/events'));
  assert.equal(hub.response(new Request('https://dsh.example/events')).status, 429);
  for (let index = 0; index < 1000; index++) { revision++; hub.changed(); }
  assert.equal(hub.clients.size, 1);
  assert.ok([...hub.clients][0].pending.length < 512);
  const reader = response.body.getReader();
  const initial = new TextDecoder().decode((await reader.read()).value);
  assert.match(initial, /event: change/);
  await reader.cancel();
  assert.equal(hub.clients.size, 0);
  assert.equal(hub.timer, null);
  hub.close();
});

test('registered routes use only exact owner-gated connection contract and bounded readers', async () => {
  const routes = new Map();
  const disposers = [];
  const ctx = { effect: callback => { const dispose = callback(); if (dispose) disposers.push(dispose); }, connection: { fetch: { register: route => { routes.set(route.path, route); return () => routes.delete(route.path); } } } };
  let releaseQuery;
  const ledger = { query: () => new Promise(resolve => { releaseQuery = resolve; }), health: () => ({ revision: 1, retentionDays: 90 }), prune: async () => ({ removedDays: 0, removedRecords: 0 }), async *exportRecords() { yield '{"schema":1}\n'; } };
  const hub = new EventHub(() => ledger.health());
  registerRoutes(ctx, ledger, hub, { now: () => now, maxReaders: 1 });
  const snapshot = routes.get('/api/local-token-log/snapshot');
  assert.deepEqual(snapshot.methods, ['GET']);
  assert.equal(Object.hasOwn(snapshot, 'auth'), false);
  assert.equal(routes.get('/api/local-token-log/prune').requestBody, 'streaming');
  const pending = snapshot.fetch(new Request('https://dsh.example/snapshot'));
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 429);
  releaseQuery({ summary: {}, models: [], sessions: [], page: { items: [] } });
  assert.equal((await pending).status, 200);
  const result = await routes.get('/api/local-token-log/export').fetch(new Request('https://dsh.example/export?format=jsonl'));
  assert.match(await result.text(), /"schema":1/);
  assert.equal((await routes.get('/api/local-token-log/prune').fetch(request({ all: true }))).status, 400);
  for (const dispose of disposers.reverse()) await dispose();
  hub.close();
});

test('aborted SSE requests and plugin unload release every subscriber and timer', async () => {
  const hub = new EventHub(() => ({ revision: 0 }));
  const controller = new AbortController();
  controller.abort();
  const abandoned = hub.response(new Request('https://dsh.example/events', { signal: controller.signal }));
  assert.equal(await abandoned.text(), '');
  assert.equal(hub.clients.size, 0);
  assert.equal(hub.timer, null);
  const one = hub.response(new Request('https://dsh.example/events'));
  const two = hub.response(new Request('https://dsh.example/events'));
  assert.equal(hub.clients.size, 2);
  hub.close();
  assert.equal(hub.clients.size, 0);
  assert.equal(hub.timer, null);
  await one.body.cancel();
  await two.body.cancel();
  assert.equal(hub.response(new Request('https://dsh.example/events')).status, 503);
});

test('export cancellation and iterator failure release the bounded query lease', async () => {
  const routes = new Map();
  const disposers = [];
  const ctx = { effect: callback => { const disposer = callback(); if (disposer) disposers.push(disposer); }, connection: { fetch: { register: route => { routes.set(route.path, route); return () => routes.delete(route.path); } } } };
  let cancelled = 0;
  let failMode = 'none';
  const original = new Error('read failed');
  const ledger = {
    health: () => ({ retentionDays: 90, revision: 0 }),
    query: async () => ({ summary: {}, page: { items: [] } }),
    async *exportRecords() {
      try {
        if (failMode === 'initial') throw original;
        yield 'first\n';
        if (failMode === 'midstream') throw original;
        yield 'second\n';
      } finally { cancelled++; }
    },
  };
  const hub = new EventHub(() => ledger.health());
  registerRoutes(ctx, ledger, hub, { maxReaders: 1, now: () => now });
  const exportRoute = routes.get('/api/local-token-log/export');
  const snapshot = routes.get('/api/local-token-log/snapshot');
  const first = await exportRoute.fetch(new Request('https://dsh.example/export'));
  const reader = first.body.getReader();
  await reader.read();
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 429);
  await reader.cancel();
  assert.equal(cancelled, 1);
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 200);
  failMode = 'initial';
  const initialFail = await exportRoute.fetch(new Request('https://dsh.example/export'));
  assert.equal(initialFail.status, 500);
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 200);
  failMode = 'midstream';
  const midFail = await exportRoute.fetch(new Request('https://dsh.example/export'));
  await assert.rejects(midFail.text(), error => error === original);
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 200);
  failMode = 'none';
  const aborted = new AbortController();
  aborted.abort();
  await exportRoute.fetch(new Request('https://dsh.example/export', { signal: aborted.signal }));
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 200);
  // Empty export releases the reader lease immediately without waiting for body consumption.
  ledger.exportRecords = async function* () { /* empty */ };
  const empty = await exportRoute.fetch(new Request('https://dsh.example/export?format=jsonl'));
  assert.equal(empty.status, 200);
  assert.equal((await snapshot.fetch(new Request('https://dsh.example/snapshot'))).status, 200);
  for (const dispose of disposers.reverse()) await dispose();
  hub.close();
});

test('new SSE client does not trigger redundant change frames on existing clients', async () => {
  const hub = new EventHub(() => ({ revision: 7, pendingRecords: 0 }), { maxClients: 4 });
  const first = hub.response(new Request('https://dsh.example/events'));
  const reader = first.body.getReader();
  const initial = new TextDecoder().decode((await reader.read()).value);
  assert.match(initial, /"revision":7/);
  const second = hub.response(new Request('https://dsh.example/events'));
  assert.equal([...hub.clients][0].pending, null);
  await reader.cancel();
  await second.body.cancel();
  hub.close();
});

test('cleanup binds the confirmed boundary and refuses a request crossing Shanghai midnight', async () => {
  const routes = new Map();
  const disposers = [];
  const ctx = { effect: callback => { const dispose = callback(); if (dispose) disposers.push(dispose); }, connection: { fetch: { register: route => { routes.set(route.path, route); return () => routes.delete(route.path); } } } };
  let clock = Date.UTC(2026, 11, 18, 15, 59, 59, 999);
  const deletions = [];
  const ledger = { health: () => ({ retentionDays: 90 }), prune: async scope => { deletions.push(scope); return { removedDays: 0, removedRecords: 0 }; } };
  const hub = new EventHub(() => ledger.health());
  registerRoutes(ctx, ledger, hub, { now: () => clock });
  const prune = routes.get('/api/local-token-log/prune');
  clock += 2;
  const expired = await prune.fetch(request({ days: 30, beforeDay: '2026-11-19', confirm: 'DELETE' }));
  assert.equal(expired.status, 409);
  assert.deepEqual(deletions, []);
  const fresh = await prune.fetch(request({ days: 30, beforeDay: '2026-11-20', confirm: 'DELETE' }));
  assert.equal(fresh.status, 200);
  assert.deepEqual(deletions, [{ beforeDay: '2026-11-20' }]);
  for (const dispose of disposers.reverse()) await dispose();
  hub.close();
});

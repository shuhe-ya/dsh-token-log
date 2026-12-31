import { API_PREFIX, TIME_ZONE, dayOf, shiftDay } from './config.js';

const SOURCES = new Set(['chat', 'subagent', 'compaction', 'title', 'other']);
const STATUSES = new Set(['success', 'error', 'aborted', 'incomplete']);
const HEADERS = { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' };
const encoder = new TextEncoder();

function problem(message, status = 400) { return Object.assign(new Error(message), { status }); }
function json(value, status = 200) { return Response.json(value, { status, headers: HEADERS }); }

function sameAuthorityOrigin(origin, request) {
  if (typeof origin !== 'string' || /[\s@?#]/.test(origin)) return false;
  let parsed;
  try { parsed = new URL(origin); } catch { return false; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password || parsed.pathname !== '/' || parsed.search || parsed.hash) return false;
  if (origin.slice(parsed.protocol.length + 2).includes('/')) return false;
  // DSH bridges HTTP requests with base http://dsh.internal while preserving the real Host header.
  const rawHost = request.headers.get('host');
  if (rawHost) {
    const host = rawHost.trim();
    if (!host || /[\s/@?#]/.test(host)) return false;
    let hostUrl;
    try { hostUrl = new URL(`${parsed.protocol}//${host}`); } catch { return false; }
    return hostUrl.host === parsed.host && hostUrl.pathname === '/' && !hostUrl.search && !hostUrl.hash && !hostUrl.username && !hostUrl.password;
  }
  let requestUrl;
  try { requestUrl = new URL(request.url); } catch { return false; }
  return parsed.origin === requestUrl.origin;
}

function validDay(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function parseFilters(url, now = Date.now()) {
  const params = url.searchParams;
  const range = params.get('range') || 'today';
  if (!['today', '7d', '30d', 'all'].includes(range)) throw problem('Invalid time range');
  const today = dayOf(now);
  const result = { limit: 50, groupByRoot: true };
  if (range !== 'all') {
    result.from = shiftDay(today, -(range === 'today' ? 0 : range === '7d' ? 6 : 29));
    result.to = today;
  }
  for (const key of ['from', 'to']) {
    if (!params.has(key)) continue;
    const value = params.get(key);
    if (!validDay(value)) throw problem(`Invalid ${key} day`);
    result[key] = value;
  }
  if (result.from && result.to && result.from > result.to) throw problem('from must not exceed to');
  for (const key of ['provider', 'model', 'source', 'status', 'sessionId', 'rootSessionId', 'search', 'cursor']) {
    const value = params.get(key);
    if (!value) continue;
    if (value.length > (key === 'cursor' ? 2048 : key === 'search' ? 128 : 256)) throw problem(`${key} is too long`);
    result[key] = value;
  }
  if (result.source && !SOURCES.has(result.source)) throw problem('Invalid source');
  if (result.status && !STATUSES.has(result.status)) throw problem('Invalid status');
  if (params.has('groupByRoot')) {
    const value = params.get('groupByRoot');
    if (value !== 'true' && value !== 'false') throw problem('Invalid groupByRoot');
    result.groupByRoot = value === 'true';
  }
  return result;
}

export async function readPruneRequest(request, now = Date.now()) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') throw problem('Cross-site mutation refused', 403);
  const origin = request.headers.get('origin');
  if (origin && !sameAuthorityOrigin(origin, request)) throw problem('Cross-origin mutation refused', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw problem('Content-Type must be application/json', 415);
  }
  const reader = request.body?.getReader();
  let size = 0;
  const chunks = [];
  try {
    if (reader) while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) { await reader.cancel(); throw problem('Request body exceeds 4 KiB', 413); }
      chunks.push(value);
    }
  } finally { reader?.releaseLock(); }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw problem('Invalid JSON'); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || body.confirm !== 'DELETE') throw problem('Explicit DELETE confirmation required');
  if (Object.keys(body).some(key => !['confirm', 'all', 'days', 'beforeDay'].includes(key))) throw problem('Unknown cleanup field');
  if (body.all === true && body.days === undefined && body.beforeDay === undefined) return { all: true };
  if (body.all !== undefined && body.all !== false) throw problem('Invalid cleanup mode');
  if (!Number.isSafeInteger(body.days) || body.days < 1 || body.days > 36500) throw problem('days must be between 1 and 36500');
  if (typeof body.beforeDay !== 'string' || !validDay(body.beforeDay)) throw problem('Confirmed beforeDay is required');
  const expected = shiftDay(dayOf(now), -(body.days - 1));
  if (body.beforeDay !== expected) throw problem('Cleanup date changed; refresh and confirm the new boundary', 409);
  return { days: body.days, beforeDay: body.beforeDay };
}

/** One bounded pending invalidation per client; no timers exist without subscribers. */
export class EventHub {
  constructor(health, { maxClients = 8, heartbeatMs = 25000 } = {}) {
    this.health = health;
    this.maxClients = maxClients;
    this.heartbeatMs = heartbeatMs;
    this.clients = new Set();
    this.timer = null;
    this.disposed = false;
  }

  changed() {
    if (!this.clients.size || this.disposed) return;
    const frame = this._changeFrame();
    if (!frame) return;
    for (const client of this.clients) { client.pending = frame; client.send(); }
  }

  _changeFrame() {
    let health;
    try { health = this.health(); } catch { return null; }
    return `event: change\ndata: ${JSON.stringify({ revision: health.revision, pendingRecords: health.pendingRecords, droppedRecords: health.droppedRecords, writeErrors: health.writeErrors })}\n\n`;
  }

  response(request) {
    if (this.disposed) return json({ error: 'Plugin is unloading' }, 503);
    if (this.clients.size >= this.maxClients) return json({ error: 'Too many live connections' }, 429);
    const client = { controller: null, pending: null, closed: false };
    const cleanup = () => {
      if (client.closed) return;
      client.closed = true;
      request.signal.removeEventListener('abort', cleanup);
      this.clients.delete(client);
      try { client.controller?.close(); } catch { /* already cancelled */ }
      if (!this.clients.size && this.timer) { clearInterval(this.timer); this.timer = null; }
    };
    client.close = cleanup;
    client.send = () => {
      if (client.closed || !client.pending || (client.controller?.desiredSize ?? 0) <= 0) return;
      try { client.controller.enqueue(encoder.encode(client.pending)); client.pending = null; }
      catch { cleanup(); }
    };
    const stream = new ReadableStream({
      start: controller => {
        client.controller = controller;
        this.clients.add(client);
        request.signal.addEventListener('abort', cleanup, { once: true });
        if (request.signal.aborted) { cleanup(); return; }
        if (!this.timer) {
          this.timer = setInterval(() => {
            for (const peer of this.clients) { peer.pending ??= ': keep-alive\n\n'; peer.send(); }
          }, this.heartbeatMs);
          this.timer.unref?.();
        }
        const frame = this._changeFrame();
        if (frame) { client.pending = frame; client.send(); }
      },
      pull: () => client.send(),
      cancel: cleanup,
    }, { highWaterMark: 1 });
    return new Response(stream, { headers: { ...HEADERS, 'content-type': 'text/event-stream', 'x-accel-buffering': 'no' } });
  }

  close() {
    this.disposed = true;
    for (const client of [...this.clients]) client.close();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }
}

async function iteratorResponse(iterator, request, headers, release) {
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    request.signal.removeEventListener('abort', abort);
    release();
  };
  const stop = async () => { try { await iterator.return?.(); } finally { finish(); } };
  const abort = () => { stop().catch(() => {}); };
  request.signal.addEventListener('abort', abort, { once: true });
  if (request.signal.aborted) {
    await stop();
    return new Response(null, { status: 499, headers: HEADERS });
  }
  let first;
  try {
    first = await iterator.next();
  } catch (error) {
    await stop().catch(() => {});
    throw error;
  }
  if (request.signal.aborted) {
    await stop();
    return new Response(null, { status: 499, headers: HEADERS });
  }
  if (first.done) {
    finish();
    return new Response(null, { headers: { ...HEADERS, ...headers } });
  }
  let firstQueued = false;
  const stream = new ReadableStream({
    async pull(controller) {
      try {
        if (request.signal.aborted) { await stop(); controller.close(); return; }
        if (!firstQueued) {
          firstQueued = true;
          if (first.done) { finish(); controller.close(); return; }
          controller.enqueue(typeof first.value === 'string' ? encoder.encode(first.value) : first.value);
          return;
        }
        const { value, done } = await iterator.next();
        if (done) { finish(); controller.close(); }
        else controller.enqueue(typeof value === 'string' ? encoder.encode(value) : value);
      } catch (error) {
        if (request.signal.aborted) { finish(); controller.close(); return; }
        finish();
        controller.error(error);
      }
    },
    cancel: stop,
  }, { highWaterMark: 1 });
  return new Response(stream, { headers: { ...HEADERS, ...headers } });
}

export function registerRoutes(ctx, ledger, hub, { now = Date.now, maxReaders = 2 } = {}) {
  let readers = 0;
  let disposed = false;
  const acquire = () => {
    if (disposed) throw problem('Plugin is unloading', 503);
    if (readers >= maxReaders) throw problem('Too many concurrent log queries; retry shortly', 429);
    readers++;
    let released = false;
    return () => { if (!released) { released = true; readers--; } };
  };
  ctx.effect(() => () => { disposed = true; });
  const register = (path, methods, handler) => ctx.effect(() => ctx.connection.fetch.register({
    path: `${API_PREFIX}${path}`, methods, requestBody: path === '/prune' ? 'streaming' : 'buffered',
    async fetch(request) {
      try { return await handler(request); }
      catch (error) {
        const status = Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599 ? error.status : 500;
        return json({ error: status < 500 && typeof error?.message === 'string' ? error.message : 'Log operation failed; check recording health' }, status);
      }
    },
  }));
  register('/snapshot', ['GET'], async request => {
    const filters = parseFilters(new URL(request.url), now());
    const release = acquire();
    try {
      const result = await ledger.query(filters, request.signal);
      return json({ ...result, health: ledger.health(), settings: { retentionDays: ledger.health().retentionDays, timeZone: TIME_ZONE }, coverage: 'host-observed-adapter-usage' });
    } finally { release(); }
  });
  register('/events', ['GET'], request => hub.response(request));
  register('/export', ['GET'], async request => {
    const url = new URL(request.url);
    const filters = parseFilters(url, now());
    delete filters.cursor;
    const format = url.searchParams.get('format') || 'csv';
    if (!['csv', 'jsonl'].includes(format)) throw problem('Invalid export format');
    const release = acquire();
    try {
      const iterator = ledger.exportRecords(filters, format, request.signal)[Symbol.asyncIterator]();
      return await iteratorResponse(iterator, request, {
        'content-type': format === 'csv' ? 'text/csv; charset=utf-8' : 'application/x-ndjson; charset=utf-8',
        'content-disposition': `attachment; filename="token-log-${dayOf(now())}.${format}"`,
      }, release);
    } catch (error) { release(); throw error; }
  });
  register('/prune', ['POST'], async request => {
    const body = await readPruneRequest(request, now());
    const result = await ledger.prune(body.all ? { all: true } : { beforeDay: body.beforeDay });
    hub.changed();
    return json({ ...result, health: ledger.health() });
  });
}

import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { dayOf } from './config.js';
import { redact } from './privacy.js';

export { redact };

const USAGE_KEYS = ['inputTokens', 'outputTokens', 'totalTokens', 'cacheReadTokens', 'cacheWriteTokens', 'reasoningTokens'];
const SUCCESS_REASONS = new Set(['stop', 'tool-calls', 'max-tokens']);

function text(value, max = 256) {
  return typeof value === 'string' ? value.slice(0, max) : null;
}

export function copyUsage(value) {
  if (!value || typeof value !== 'object') return null;
  const usage = {};
  for (const key of USAGE_KEYS) {
    if (Number.isSafeInteger(value[key]) && value[key] >= 0) usage[key] = value[key];
  }
  return Object.keys(usage).length ? usage : null;
}

function errorView(value) {
  if (value === null || value === undefined) return null;
  const raw = typeof value === 'string' ? value : value.message || 'Model stream failed';
  const message = typeof raw === 'string' ? raw.slice(0, 4096) : 'Model stream failed';
  // Provider failures sometimes embed a full request/response JSON after a status;
  // avoid truncating short leading bracket tags like "[429]" or "[rate_limit]".
  const structuredAt = typeof message === 'string' ? message.search(/\{|\[\s*[\{"\[]/) : -1;
  const summary = structuredAt >= 0 ? `${message.slice(0, structuredAt)}[structured response omitted]` : message;
  return {
    code: text(value.code, 64),
    status: Number.isSafeInteger(value.status) ? value.status : null,
    message: redact(summary),
  };
}

export function sessionMetadata(ctx, options) {
  const sessionId = text(options.sessionId, 128);
  const purpose = text(options.purpose, 64);
  let session;
  try { session = sessionId ? ctx.get('sessions')?.get(sessionId) : undefined; } catch { /* optional live lookup */ }
  let rootSessionId = null;
  const parentSessionId = text(session?.header?.parentSession, 128);
  if (session) {
    const visited = new Set();
    let current = session;
    for (let depth = 0; current && depth < 64; depth++) {
      if (visited.has(current.id)) break;
      visited.add(current.id);
      const parentId = current.header?.parentSession;
      if (!parentId) { rootSessionId = text(current.id, 128); break; }
      try { current = ctx.get('sessions')?.get(parentId); }
      catch { break; }
    }
  }
  let sessionTitle = null;
  try { sessionTitle = session ? text(ctx.get('sessionTitle')?.get(session)?.title, 256) : null; } catch { /* optional title */ }
  const source = purpose === 'compaction' ? 'compaction'
    : purpose === 'session-title' ? 'title'
      : session?.header?.origin === 'subagent' ? 'subagent'
        : !purpose && sessionId && session ? 'chat' : 'other';
  return { sessionId, parentSessionId, rootSessionId, sessionTitle: sessionTitle ? redact(sessionTitle) : null, source, purpose };
}

/** Observe one consumed stream; the original iterator, chunks, errors and signal remain authoritative. */
export async function* observeStream(options, next, {
  record,
  metadata = () => ({}),
  wall = Date.now,
  monotonic = () => performance.now(),
  id = randomUUID,
} = {}) {
  const startTime = wall();
  const time0 = monotonic();
  let info = {};
  try { info = metadata(options) || {}; } catch { /* recording may not break a model call */ }
  let usage = null;
  let finishReason = null;
  let failure = null;
  let thrown = false;
  let ttftMs = null;
  let firstTextMs = null;
  try {
    for await (const chunk of next()) {
      try {
        if (chunk.type === 'usage') {
          const nextUsage = copyUsage(chunk.usage);
          if (nextUsage) usage = nextUsage;
        }
        if (chunk.type === 'finish') {
          finishReason = text(chunk.reason?.kind, 64);
          failure = chunk.reason?.failure ?? failure;
        }
        const generated = (chunk.type === 'text-delta' || chunk.type === 'reasoning-delta') && typeof chunk.text === 'string' && chunk.text.length > 0;
        const toolGenerated = chunk.type === 'tool-call-delta'
          && ((typeof chunk.name === 'string' && chunk.name.length > 0) || (typeof chunk.argumentsDelta === 'string' && chunk.argumentsDelta.length > 0));
        if (ttftMs === null && (generated || toolGenerated)) ttftMs = Math.max(0, monotonic() - time0);
        if (firstTextMs === null && chunk.type === 'text-delta' && generated) firstTextMs = Math.max(0, monotonic() - time0);
      } catch { /* never transform or suppress a chunk because observation failed */ }
      yield chunk;
    }
  } catch (error) {
    thrown = true;
    failure = error;
    throw error;
  } finally {
    try {
      const endTime = wall();
      const durationMs = Math.max(0, monotonic() - time0);
      const cancelled = finishReason === 'aborted'
        || (!SUCCESS_REASONS.has(finishReason) && (options.signal?.aborted || failure?.name === 'AbortError'));
      const status = cancelled ? 'aborted' : thrown || finishReason === 'error' ? 'error'
        : SUCCESS_REASONS.has(finishReason) ? 'success' : 'incomplete';
      const hasRequiredUsage = usage && Number.isSafeInteger(usage.inputTokens) && Number.isSafeInteger(usage.outputTokens);
      const allZero = usage && Object.values(usage).every(value => value === 0);
      const usageStatus = usage === null ? 'missing' : !hasRequiredUsage || (status !== 'success' && allZero) ? 'unverified' : 'reported';
      const result = record?.({
        schema: 1, id: id(), startTime, endTime, day: dayOf(endTime),
        provider: text(options.provider, 256), model: text(options.model, 256),
        sessionId: null, parentSessionId: null, rootSessionId: null, sessionTitle: null, source: 'other', purpose: text(options.purpose, 64),
        ...info, reasoningEffort: text(options.reasoningEffort, 64),
        usage, usageStatus, status, finishReason, durationMs, ttftMs, firstTextMs,
        outputTokensPerSecond: usageStatus === 'reported' && durationMs > 0 && Number.isSafeInteger(usage?.outputTokens)
          ? usage.outputTokens * 1000 / durationMs : null,
        error: errorView(failure),
      });
      result?.catch?.(() => {});
    } catch { /* log failure is deliberately isolated from the original stream outcome */ }
  }
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { copyUsage, observeStream, redact, sessionMetadata } from '../src/collector.js';

function fixture(chunks, overrides = {}) {
  const records = [];
  const options = { provider: 'local', model: 'model' };
  let tick = 0;
  const iterator = observeStream(options, async function* () { yield* chunks; }, {
    record: record => records.push(record), wall: () => Date.UTC(2026, 11, 18, 16, 1), monotonic: () => tick++ * 10,
    id: () => 'record-1', ...overrides,
  });
  return { records, options, iterator };
}

test('preserves chunk identities, disjoint cache counts and latest cumulative usage', async () => {
  const chunks = [
    { type: 'block-start', index: 0, blockType: 'text' },
    { type: 'text-delta', index: 0, text: 'hello' },
    { type: 'usage', usage: { inputTokens: 10, outputTokens: 1 } },
    { type: 'usage', usage: { inputTokens: 10, outputTokens: 3, cacheReadTokens: 20, totalTokens: 33, reasoningTokens: 2 } },
    { type: 'finish', reason: { kind: 'stop' } },
  ];
  const { iterator, records } = fixture(chunks);
  const seen = [];
  for await (const chunk of iterator) seen.push(chunk);
  chunks.forEach((chunk, index) => assert.equal(seen[index], chunk));
  assert.equal(records.length, 1);
  assert.equal(records[0].usage.inputTokens, 10);
  assert.equal(records[0].usage.totalTokens, 33);
  assert.equal(records[0].usage.outputTokens, 3);
  assert.equal(records[0].status, 'success');
  assert.equal(records[0].day, '2026-12-19');
  assert.equal(records[0].ttftMs, 10);
});

test('no consumption makes no request or log; early return propagates cleanup once', async () => {
  let calls = 0;
  let cleaned = 0;
  const records = [];
  const iterator = observeStream({}, async function* () { calls++; try { yield { type: 'text-delta', text: 'x' }; yield {}; } finally { cleaned++; } }, { record: r => records.push(r) });
  assert.equal(calls, 0);
  assert.equal(records.length, 0);
  await iterator.next();
  await iterator.return();
  assert.equal(calls, 1);
  assert.equal(cleaned, 1);
  assert.equal(records.length, 1);
  assert.equal(records[0].status, 'incomplete');
  assert.equal(records[0].usageStatus, 'missing');
});

test('throws the original exception even when logging fails', async () => {
  const original = new Error('provider failed');
  const iterator = observeStream({}, async function* () { throw original; }, { record: () => { throw new Error('disk failed'); } });
  await assert.rejects(iterator.next(), error => error === original);
});

test('failure zeros stay unverified; missing total and reasoning stay missing', async () => {
  const { iterator, records } = fixture([{ type: 'usage', usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 } }, { type: 'finish', reason: { kind: 'error', failure: { code: 'BAD', message: 'Bearer secret' } } }]);
  for await (const _chunk of iterator) { /* drain */ }
  assert.equal(records[0].usageStatus, 'unverified');
  assert.equal(records[0].status, 'error');
  assert.equal(records[0].error.message, 'Bearer [redacted]');
  assert.deepEqual(copyUsage({ inputTokens: 2, outputTokens: 3, totalTokens: -1, reasoningTokens: NaN }), { inputTokens: 2, outputTokens: 3 });
});

test('only meaningful generated fragments start local TTFT, not tool ID or empty text', async () => {
  const { iterator, records } = fixture([{ type: 'text-delta', text: '' }, { type: 'tool-call-delta', id: 'id', argumentsDelta: '' }, { type: 'tool-call-delta', id: 'id', name: 'tool' }, { type: 'finish', reason: { kind: 'tool-calls' } }]);
  for await (const _chunk of iterator) { /* drain */ }
  assert.equal(records[0].ttftMs, 10);
  assert.equal(records[0].firstTextMs, null);
});

test('cancellation is reported without altering signal', async () => {
  const controller = new AbortController();
  const records = [];
  const iterator = observeStream({ signal: controller.signal }, async function* () { controller.abort(); yield {}; }, { record: r => records.push(r) });
  for await (const _chunk of iterator) { /* drain */ }
  assert.equal(records[0].status, 'aborted');
  assert.equal(controller.signal.aborted, true);
});

test('live ancestry is bounded; side conversation is not a subagent and missing parent is unknown', () => {
  const sessions = new Map([
    ['root', { id: 'root', header: {} }],
    ['child', { id: 'child', header: { parentSession: 'root', origin: 'subagent' } }],
    ['side', { id: 'side', header: { parentSession: 'root', origin: 'side' } }],
    ['lost', { id: 'lost', header: { parentSession: 'missing' } }],
    ['loop', { id: 'loop', header: { parentSession: 'loop' } }],
  ]);
  const ctx = { get: key => key === 'sessions' ? { get: id => sessions.get(id) } : undefined };
  assert.equal(sessionMetadata(ctx, { sessionId: 'child' }).source, 'subagent');
  assert.equal(sessionMetadata(ctx, { sessionId: 'child' }).rootSessionId, 'root');
  assert.equal(sessionMetadata(ctx, { sessionId: 'side' }).source, 'chat');
  assert.equal(sessionMetadata(ctx, { sessionId: 'lost' }).rootSessionId, null);
  assert.equal(sessionMetadata(ctx, { sessionId: 'loop' }).rootSessionId, null);
  assert.equal(sessionMetadata(ctx, { purpose: 'compaction' }).source, 'compaction');
  assert.equal(sessionMetadata(ctx, {}).source, 'other');
});

test('error redaction bounds work and omits common credentials', () => {
  const result = redact('api_key=abcdef https://server/path?token=abcdef&x=ok Bearer abcdef sk-abcdefghijkl');
  assert.equal(result.includes('abcdef'), false);
  assert.equal(redact('{"api_key":"abcdefghijk"}').includes('abcdefghijk'), false);
  assert.ok(redact('x'.repeat(10000)).length <= 256);
});

test('structured provider failure payloads are not retained', async () => {
  const { iterator, records } = fixture([{ type: 'finish', reason: { kind: 'error', failure: { code: 'BAD', message: '400 {"prompt":"private prompt text"}' } } }]);
  for await (const _chunk of iterator) { /* drain */ }
  assert.equal(records[0].error.message, '400 [structured response omitted]');
});

test('preserves short bracket error tags, valid usage over malformed chunk, and completed status', async () => {
  const controller = new AbortController();
  const { iterator, records } = fixture([
    { type: 'usage', usage: { inputTokens: 8, outputTokens: 4, totalTokens: 12 } },
    { type: 'usage', usage: { inputTokens: -1 } },
    { type: 'finish', reason: { kind: 'stop' } },
  ], { options: undefined });
  const custom = [];
  const stream = observeStream({ signal: controller.signal }, async function* () {
    yield { type: 'usage', usage: { inputTokens: 8, outputTokens: 4, totalTokens: 12 } };
    yield { type: 'usage', usage: { inputTokens: -1 } };
    yield { type: 'finish', reason: { kind: 'stop' } };
    controller.abort();
  }, { record: r => custom.push(r) });
  for await (const _chunk of stream) { /* drain */ }
  assert.equal(custom[0].status, 'success');
  assert.equal(custom[0].usage.totalTokens, 12);
  const tagErr = [];
  const errStream = observeStream({}, async function* () {
    yield { type: 'finish', reason: { kind: 'error', failure: { message: '[429] Too many requests' } } };
  }, { record: r => tagErr.push(r) });
  for await (const _chunk of errStream) { /* drain */ }
  assert.equal(tagErr[0].error.message, '[429] Too many requests');
  for await (const _chunk of iterator) { /* drain */ }
  assert.equal(records[0].usage.totalTokens, 12);
});
test('absent usage remains missing even after a successful finish', async () => {
  const { iterator, records } = fixture([{ type: 'finish', reason: { kind: 'stop' } }]);
  for await (const _chunk of iterator) { /* drain */ }
  assert.equal(records[0].status, 'success');
  assert.equal(records[0].usage, null);
  assert.equal(records[0].usageStatus, 'missing');
  assert.equal(records[0].outputTokensPerSecond, null);
});

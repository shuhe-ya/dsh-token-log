import assert from 'node:assert/strict';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { observeStream } from '../src/collector.js';
import { dayOf } from '../src/config.js';
import { TokenLedger } from '../src/ledger.js';

// Synthetic data is confined to a unique temporary directory, never the live profile.
const chunkCount = 30000;
const chunk = Object.freeze({ type: 'text-delta', index: 0, text: 'x'.repeat(1024) });
async function* generated() {
  for (let index = 0; index < chunkCount; index++) yield chunk;
  yield { type: 'usage', usage: { inputTokens: 32, outputTokens: 32, totalTokens: 64 } };
  yield { type: 'finish', reason: { kind: 'stop' } };
}
async function drain(iterable) { let count = 0; for await (const _chunk of iterable) count++; return count; }
await drain(generated());
let captures = 0;
const beforeCapture = process.memoryUsage();
let start = performance.now();
await drain(generated());
const baselineMs = performance.now() - start;
start = performance.now();
const observedCount = await drain(observeStream({ provider: 'synthetic', model: 'synthetic' }, generated, { record: () => { captures++; } }));
const observedMs = performance.now() - start;
assert.equal(observedCount, chunkCount + 2);
assert.equal(captures, 1);
const afterCapture = process.memoryUsage();

const directory = await mkdtemp(join(tmpdir(), 'dsh-token-bench-'));
const now = Date.now();
const day = dayOf(now);
let ledger;
let reopened;
const accepted = 10000;
try {
  ledger = new TokenLedger({ directory, retentionDays: 0, now: () => now });
  await ledger.open();
  const beforeStorage = process.memoryUsage();
  start = performance.now();
  for (let index = 0; index < accepted; index++) {
    assert.equal(ledger.enqueue({
      schema: 1, id: `synthetic-${index}`, startTime: now - 100, endTime: now, day,
      provider: 'synthetic', model: `model-${index % 3}`, sessionId: `session-${index % 50}`, rootSessionId: `session-${index % 50}`,
      parentSessionId: null, sessionTitle: `Synthetic session ${index % 50}`, source: 'chat', purpose: null, reasoningEffort: null,
      usage: { inputTokens: 10, outputTokens: 5, cacheReadTokens: 5, totalTokens: 20 }, usageStatus: 'reported', status: 'success',
      finishReason: 'stop', durationMs: 100, ttftMs: 10, firstTextMs: 10, outputTokensPerSecond: 50, error: null,
    }), true);
    if ((index + 1) % 100 === 0) await ledger.flush();
  }
  await ledger.flush();
  const appendMs = performance.now() - start;
  start = performance.now();
  const result = await ledger.query({ limit: 50, groupByRoot: true });
  const queryMs = performance.now() - start;
  assert.equal(result.summary.requests, accepted);
  assert.equal(result.summary.totalTokens, accepted * 20);
  assert.equal(result.page.items.length, 50);
  assert.equal(ledger.health().droppedRecords, 0);
  const storedBytes = ledger.health().storedBytes;
  const afterStorage = process.memoryUsage();
  await ledger.close();
  ledger = null;
  reopened = new TokenLedger({ directory, retentionDays: 0, now: () => now });
  start = performance.now();
  await reopened.open();
  const reopenMs = performance.now() - start;
  console.log(JSON.stringify({
    kind: 'synthetic-local-smoke-benchmark',
    capture: { chunks: chunkCount, baselineMs: +baselineMs.toFixed(2), observedMs: +observedMs.toFixed(2), records: captures, rssDeltaBytes: afterCapture.rss - beforeCapture.rss },
    ledger: { records: accepted, storedBytes, appendAndSyncMs: +appendMs.toFixed(2), queryMs: +queryMs.toFixed(2), checkpointReopenMs: +reopenMs.toFixed(2), rssDeltaBytes: afterStorage.rss - beforeStorage.rss, returnedRows: result.page.items.length },
    limits: { maxPendingBytes: 1048576, queryReaders: 2, rows: 50, groups: 200, liveClients: 8 },
    caveat: 'Not a production overhead guarantee; RSS includes Node warm-up/GC and query costs depend on retained files and filters.',
  }, null, 2));
} finally {
  await ledger?.close();
  await reopened?.close();
  assert.equal(await realpath(directory), directory);
  assert.ok(directory.startsWith(join(tmpdir(), 'dsh-token-bench-')));
  await rm(directory, { recursive: true, force: true });
}

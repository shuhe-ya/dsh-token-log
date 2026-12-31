import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { TokenLedger } from '../src/ledger.js';
import { observeStream } from '../src/collector.js';

const NOW = Date.parse('2026-12-18T04:00:00Z');
const TODAY = '2026-12-18';
const DAY_MS = 86400000;

test('authentication and spaced passwords do not survive collection or durable JSONL', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    const message = 'Authorization: Basic dXNlcjpzZWNyZXQ=\npassword="correct horse battery staple"';
    const original = new Error(message);
    await assert.rejects(async () => {
      for await (const _chunk of observeStream({}, async function* () { throw original; }, { record: value => ledger.enqueue(value), wall: () => NOW })) { /* drain */ }
    }, error => error === original);
    assert.equal(ledger.enqueue(record('raw-validator', { error: { message } })), true);
    await ledger.flush();
    const stored = await fs.readFile(logPath(directory), 'utf8');
    assert.equal(stored.includes('dXNlcjpzZWNyZXQ='), false);
    assert.equal(stored.includes('horse battery staple'), false);
    assert.equal(ledger.health().writeErrors, 0);
  });
});

function dayAt(time) { return new Date(time + 8 * 3600000).toISOString().slice(0, 10); }
function previousDay(amount) { return dayAt(NOW - amount * DAY_MS); }
function logPath(directory, day = TODAY) { return join(directory, `${day}.jsonl`); }
function checkpointPath(directory, day = TODAY) { return join(directory, `${day}.checkpoint.json`); }

function record(id, changes = {}) {
  const endTime = changes.endTime ?? (changes.day ? Date.parse(`${changes.day}T04:00:00Z`) : NOW);
  return {
    schema: 1, id, startTime: endTime - 100, endTime, day: dayAt(endTime),
    provider: 'provider', model: 'model', sessionId: 'session', parentSessionId: null, rootSessionId: 'session',
    sessionTitle: '会话 / Session', source: 'chat', purpose: null, reasoningEffort: null,
    usage: { inputTokens: 2, outputTokens: 3, totalTokens: 5 }, usageStatus: 'reported', status: 'success',
    finishReason: 'stop', durationMs: 100, ttftMs: 10, firstTextMs: 20, outputTokensPerSecond: 30, error: null,
    ...changes,
  };
}

async function temporary(options, run) {
  const directory = await fs.mkdtemp(join(tmpdir(), 'dsh-token-ledger-'));
  const instances = [];
  const create = (overrides = {}) => {
    const ledger = new TokenLedger({ directory, now: () => NOW, ...options, ...overrides });
    instances.push(ledger);
    return ledger;
  };
  try { await run({ directory, create }); }
  finally {
    for (const ledger of instances.reverse()) await ledger.close();
    assert.equal(await fs.realpath(directory), directory);
    assert.ok(directory.startsWith(join(tmpdir(), 'dsh-token-ledger-')));
    await fs.rm(directory, { recursive: true, force: true });
  }
}

async function checkpoint(directory, day = TODAY) {
  return JSON.parse(await fs.readFile(checkpointPath(directory, day), 'utf8'));
}

async function exportText(ledger, filters = {}, format = 'jsonl', signal) {
  let text = '';
  for await (const chunk of ledger.exportRecords(filters, format, signal)) text += typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
  return text;
}

function csvRows(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') { cell += '"'; index++; }
      else quoted = !quoted;
    } else if (!quoted && char === ',') { row.push(cell); cell = ''; }
    else if (!quoted && char === '\r' && text[index + 1] === '\n') {
      row.push(cell); rows.push(row); row = []; cell = ''; index++;
    } else cell += char;
  }
  return rows;
}

test('stores only schema metadata and commits exact UTF-8 byte offsets with the summary', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    const input = record('请求-🧪-one', { prompt: 'never persist this', output: 'nor this', error: { code: 'provider-error', status: 500, message: 'Bearer abc-secret api_key=secret-value' } });
    assert.equal(ledger.enqueue(input), true);
    input.usage.totalTokens = 999;
    input.sessionTitle = 'changed after enqueue';
    await ledger.flush();
    const bytes = await fs.readFile(logPath(directory));
    const saved = JSON.parse(bytes.toString('utf8'));
    const state = await checkpoint(directory);
    assert.equal(state.schema, 1);
    assert.equal(state.day, TODAY);
    assert.equal(state.committedOffset, bytes.length);
    assert.ok(bytes.length > bytes.toString('utf8').length);
    assert.equal(state.summary.requests, 1);
    assert.equal(state.summary.totalTokens, 5);
    assert.equal(saved.usage.totalTokens, 5);
    assert.equal(saved.sessionTitle, '会话 / Session');
    assert.equal(saved.prompt, undefined);
    assert.equal(saved.output, undefined);
    assert.equal(bytes.includes(Buffer.from('never persist')), false);
    assert.equal(saved.error.message.includes('secret-value'), false);
    assert.equal(saved.error.message.includes('abc-secret'), false);
    assert.equal(ledger.health().storedBytes, bytes.length);
    assert.equal(ledger.health().pendingBytes, 0);
    assert.equal(ledger.health().lastWriteTime, NOW);
    assert.match(state.checksum, /^[a-f0-9]{64}$/);
  });
});

test('restart preserves generation, aggregates and UTF-8 pagination without duplicate replay', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    let ledger = create();
    await ledger.open();
    for (const id of ['english', '中文', 'emoji-😀']) assert.equal(ledger.enqueue(record(id)), true);
    const oldPage = await ledger.query({ limit: 2 });
    await ledger.close();
    const saved = await checkpoint(directory);
    ledger = create();
    await ledger.open();
    const first = await ledger.query({ limit: 2 });
    assert.equal(first.summary.requests, 3);
    assert.deepEqual(first.page.items.map(item => item.id), ['emoji-😀', '中文']);
    const second = await ledger.query({ limit: 2, cursor: first.page.nextCursor });
    assert.deepEqual(second.page.items.map(item => item.id), ['english']);
    assert.equal(second.page.hasMore, false);
    assert.equal((await checkpoint(directory)).generation, saved.generation);
    assert.equal(ledger.health().recoveryWarnings, 0);
    await assert.rejects(ledger.query({ limit: 2, cursor: oldPage.page.nextCursor }), error => error.status === 409);
  });
});

test('recovers a lagging checkpoint and removes a half-written UTF-8 tail, exactly once', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    let ledger = create();
    await ledger.open();
    ledger.enqueue(record('first'));
    await ledger.flush();
    const oldCheckpoint = await fs.readFile(checkpointPath(directory));
    ledger.enqueue(record('完整-tail-汉字'));
    await ledger.close();
    const complete = await fs.readFile(logPath(directory));
    await fs.writeFile(checkpointPath(directory), oldCheckpoint);
    await fs.appendFile(logPath(directory), Buffer.from('{"id":"半行-汉'));
    ledger = create();
    await ledger.open();
    assert.deepEqual(await fs.readFile(logPath(directory)), complete);
    const recovered = await checkpoint(directory);
    assert.equal(recovered.committedOffset, complete.length);
    assert.equal(recovered.summary.requests, 2);
    assert.equal(recovered.generation, JSON.parse(oldCheckpoint).generation);
    assert.equal((await ledger.query({})).summary.requests, 2);
    await ledger.close();
    ledger = create();
    await ledger.open();
    assert.equal((await ledger.query({})).summary.requests, 2);
  });
});

test('normal recovery reads the incomplete tail rather than rescanning a committed prefix', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const original = create();
    await original.open();
    original.enqueue(record('committed'));
    await original.close();
    const saved = await checkpoint(directory);
    // A same-size damaged prefix is deliberately outside normal tail recovery's scope.
    // If open scans the committed prefix, it will report a warning and lose this count.
    const handle = await fs.open(logPath(directory), 'r+');
    try { await handle.write(Buffer.from('!'), 0, 1, 0); } finally { await handle.close(); }
    await fs.appendFile(logPath(directory), `${JSON.stringify(record('new-tail'))}\n`);
    const reopened = create();
    await reopened.open();
    const after = await checkpoint(directory);
    assert.equal(after.summary.requests, 2);
    assert.equal(after.generation, saved.generation);
    assert.equal(reopened.health().recoveryWarnings, 0);
  });
});

test('a damaged checkpoint rebuilds that day only; other daily checkpoints stay untouched', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('old', { day: previousDay(1) }));
    ledger.enqueue(record('today'));
    await ledger.close();
    const olderPath = checkpointPath(directory, previousDay(1));
    const olderBytes = await fs.readFile(olderPath);
    const olderStat = await fs.stat(olderPath);
    const before = await checkpoint(directory);
    before.summary.requests = 999; // Valid JSON, invalid checksum.
    await fs.writeFile(checkpointPath(directory), JSON.stringify(before));
    const reopened = create();
    await reopened.open();
    assert.equal((await checkpoint(directory)).summary.requests, 1);
    assert.notEqual((await checkpoint(directory)).generation, before.generation);
    assert.deepEqual(await fs.readFile(olderPath), olderBytes);
    assert.equal((await fs.stat(olderPath)).mtimeMs, olderStat.mtimeMs);
    assert.equal((await reopened.query({})).summary.requests, 2);
  });
});

test('missing, malformed and ahead-of-log checkpoints rebuild the affected log', async t => {
  for (const mode of ['missing', 'malformed', 'oversized', 'ahead']) {
    await t.test(mode, async () => {
      await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
        const ledger = create();
        await ledger.open();
        ledger.enqueue(record('one'));
        await ledger.flush();
        const firstSize = (await fs.stat(logPath(directory))).size;
        ledger.enqueue(record('two'));
        await ledger.close();
        const path = checkpointPath(directory);
        assert.equal(await fs.realpath(path), path);
        if (mode === 'missing') await fs.unlink(path);
        if (mode === 'malformed') await fs.writeFile(path, '{broken');
        if (mode === 'oversized') await fs.writeFile(path, 'x'.repeat(65536));
        if (mode === 'ahead') await fs.truncate(logPath(directory), firstSize);
        const reopened = create();
        await reopened.open();
        assert.equal((await reopened.query({})).summary.requests, mode === 'ahead' ? 1 : 2);
        assert.equal((await checkpoint(directory)).committedOffset, (await fs.stat(logPath(directory))).size);
      });
    });
  }
});

test('oversized complete and partial log lines stay bounded and do not hide a later valid record', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const original = create();
    await original.open();
    original.enqueue(record('first'));
    await original.close();
    await fs.appendFile(logPath(directory), `${JSON.stringify({ ...record('oversized'), padding: 'x'.repeat(262144) })}\n`);
    await fs.appendFile(logPath(directory), `${JSON.stringify(record('last-中文'))}\n`);
    const completeSize = (await fs.stat(logPath(directory))).size;
    await fs.appendFile(logPath(directory), 'x'.repeat(131072));
    const reopened = create();
    await reopened.open();
    assert.equal((await fs.stat(logPath(directory))).size, completeSize);
    assert.equal((await checkpoint(directory)).summary.requests, 2);
    assert.equal(reopened.health().recoveryWarnings, 2);
    const page = await reopened.query({ limit: 2 });
    assert.deepEqual(page.page.items.map(item => item.id), ['last-中文', 'first']);
    assert.equal(page.summary.requests, 2);
    assert.equal((await exportText(reopened)).trim().split('\n').length, 2);
  });
});

test('the single-writer lock rejects activation, survives a failed contender and releases on close', async () => {
  await temporary({}, async ({ directory, create }) => {
    const first = create();
    await first.open();
    const contender = create();
    await assert.rejects(contender.open(), error => error.code === 'LEDGER_LOCKED');
    await contender.close();
    assert.equal(first.enqueue(record('still-owned')), true);
    await first.close();
    assert.equal((await fs.readdir(directory)).includes('.writer.lock'), false);
    const reopened = create();
    await reopened.open();
    assert.equal((await reopened.query({})).summary.requests, 1);
  });
});

test('reclaims a verifiably dead writer marker but refuses an ambiguous empty lock', async t => {
  for (const empty of [false, true]) {
    await t.test(empty ? 'ambiguous' : 'dead writer', async () => {
      await temporary({}, async ({ directory, create }) => {
        const lock = join(directory, '.writer.lock');
        await fs.mkdir(lock);
        if (!empty) await fs.writeFile(join(lock, `owner-2147483647-${randomUUID()}.json`), '{}');
        const ledger = create();
        if (empty) await assert.rejects(ledger.open(), error => error.code === 'LEDGER_LOCKED');
        else { await ledger.open(); assert.equal(ledger.enqueue(record('reclaimed')), true); }
      });
    });
  }
});

test('queue acceptance is synchronous, bounded, cloned and non-throwing on extraction errors', async () => {
  await temporary({ maxPendingBytes: 1600 }, async ({ create }) => {
    const ledger = create();
    assert.equal(ledger.enqueue(record('not-open')), false);
    await ledger.open();
    let accepted = 0;
    for (let index = 0; index < 10; index++) accepted += Number(ledger.enqueue(record(`queued-${index}`)));
    assert.ok(accepted > 0 && accepted < 10);
    assert.equal(ledger.health().pendingRecords, accepted);
    assert.ok(ledger.health().pendingBytes <= 1600);
    const hostile = Object.defineProperty({}, 'schema', { get() { throw new Error('must not escape'); } });
    assert.doesNotThrow(() => assert.equal(ledger.enqueue(hostile), false));
    await ledger.flush();
    assert.equal((await ledger.query({})).summary.requests, accepted);
    assert.equal(ledger.health().droppedRecords, 12 - accepted);
    assert.equal(ledger.health().pendingRecords, 0);
    assert.equal(ledger.health().writeErrors, 0);
  });
});

test('record and byte limits reject without writes or unbounded work', async () => {
  await temporary({ maxRecordBytes: 128 }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    assert.equal(ledger.enqueue(record('large')), false);
    await ledger.flush();
    assert.equal(ledger.health().droppedRecords, 1);
    assert.equal((await fs.readdir(directory)).some(name => name.endsWith('.jsonl')), false);
    assert.equal(ledger._timer, null);
  });
});

test('log I/O faults latch once, drain bounded memory and release the writer lock', async () => {
  await temporary({}, async ({ directory, create }) => {
    const path = logPath(directory);
    await fs.mkdir(path);
    const ledger = create();
    await ledger.open();
    assert.equal(ledger.enqueue(record('io-failure')), true);
    await ledger.flush();
    assert.equal(ledger.health().faulted, true);
    assert.equal(ledger.health().writeErrors, 1);
    assert.ok(ledger.health().lastError);
    assert.equal(ledger.health().pendingRecords, 0);
    assert.equal(ledger.health().pendingBytes, 0);
    assert.equal(ledger.enqueue(record('after-failure')), false);
    await ledger.flush();
    assert.equal(ledger.health().writeErrors, 1);
    await ledger.close();
    assert.equal(await fs.realpath(path), path);
    await fs.rmdir(path);
    const reopened = create();
    await reopened.open();
    assert.equal(reopened.enqueue(record('recovered-writer')), true);
  });
});

test('checkpoint I/O failure never commits an unsynchronized summary; a new writer recovers the tail', async () => {
  await temporary({}, async ({ directory, create }) => {
    const path = checkpointPath(directory);
    await fs.mkdir(path);
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('durable-log-only'));
    await ledger.flush();
    assert.equal(ledger.health().writeErrors, 1);
    assert.equal(ledger.health().faulted, true);
    assert.equal(ledger._days.get(TODAY).committedOffset, 0);
    assert.ok((await fs.stat(logPath(directory))).size > 0);
    assert.equal((await ledger.query({})).summary.requests, 0);
    await ledger.close();
    assert.equal(await fs.realpath(path), path);
    await fs.rmdir(path);
    const reopened = create();
    await reopened.open();
    assert.equal((await reopened.query({})).summary.requests, 1);
    assert.equal((await checkpoint(directory)).summary.requests, 1);
  });
});

test('a failed log sync cannot advance the checkpoint, and retry storms cannot change that verdict', async () => {
  await temporary({}, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('committed'));
    await ledger.flush();
    const oldCheckpoint = await fs.readFile(checkpointPath(directory));
    const handle = ledger._active.handle;
    const original = handle.sync;
    handle.sync = async () => { throw Object.assign(new Error('injected sync fault'), { code: 'EIO' }); };
    try {
      ledger.enqueue(record('not-yet-checkpointed'));
      await ledger.flush();
      await ledger.flush();
      assert.deepEqual(await fs.readFile(checkpointPath(directory)), oldCheckpoint);
      assert.equal(ledger.health().writeErrors, 1);
      assert.equal((await ledger.query({})).summary.requests, 1);
    } finally { handle.sync = original; }
    await ledger.close();
    const reopened = create();
    await reopened.open();
    assert.equal((await reopened.query({})).summary.requests, 2);
  });
});

test('onChange exceptions and rejected promises are isolated from writes and model flow', async () => {
  let callbacks = 0;
  await temporary({ onChange() { callbacks++; if (callbacks % 2) throw new Error('observer'); return Promise.reject(new Error('observer')); } }, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    assert.equal(ledger.enqueue(record('one')), true);
    await ledger.flush();
    await nextTurn();
    assert.equal((await ledger.query({})).summary.requests, 1);
    assert.equal(ledger.health().writeErrors, 0);
    assert.ok(callbacks >= 2);
  });
});

test('sync timers exist only for dirty data and dispose after durability and close', { timeout: 2000 }, async () => {
  let durable;
  const committed = new Promise(resolve => { durable = resolve; });
  await temporary({ syncIntervalMs: 10, onChange(health) { if (health.lastWriteTime !== null) durable(); } }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    assert.equal(ledger._timer, null);
    ledger.enqueue(record('timer-sync'));
    await ledger._tail;
    assert.ok(ledger._timer);
    // A referenced test timeout keeps this test alive; the production timer is unref'ed.
    await committed;
    await ledger._tail;
    assert.equal(ledger._timer, null);
    assert.equal((await checkpoint(directory)).summary.requests, 1);
    const closing = ledger.close();
    assert.equal(ledger.enqueue(record('closed')), false);
    assert.equal(ledger.close(), closing);
    await closing;
    assert.equal(ledger._timer, null);
  });
});

test('default 90-day retention is inclusive; zero retains old daily logs permanently', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const seed = create();
    await seed.open();
    for (const [id, day] of [['expired', previousDay(90)], ['boundary', previousDay(89)], ['today', TODAY]]) seed.enqueue(record(id, { day }));
    await seed.close();
    const forever = create();
    await forever.open();
    assert.equal((await forever.query({})).summary.requests, 3);
    await forever.close();
    const defaultRetention = create({ retentionDays: undefined });
    await defaultRetention.open();
    assert.equal(defaultRetention.health().retentionDays, 90);
    assert.equal((await defaultRetention.query({})).summary.requests, 2);
    assert.equal((await fs.readdir(directory)).includes(`${previousDay(90)}.jsonl`), false);
    assert.equal((await fs.readdir(directory)).includes(`${previousDay(90)}.checkpoint.json`), false);
  });
});

test('a new Beijing day prunes expired data on owned work, without an idle pruning timer', async () => {
  let clock = NOW;
  await temporary({ retentionDays: 2, now: () => clock }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('yesterday', { day: previousDay(1) }));
    ledger.enqueue(record('today'));
    const first = await ledger.query({ limit: 1 });
    assert.equal(first.summary.requests, 2);
    clock += DAY_MS;
    assert.equal(ledger._timer, null);
    assert.equal((await fs.readdir(directory)).includes(`${previousDay(1)}.jsonl`), true);
    ledger.enqueue(record('tomorrow', { endTime: clock }));
    await ledger.flush();
    assert.equal((await ledger.query({})).summary.requests, 2);
    assert.equal((await fs.readdir(directory)).includes(`${previousDay(1)}.jsonl`), false);
    await assert.rejects(ledger.query({ limit: 1, cursor: first.page.nextCursor }), error => error.status === 409);
  });
});

test('prune is strictly beforeDay, clears only owned files, invalidates cursors and keeps the writer', async () => {
  await temporary({ retentionDays: 0 }, async ({ directory, create }) => {
    const ledger = create();
    await ledger.open();
    await fs.writeFile(join(directory, 'unrelated.jsonl'), 'do not delete');
    for (const amount of [2, 1, 0]) ledger.enqueue(record(`day-${amount}`, { day: previousDay(amount) }));
    const first = await ledger.query({ limit: 1 });
    assert.deepEqual(await ledger.prune({ beforeDay: previousDay(1) }), { removedDays: 1, removedRecords: 1 });
    assert.equal((await ledger.query({})).summary.requests, 2);
    await assert.rejects(ledger.query({ limit: 1, cursor: first.page.nextCursor }), error => error.status === 409);
    assert.deepEqual(await ledger.prune({ all: true }), { removedDays: 2, removedRecords: 2 });
    assert.equal(ledger.health().storedBytes, 0);
    assert.equal((await ledger.query({})).summary.requests, 0);
    assert.equal(await fs.readFile(join(directory, 'unrelated.jsonl'), 'utf8'), 'do not delete');
    assert.equal((await fs.readdir(directory)).includes('.writer.lock'), true);
    assert.equal(ledger.enqueue(record('fresh-generation')), true);
    assert.equal((await ledger.query({})).summary.requests, 1);
  });
});

test('prune serializes records accepted before it, not records accepted after it', async () => {
  await temporary({ retentionDays: 0 }, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('before-1'));
    ledger.enqueue(record('before-2'));
    const pruning = ledger.prune({ all: true });
    assert.equal(ledger.enqueue(record('after')), true);
    assert.deepEqual(await pruning, { removedDays: 1, removedRecords: 2 });
    await ledger.flush();
    const result = await ledger.query({});
    assert.equal(result.summary.requests, 1);
    assert.equal(result.page.items[0].id, 'after');
  });
});

test('filters are inclusive literal metadata filters and return bounded newest-first pages', async () => {
  await temporary({ retentionDays: 0 }, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    const records = [
      record('older', { day: previousDay(1), provider: 'other' }),
      record('match.1', { sessionTitle: '中文 searchable', sessionId: 'child', rootSessionId: 'root' }),
      record('match-2', { status: 'error', source: 'compaction', sessionId: 'child', rootSessionId: 'root' }),
      record('last', { model: 'different', source: 'title' }),
    ];
    for (const value of records) ledger.enqueue(value);
    const result = await ledger.query({ from: TODAY, to: TODAY, provider: 'provider', model: 'model', source: 'chat', status: 'success', sessionId: 'child', rootSessionId: 'root', search: '.', limit: 1 });
    assert.equal(result.summary.requests, 1);
    assert.equal(result.page.items[0].id, 'match.1');
    assert.equal(result.page.hasMore, false);
    assert.equal((await ledger.query({ search: '中文' })).summary.requests, 1);
    assert.equal((await ledger.query({ search: '.*' })).summary.requests, 0);
    assert.deepEqual((await ledger.query({ limit: 2 })).page.items.map(item => item.id), ['last', 'match-2']);
  });
});

test('cursor pages remain a fixed snapshot during live appends and bind filters, limits and generation', async () => {
  await temporary({ retentionDays: 0 }, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    for (const id of ['a', 'b', 'c', 'd']) ledger.enqueue(record(id));
    const first = await ledger.query({ limit: 2 });
    assert.deepEqual(first.page.items.map(item => item.id), ['d', 'c']);
    ledger.enqueue(record('new-live'));
    await ledger.flush();
    const second = await ledger.query({ limit: 2, cursor: first.page.nextCursor });
    assert.deepEqual(second.page.items.map(item => item.id), ['b', 'a']);
    assert.equal(second.summary.requests, 4);
    assert.equal(second.page.hasMore, false);
    assert.equal((await ledger.query({ limit: 2 })).summary.requests, 5);
    await assert.rejects(ledger.query({ limit: 1, cursor: first.page.nextCursor }), error => error.status === 409);
    await assert.rejects(ledger.query({ limit: 2, model: 'other', cursor: first.page.nextCursor }), error => error.status === 409);
    await ledger.prune({ all: true });
    ledger.enqueue(record('same-day-new-generation'));
    await ledger.flush();
    await assert.rejects(ledger.query({ limit: 2, cursor: first.page.nextCursor }), error => error.status === 409);
  });
});

test('filtered UTF-8 pages cross 64 KiB read blocks without omissions, duplicates or byte drift', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    const expected = [];
    for (let index = 0; index < 360; index++) {
      const id = `请求-${index}-😀`;
      const model = `model-${index % 5}`;
      assert.equal(ledger.enqueue(record(id, { day: index < 180 ? previousDay(1) : TODAY, model, sessionTitle: '中文长标题😀'.repeat(32) })), true);
      if (model === 'model-2') expected.unshift(id);
      if ((index + 1) % 100 === 0) await ledger.flush();
    }
    const found = [];
    let cursor;
    do {
      const result = await ledger.query({ model: 'model-2', limit: 7, ...(cursor ? { cursor } : {}) });
      assert.equal(result.summary.requests, expected.length);
      found.push(...result.page.items.map(item => item.id));
      cursor = result.page.nextCursor;
    } while (cursor);
    assert.deepEqual(found, expected);
    const exported = (await exportText(ledger, { model: 'model-2' })).trim().split('\n').map(line => JSON.parse(line).id);
    assert.deepEqual(exported, expected);
  });
});

test('missing and failed-zero usage remain unknown; confirmed zero and missing total are preserved', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    const inputs = [
      record('missing-total', { usage: { inputTokens: 2, outputTokens: 3, cacheReadTokens: 3, cacheWriteTokens: 2, reasoningTokens: 2 } }),
      record('confirmed-zero', { usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 } }),
      record('failed-zero', { status: 'error', usage: { inputTokens: 0, outputTokens: 0, totalTokens: 0 } }),
      record('missing-usage', { usage: null }),
      record('aborted-reported', { status: 'aborted', usage: { inputTokens: 4, outputTokens: 1, totalTokens: 5, cacheReadTokens: 1 } }),
      record('unverified', { usageStatus: 'unverified', usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120 } }),
    ];
    for (const value of inputs) ledger.enqueue(value);
    const { summary, page } = await ledger.query({});
    assert.equal(summary.requests, 6);
    assert.equal(summary.reportedRequests, 3);
    assert.equal(summary.unknownUsageRequests, 3);
    assert.equal(summary.unverifiedUsageRequests, 2);
    assert.equal(summary.missingTotalRequests, 1);
    assert.equal(summary.inputTokens, 6);
    assert.equal(summary.outputTokens, 4);
    assert.equal(summary.totalTokens, 5);
    assert.equal(summary.reasoningTokens, 2);
    assert.equal(summary.cacheHitRate, 4 / 12);
    assert.equal(summary.errorRequests, 1);
    assert.equal(summary.abortedRequests, 1);
    assert.equal(page.items.find(item => item.id === 'failed-zero').usageStatus, 'unverified');
    assert.equal(page.items.find(item => item.id === 'missing-usage').usageStatus, 'missing');
    assert.equal(page.items.find(item => item.id === 'confirmed-zero').usage.totalTokens, 0);
  });
});

test('root session grouping is bounded and never invents a root title from a child title', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('child-one', { sessionId: 'child-a', rootSessionId: 'root', sessionTitle: 'child title' }));
    ledger.enqueue(record('child-two', { sessionId: 'child-b', rootSessionId: 'root', sessionTitle: 'other child' }));
    let grouped = await ledger.query({ groupByRoot: true });
    assert.equal(grouped.sessions.length, 1);
    assert.equal(grouped.sessions[0].sessionId, 'root');
    assert.equal(grouped.sessions[0].sessionTitle, null);
    ledger.enqueue(record('root', { sessionId: 'root', rootSessionId: 'root', sessionTitle: 'Root title' }));
    grouped = await ledger.query({ groupByRoot: true });
    assert.equal(grouped.sessions[0].requests, 3);
    assert.equal(grouped.sessions[0].sessionTitle, 'Root title');
    assert.equal((await ledger.query({ groupByRoot: false })).sessions.length, 3);
  });
});

test('model/session maps stop at 200 rows while the overall summary remains complete', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    for (let index = 0; index < 237; index++) ledger.enqueue(record(`group-${index}`, { model: `model-${index}`, sessionId: `session-${index}`, rootSessionId: `root-${index}` }));
    const result = await ledger.query({ groupByRoot: true });
    assert.equal(result.summary.requests, 237);
    assert.equal(result.summary.totalTokens, 237 * 5);
    assert.equal(result.models.length, 200);
    assert.equal(result.sessions.length, 200);
    assert.equal(result.groupsTruncated, true);
    const refined = await ledger.query({ model: 'model-236', groupByRoot: true });
    assert.equal(refined.summary.requests, 1);
    assert.equal(refined.groupsTruncated, false);
  });
});

test('does not silently deduplicate IDs or cache mutable caller results', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('repeat'));
    ledger.enqueue(record('repeat'));
    const first = await ledger.query({});
    assert.equal(first.summary.requests, 2);
    first.summary.requests = 999;
    first.models[0].totalTokens = 999;
    first.page.items[0].usage.totalTokens = 999;
    const second = await ledger.query({});
    assert.equal(second.summary.requests, 2);
    assert.equal(second.models[0].totalTokens, 10);
    assert.equal(second.page.items[0].usage.totalTokens, 5);
  });
});

test('completed snapshot caches are bounded and eviction expires old cursors explicitly', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('one'));
    ledger.enqueue(record('two'));
    const old = await ledger.query({ limit: 1 });
    for (let index = 0; index < 12; index++) {
      ledger.enqueue(record(`append-${index}`));
      await ledger.query({ limit: 1 });
      assert.ok(ledger._snapshots.size <= 8);
      assert.ok(ledger._cacheBytes <= 4 * 1048576);
    }
    await assert.rejects(ledger.query({ limit: 1, cursor: old.page.nextCursor }), error => error.status === 409);
  });
});

test('invalid filters and cursor syntax report 400 and never accept caller-controlled paths', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    for (const filters of [
      { from: '../private' }, { from: '2026-02-30' }, { from: TODAY, to: previousDay(1) },
      { source: 'unknown' }, { status: 'failed' }, { limit: 0 }, { limit: 101 },
      { search: 'x'.repeat(129) }, { groupByRoot: 'true' }, { cursor: '../outside.jsonl' }, { path: '/etc/passwd' },
    ]) await assert.rejects(ledger.query(filters), error => error.status === 400);
    await assert.rejects(ledger.prune({ beforeDay: '../private' }), error => error.status === 400);
    await assert.rejects(ledger.prune({ all: true, beforeDay: TODAY }), error => error.status === 400);
    await assert.rejects(exportText(ledger, {}, 'html'), error => error.status === 400);
  });
});

test('JSONL/CSV exports apply filters, ignore pagination limits and escape formula text prefixes', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('excluded', { model: 'other' }));
    ledger.enqueue(record('=SUM(1,2)', { sessionTitle: '  +cmd', model: '@model', error: { code: '-code', status: 400, message: '\t=malicious,"quoted"\nnext line' } }));
    ledger.enqueue(record('normal', { model: '@model' }));
    const jsonl = await exportText(ledger, { model: '@model', limit: 1 });
    assert.deepEqual(jsonl.trim().split('\n').map(line => JSON.parse(line).id), ['normal', '=SUM(1,2)']);
    const rows = csvRows(await exportText(ledger, { model: '@model' }, 'csv'));
    assert.equal(rows.length, 3);
    const indexes = Object.fromEntries(rows[0].map((key, index) => [key, index]));
    const formula = rows[2];
    assert.equal(formula[indexes.id], "'=SUM(1,2)");
    assert.equal(formula[indexes.model], "'@model");
    assert.equal(formula[indexes.sessionTitle], "'  +cmd");
    assert.equal(formula[indexes.errorCode], "'-code");
    assert.equal(formula[indexes.errorStatus], '400');
    assert.equal(formula[indexes.errorMessage], "'\t=malicious,\"quoted\"\nnext line");
    assert.equal(formula[indexes.totalTokens], '5');
  });
});

test('export abort closes a paused reader immediately and never counts as a write error', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    for (const id of ['one', 'two', 'three']) ledger.enqueue(record(id));
    const controller = new AbortController();
    const iterator = ledger.exportRecords({}, 'jsonl', controller.signal)[Symbol.asyncIterator]();
    assert.equal((await iterator.next()).done, false);
    const lease = [...ledger._readers][0];
    const handle = [...lease.handles][0];
    assert.ok(handle.fd >= 0);
    const release = lease.release;
    let released;
    lease.release = () => { released = release(); return released; };
    controller.abort();
    assert.ok(released, 'abort automatically releases a paused export without another pull');
    await released;
    assert.equal(handle.fd, -1);
    assert.equal(ledger._readers.size, 0);
    await assert.rejects(iterator.next(), error => error.name === 'AbortError');
    assert.equal(ledger.health().writeErrors, 0);
  });
});

test('export return and close release read handles, including paused exports', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('one'));
    const first = ledger.exportRecords({}, 'jsonl')[Symbol.asyncIterator]();
    await first.next();
    await first.return();
    assert.equal(ledger._readers.size, 0);
    const second = ledger.exportRecords({}, 'jsonl')[Symbol.asyncIterator]();
    await second.next();
    const handle = [...[...ledger._readers][0].handles][0];
    await ledger.close();
    assert.equal(handle.fd, -1);
    assert.equal(ledger._readers.size, 0);
    await second.return();
    const reopened = create();
    await reopened.open();
    assert.equal((await reopened.query({})).summary.requests, 1);
  });
});

test('reader leases are bounded even when consumers pause exports indefinitely', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('one'));
    const iterators = [];
    try {
      for (let index = 0; index < 8; index++) {
        const iterator = ledger.exportRecords({}, 'jsonl')[Symbol.asyncIterator]();
        iterators.push(iterator);
        assert.equal((await iterator.next()).done, false);
      }
      assert.equal(ledger._readers.size, 8);
      await assert.rejects(ledger.query({}), error => error.status === 429);
      await assert.rejects(exportText(ledger), error => error.status === 429);
    } finally { for (const iterator of iterators) await iterator.return(); }
    assert.equal(ledger._readers.size, 0);
    assert.equal((await ledger.query({})).summary.requests, 1);
  });
});

test('prune cancels a paused export, closes its file and invalidates its snapshot without blocking new writes', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    ledger.enqueue(record('one'));
    ledger.enqueue(record('two'));
    const iterator = ledger.exportRecords({}, 'jsonl')[Symbol.asyncIterator]();
    await iterator.next();
    const handle = [...[...ledger._readers][0].handles][0];
    await ledger.prune({ all: true });
    assert.equal(handle.fd, -1);
    await assert.rejects(iterator.next(), error => error.status === 409);
    assert.equal(ledger.health().writeErrors, 0);
    assert.equal(ledger.enqueue(record('new')), true);
    assert.equal((await ledger.query({})).summary.requests, 1);
  });
});

test('query cancellation closes its read handle and never caches unfinished work', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    await ledger.open();
    for (let index = 0; index < 150; index++) ledger.enqueue(record(`read-${index}`));
    await ledger.flush();
    const controller = new AbortController();
    const original = ledger._readDay;
    let handle;
    ledger._readDay = async function(day, lease, read) {
      return original.call(this, day, lease, async value => {
        handle = value;
        queueMicrotask(() => controller.abort());
        return read(value);
      });
    };
    try { await assert.rejects(ledger.query({}, controller.signal), error => error.name === 'AbortError'); }
    finally { ledger._readDay = original; }
    assert.equal(handle.fd, -1);
    assert.equal(ledger._snapshots.size, 0);
    assert.equal(ledger._readers.size, 0);
    assert.equal(ledger.health().writeErrors, 0);
    assert.equal((await ledger.query({})).summary.requests, 150);
    const aborted = new AbortController();
    aborted.abort();
    await assert.rejects(ledger.query({}, aborted.signal), error => error.name === 'AbortError');
    await assert.rejects(exportText(ledger, {}, 'jsonl', aborted.signal), error => error.name === 'AbortError');
  });
});

test('symlink day names and caller paths cannot read or erase unrelated files', async () => {
  await temporary({}, async ({ directory, create }) => {
    const unrelated = join(directory, 'private-data.txt');
    await fs.writeFile(unrelated, 'private data');
    await fs.symlink(unrelated, logPath(directory));
    const ledger = create();
    await ledger.open();
    assert.equal((await ledger.query({})).summary.requests, 0);
    assert.equal(ledger.enqueue(record('blocked')), true);
    await ledger.flush();
    assert.equal(ledger.health().faulted, true);
    assert.equal(await fs.readFile(unrelated, 'utf8'), 'private data');
    await ledger.prune({ all: true });
    assert.equal(await fs.readFile(unrelated, 'utf8'), 'private data');
  });
});

test('close waits for in-flight open and session summary keeps the latest title', async () => {
  await temporary({}, async ({ create }) => {
    const ledger = create();
    const opening = ledger.open();
    await ledger.close();
    await opening.catch(() => {});
    assert.equal(ledger._state, 'closed');
    assert.equal(ledger.enqueue(record('after-close')), false);
    assert.equal(ledger._active, null);
    const second = create();
    await second.open();
    const baseTime = Date.UTC(2026, 11, 18, 17, 0);
    second.enqueue(record('t1', { sessionId: 's1', rootSessionId: 's1', sessionTitle: 'Initial fallback', endTime: baseTime }));
    second.enqueue(record('t2', { sessionId: 's1', rootSessionId: 's1', sessionTitle: 'Renamed title', endTime: baseTime + 5000 }));
    const result = await second.query({});
    assert.equal(result.sessions[0].sessionTitle, 'Renamed title');
  });
});

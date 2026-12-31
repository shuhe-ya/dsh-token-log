import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { apply, inject } from '../index.js';
import { profileDirectory } from '../src/config.js';

test('Host registers only one observation hook and exact routes, persists real-shaped metadata and unloads', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-token-integration-'));
  const disposers = [];
  const routes = new Map();
  const listeners = [];
  const session = { id: 'session-1', header: {} };
  const ctx = {
    get(key) { return key === 'sessions' ? { get: id => id === session.id ? session : undefined } : key === 'profileContext' ? { name: 'test-profile' } : undefined; },
    effect(callback) { const dispose = callback(); if (dispose) disposers.push(dispose); return dispose; },
    on(event, callback, options) { listeners.push({ event, callback, options }); const dispose = () => { listeners.length = 0; }; disposers.push(dispose); return dispose; },
    connection: { fetch: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path); } } },
  };
  try {
    await apply(ctx, { directory, retentionDays: 0 });
    assert.deepEqual(inject, ['connection', 'llm']);
    assert.equal(listeners.length, 1);
    assert.equal(listeners[0].event, 'llm/stream');
    assert.equal(listeners[0].options.global, true);
    assert.equal(routes.size, 4);
    const chunks = [{ type: 'text-delta', index: 0, text: 'not stored response text' }, { type: 'usage', usage: { inputTokens: 5, outputTokens: 2, totalTokens: 7 } }, { type: 'finish', reason: { kind: 'stop' } }];
    const observed = [];
    for await (const chunk of listeners[0].callback({ provider: 'test', model: 'test-model', sessionId: 'session-1' }, async function* () { yield* chunks; })) observed.push(chunk);
    assert.deepEqual(observed, chunks);
    for (const dispose of disposers.splice(0).reverse()) await dispose();
    const own = profileDirectory(directory, 'test-profile');
    const days = (await readdir(own)).filter(name => /^\d{4}-\d{2}-\d{2}\.jsonl$/.test(name));
    assert.equal(days.length, 1);
    const line = await readFile(join(own, days[0]), 'utf8');
    assert.equal(line.includes('not stored response text'), false);
    const record = JSON.parse(line.trim());
    assert.equal(record.usage.totalTokens, 7);
    assert.equal(record.sessionId, 'session-1');
    assert.equal(record.source, 'chat');
    assert.equal(routes.size, 0);
    assert.equal(listeners.length, 0);
  } finally {
    for (const dispose of disposers.splice(0).reverse()) await dispose();
    assert.equal(await realpath(directory), directory);
    assert.ok(directory.startsWith(join(tmpdir(), 'dsh-token-integration-')));
    await rm(directory, { recursive: true, force: true });
  }
});

test('Host closes ledger and releases lock if effect registration fails after open', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-token-inactive-'));
  const failingCtx = {
    get(key) { return key === 'profileContext' ? { name: 'reload-profile' } : undefined; },
    effect() { throw new Error('INACTIVE_EFFECT'); },
    on() { return () => {}; },
    connection: { fetch: { register() { return () => {}; } } },
  };
  try {
    await assert.rejects(apply(failingCtx, { directory, retentionDays: 0 }), /INACTIVE_EFFECT/);
    // A subsequent activation on the same profile must acquire the lock cleanly.
    const disposers = [];
    const okCtx = {
      get(key) { return key === 'profileContext' ? { name: 'reload-profile' } : undefined; },
      effect(cb) { const d = cb(); if (d) disposers.push(d); return d; },
      on() { return () => {}; },
      connection: { fetch: { register() { return () => {}; } } },
    };
    await apply(okCtx, { directory, retentionDays: 0 });
    for (const dispose of disposers.reverse()) await dispose();
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

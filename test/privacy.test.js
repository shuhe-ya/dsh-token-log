import test from 'node:test';
import assert from 'node:assert/strict';
import { redact } from '../src/privacy.js';
import { observeStream } from '../src/collector.js';

test('redacts authentication values and quoted secrets containing spaces', () => {
  for (const [value, forbidden] of [
    ['Authorization: Basic dXNlcjpzZWNyZXQ=', 'dXNlcjpzZWNyZXQ='],
    ['password="correct horse battery staple"', 'horse battery staple'],
    ["password='correct horse battery staple'", 'horse battery staple'],
    ['password=correct horse battery staple', 'horse battery staple'],
    ['"refresh_token":"private refresh value"', 'refresh value'],
    ['Cookie: owner=private-cookie; sid=private-session', 'private-session'],
  ]) assert.equal(redact(value).includes(forbidden), false, value);
});

test('redacts embedded URL credentials and avoids ReDoS on unclosed escaped quotes', () => {
  // These are synthetic fixtures, not credentials or endpoints from a deployment.
  const urlErr = redact('connect ECONNREFUSED https://alice:s3cr3t@proxy.example:8080/v1');
  assert.equal(urlErr.includes('s3cr3t'), false);
  assert.equal(urlErr.includes('https://alice:[redacted]@proxy.example:8080/v1'), true);
  const queryEmail = redact('GET https://api.example.com:8443?user=alice@example.com');
  assert.equal(queryEmail, 'GET https://api.example.com:8443?user=alice@example.com');
  const keepDiag = redact('api_key="secret" status=429 retry=10');
  assert.equal(keepDiag, 'api_key=[redacted] status=429 retry=10');
  const start = Date.now();
  const hostile = `token="${'\\'.repeat(80)}`;
  const out = redact(hostile);
  assert.ok(Date.now() - start < 500, 'redact must stay linear-time on backslash runs');
  assert.equal(out.includes('\\\\\\\\'), false);
});
test('structured failure detection searches at most 4096 characters', async () => {
  const input = 'x'.repeat(1024 * 1024) + '{"prompt":"never persist"}';
  const original = String.prototype.search;
  const searched = [];
  const records = [];
  try {
    String.prototype.search = function (pattern) { searched.push(this.length); return original.call(this, pattern); };
    for await (const _chunk of observeStream({}, async function* () { yield { type: 'finish', reason: { kind: 'error', failure: { message: input } } }; }, { record: record => records.push(record) })) { /* drain */ }
  } finally { String.prototype.search = original; }
  assert.ok(searched.length > 0);
  assert.ok(searched.every(length => length <= 4096));
  assert.ok(records[0].error.message.length <= 256);
  assert.equal(records[0].error.message.includes('never persist'), false);
});

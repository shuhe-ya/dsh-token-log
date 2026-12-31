import test from 'node:test';
import assert from 'node:assert/strict';
import { Config, dayOf, normalizeConfig, profileDirectory, shiftDay } from '../src/config.js';

test('config validates limits and respects DSH_HOME', () => {
  const config = normalizeConfig({}, { DSH_HOME: '/tmp/custom-home' });
  assert.equal(config.directory, '/tmp/custom-home/storages/local-token-log');
  assert.equal(config.retentionDays, 90);
  assert.equal(normalizeConfig({ retentionDays: 0 }).retentionDays, 0);
  assert.throws(() => normalizeConfig({ maxPendingBytes: Infinity }));
  assert.throws(() => normalizeConfig({ directory: '../bad' }));
  assert.ok(Config['~standard'].validate({ retentionDays: -1 }).issues);
  assert.ok(Config['~standard'].validate({}).value);
});

test('profile paths never escape their base', () => {
  assert.equal(profileDirectory('/tmp/base', 'web'), '/tmp/base/web');
  assert.equal(profileDirectory('/tmp/base', ''), '/tmp/base/' + (process.env.DSH_PROFILE || 'default'));
  assert.ok(profileDirectory('/tmp/base', '../other').startsWith('/tmp/base/profile-'));
});

test('Shanghai midnight and date arithmetic are explicit', () => {
  assert.equal(dayOf(Date.UTC(2026, 11, 18, 15, 59)), '2026-12-18');
  assert.equal(dayOf(Date.UTC(2026, 11, 18, 16, 0)), '2026-12-19');
  assert.equal(shiftDay('2026-12-19', -6), '2026-12-13');
});

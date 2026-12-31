import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';

export const TIME_ZONE = 'Asia/Shanghai';
export const API_PREFIX = '/api/local-token-log';

function integer(raw, key, fallback, min, max) {
  const value = raw[key] ?? fallback;
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new TypeError(`${key} must be an integer between ${min} and ${max}`);
  }
  return value;
}

export function normalizeConfig(raw = {}, env = process.env) {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) throw new TypeError('Configuration must be an object');
  const home = env.DSH_HOME?.trim() || join(homedir(), '.dsh');
  const directory = raw.directory ?? join(resolve(home), 'storages', 'local-token-log');
  if (typeof directory !== 'string' || !isAbsolute(directory)) throw new TypeError('directory must be an absolute path');
  return {
    directory: resolve(directory),
    retentionDays: integer(raw, 'retentionDays', 90, 0, 36500),
    maxPendingBytes: integer(raw, 'maxPendingBytes', 1048576, 65536, 16777216),
    syncIntervalMs: integer(raw, 'syncIntervalMs', 1000, 100, 60000),
  };
}

// Cordis accepts Standard Schema. No schema library or runtime dependency needed.
export const Config = {
  '~standard': {
    version: 1,
    vendor: 'local-token-log',
    validate(raw) {
      try { return { value: normalizeConfig(raw) }; }
      catch (error) { return { issues: [{ message: error.message }] }; }
    },
  },
};

export function profileDirectory(base, profile) {
  const resolved = profile === undefined || profile === '' ? (process.env.DSH_PROFILE || 'default') : profile;
  if (typeof resolved !== 'string' || resolved.length > 128) throw new TypeError('Invalid profile name');
  const name = /^[a-zA-Z0-9_-]+$/.test(resolved) ? resolved : `profile-${Buffer.from(resolved).toString('base64url')}`;
  return join(base, name || 'default');
}

export function dayOf(time) {
  return new Date(time + 8 * 3600000).toISOString().slice(0, 10);
}

export function shiftDay(day, amount) {
  return new Date(Date.parse(`${day}T00:00:00Z`) + amount * 86400000).toISOString().slice(0, 10);
}

import { readdir, readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
async function files(dir) {
  const result = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.impeccable'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) result.push(...await files(path));
    else result.push(path);
  }
  return result;
}
const all = await files(root);
for (const path of all.filter(path => /\.(?:js|mjs)$/.test(path))) {
  const check = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
  assert.equal(check.status, 0, check.stderr);
}
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
assert.equal(manifest.name, '@local/dsh-token-log');
assert.equal(manifest.engines.dsh, '^0.3.0-rc.4');
assert.equal(manifest.type, 'module');
assert.equal(manifest.dependencies, undefined);
for (const path of ['index.js', 'client.js', 'src/ledger.js', 'icon.svg', 'cordis.patch.yml', 'README.md', 'LICENSE']) assert.ok((await stat(join(root, path))).isFile());
for (const exported of Object.values(manifest.exports).filter(value => !value.includes('*'))) assert.ok((await stat(join(root, exported))).isFile());
const en = JSON.parse(await readFile(join(root, 'locale/en.json'), 'utf8'));
const zh = JSON.parse(await readFile(join(root, 'locale/zh.json'), 'utf8'));
const keys = value => Object.keys(value).sort();
assert.deepEqual(keys(en), keys(zh));
assert.ok(en.meta.title && en.meta.description && zh.meta.title && zh.meta.description);
const client = await readFile(join(root, 'client.js'), 'utf8');
const literal = client.match(/const TEXT = ([\s\S]*?);\s*const DICTIONARIES/);
assert.ok(literal, 'Missing runtime locale dictionaries');
const rows = runInNewContext(`(${literal[1]})`, {}, { timeout: 1000 });
for (const [resource, index] of [[en, 1], [zh, 2]]) {
  const values = { ...resource };
  delete values.meta;
  assert.deepEqual(values, Object.fromEntries(rows.map(row => [row[0], row[index]])));
  assert.equal(resource.meta.title, resource.title);
  assert.equal(resource.meta.description, resource.metaDescription);
}
assert.ok(client.includes("@local/dsh-token-log"));
assert.equal(/require\(['"]@deepseek-ai\/dsh-client/.test(client), false);
assert.equal(/document\.body|createRoot\(/.test(client), false);
const icon = await readFile(join(root, 'icon.svg'), 'utf8');
assert.ok(icon.startsWith('<svg '));
assert.equal(/<(script|style|image|foreignObject|text)\b|\bon\w+=/.test(icon), false);
assert.ok(Buffer.byteLength(icon) <= 262144);
console.log(`Syntax and distribution checks passed (${all.filter(path => /\.(?:js|mjs)$/.test(path)).length} JavaScript files).`);

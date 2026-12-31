import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
const css = source.match(/const CSS = `([\s\S]*?)`;/)?.[1];
function helper(name) {
  const match = source.match(new RegExp(`function ${name}\\([^)]*\\) \\{[\\s\\S]*?\\n    \\}`));
  assert.ok(match, `Missing client helper ${name}`);
  return runInNewContext(`(${match[0]})`, {}, { timeout: 1000 });
}

// Actual source's pure functions, not a simulated DOM or screenshot.
test('headline and group totals distinguish missing, partial and confirmed zero', () => {
  const total = helper('reportedTotal');
  assert.equal(total(null), null);
  assert.equal(total({ requests: 1, reportedRequests: 1, missingTotalRequests: 1, totalTokens: 0 }), null);
  assert.equal(total({ requests: 1, reportedRequests: 0, missingTotalRequests: 0, totalTokens: 0 }), null);
  assert.equal(total({ requests: 2, reportedRequests: 2, missingTotalRequests: 1, totalTokens: 100 }), 100);
  assert.equal(total({ requests: 1, reportedRequests: 1, missingTotalRequests: 0, totalTokens: 0 }), 0);
  assert.equal(total({ requests: 0, reportedRequests: 0, missingTotalRequests: 0, totalTokens: 0 }), 0);
  assert.ok(source.includes("t('groupTotalMissing'"));
});

test('permanently closed SSE is unavailable, not a promise to reconnect', () => {
  const state = helper('liveErrorState');
  assert.equal(state(2), 'unavailable');
  assert.equal(state(0), 'retrying');
  assert.ok(source.includes('setLive(liveErrorState(events.readyState))'));
});

test('session filter opens on apply, remains user-collapsible, and leaves active conditions visible', () => {
  const active = helper('hasAdvancedFilters');
  assert.equal(active({}), false);
  assert.equal(active({ sessionId: 'session' }), true);
  assert.equal(active({ source: 'subagent' }), false);
  assert.equal(active({ status: 'error' }), false);
  assert.ok(source.includes("onClick: () => setAdvancedOpen(open => !open)"));
  assert.ok(source.includes("setAdvancedOpen(previous => hasAdvancedFilters(next) ? true : previous)"));
  assert.ok(source.includes("filters.sessionId ? { key: 'session'"));
  assert.ok(source.includes("filters.source ? { key: 'source'"));
  assert.ok(source.includes("filters.status ? { key: 'status'"));
  assert.ok(source.includes("t('statisticsDetails')"));
});

test('stylesheet uses one unified theme-aware CSS block with valid grid and container rules', () => {
  assert.ok(css);
  assert.equal((source.match(/const CSS = `/g) || []).length, 1);
  assert.equal(/minmax\(\s*[\d.]+fr\s*,/.test(css), false, 'A flex unit cannot be a minmax minimum');
  assert.ok(css.includes('container: token-log / inline-size'));
  assert.ok(css.includes('--tl-canvas: color-mix('));
  assert.ok(css.includes('body[data-ds-dark-theme] .tl-root'));
  assert.ok(css.includes('@container token-log (max-width: 860px)'));
  assert.ok(css.includes('@container token-log (max-width: 820px)'));
  assert.ok(css.includes('@container token-log (max-width: 560px)'));
  assert.ok(css.includes('.tl-filter-row .tl-select { flex: 0 1 118px;'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
});

test('header segmented range switches immediately while preserving other draft inputs', () => {
  assert.ok(source.includes("onClick: () => updateFilters({ ...filters, range }, false, true)"));
  assert.ok(source.includes('function updateFilters(next, showRequests = false, preserveDraft = false)'));
  assert.ok(source.includes('setDraft(previous => ({ ...previous, range: next.range }))'));
});

test('duration formatter and speed classifier handle ms, seconds and minutes cleanly', () => {
  const fmt = helper('formatDuration');
  const speed = helper('durationSpeed');
  assert.equal(fmt(null), null);
  assert.equal(fmt(420), '420 ms');
  assert.equal(fmt(999.6), '1.00 s');
  assert.equal(fmt(2345), '2.35 s');
  assert.equal(fmt(14200), '14.2 s');
  assert.equal(fmt(59990), '1m 0s');
  assert.equal(fmt(119600), '2m 0s');
  assert.equal(fmt(125000), '2m 5s');
  assert.equal(speed(null), 'none');
  assert.equal(speed(1200), 'fast');
  assert.equal(speed(8000), 'mid');
  assert.equal(speed(20000), 'slow');
});

test('request table keeps compact 8 columns, slide-over detail drawer, and manage drawer', () => {
  assert.ok(css.includes('min-width: 780px'));
  assert.ok(source.includes('function renderRecordDrawer()'));
  assert.ok(source.includes('function renderManageDrawer()'));
  assert.ok(source.includes('function renderKpiBlocks()'));
  assert.ok(source.includes('function renderInsightBlocks()'));
  assert.ok(source.includes("className: 'tl-model-pill'"));
  assert.ok(source.includes("className: 'tl-badge'"));
  assert.ok(source.includes("className: 'tl-timing-bar'"));
  assert.ok(source.includes("className: 'tl-block tl-kpi-card'"));
  assert.ok(source.includes("className: 'tl-block tl-toolbar-card'"));
  assert.ok(source.includes("className: 'tl-time-btn'"));
  assert.ok(source.includes("document.addEventListener('pointerdown', onPointerDown)"));
  assert.ok(source.includes('drawerCloseRef.current?.focus?.()'));
  assert.ok(css.includes('--tl-success-text: color-mix('));
  assert.ok(css.includes('.tl-row-item[data-status="error"][data-selected="true"]'));
});

test('sharePercent calculates bounded visual percentages safely', () => {
  const share = helper('sharePercent');
  assert.equal(share(0, 0), 0);
  assert.equal(share(-5, 100), 0);
  assert.equal(share(25, 100), 25);
  assert.equal(share(150, 100), 100);
});

test('reportedField withholds zero subfields when all calls have unknown usage', () => {
  const field = helper('reportedField');
  assert.equal(field(null, 'outputTokens'), null);
  assert.equal(field({ requests: 3, reportedRequests: 0, outputTokens: 0 }, 'outputTokens'), null);
  assert.equal(field({ requests: 0, reportedRequests: 0, outputTokens: 0 }, 'outputTokens'), 0);
  assert.equal(field({ requests: 2, reportedRequests: 1, outputTokens: 42 }, 'outputTokens'), 42);
  assert.ok(source.includes('scrollRef.current.inert = drawerOpen'));
  assert.ok(source.includes("rootSessionId: clean.sessionId ? '' : filters.rootSessionId"));
});

test('short day formatter always renders MM-DD and client uses base-relative API path', () => {
  const shortDay = helper('formatShortDay');
  assert.equal(shortDay({ day: '2026-04-05' }), '04-05');
  assert.equal(shortDay({ endTime: Date.UTC(2026, 3, 5, 12, 0, 0) }), '04-05');
  assert.ok(source.includes("const API = 'api/local-token-log';"));
  assert.ok(css.includes('container: token-log-drawer / inline-size'));
  assert.ok(css.includes('isolation: isolate;'));
  assert.ok(source.includes('if (event.defaultPrevented || event.isComposing) return;'));
  assert.ok(source.includes('if (target?.isConnected) target.focus?.();'));
  assert.ok(source.includes('invalidation.current.pendingRevision <= rev'));
  assert.ok(source.includes('!rootRef.current.contains(active)'));
});

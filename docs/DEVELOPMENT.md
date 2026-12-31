# Development and integration contract

The Host observes model streams and owns the ledger and HTTP routes. The Client registers one native DSH panel and consumes authenticated snapshots. Keep these boundaries explicit; tests must use synthetic records and temporary directories, never a live profile or real credentials.

## Record

Schema 1, one consumed model stream => at most one record. Fields:

`{ schema: 1, id, startTime, endTime, day, provider, model, sessionId, parentSessionId, rootSessionId, sessionTitle, source, purpose, reasoningEffort, usage, usageStatus, status, finishReason, durationMs, ttftMs, firstTextMs, outputTokensPerSecond, error }`.

- time fields are epoch milliseconds; day is completion day `YYYY-MM-DD` in Asia/Shanghai.
- source: chat/subagent/compaction/title/other. No sessionId or unresolvable root => null. parentSession alone does not imply subagent.
- usage is null or an object containing only reported inputTokens/outputTokens/totalTokens/cacheReadTokens/cacheWriteTokens/reasoningTokens. Disjoint input/cache; do not add reasoning to output/total.
- usageStatus: reported/unverified/missing. Failed all-zero usage is unverified, no usage is missing. Preserve reported zeros but do not treat unverified data as confirmed totals.
- status: success/error/aborted/incomplete. finishReason is raw kind or null. Local delays and end-to-end outputTokensPerSecond may be null.
- error is null or `{code, status, message}`; message is redacted and bounded. No prompt/output body.
- Shared privacy validation removes authentication headers and quoted/spaced secrets, examining at most 4096 characters; final messages stay within 256 characters. Profile isolation uses the launcher's public profileContext.name before environment fallback.

## Ledger module

Export `TokenLedger`. Constructor accepts `{ directory, retentionDays = 90, maxPendingBytes = 1048576, syncIntervalMs = 1000, maxRecordBytes = 8192, onChange = () => {}, now = Date.now }`.

- `await open()`: create own directory, single writer lock, recover/checkpoint only affected tails, clean expired days. Do not scan any DSH session files. Lock failure should fail activation, not disturb model calls.
- `enqueue(record)`: synchronous bounded acceptance; boolean. Own extraction/writes never throw through the model flow. Notify on durable writes/health changes; do not await onChange.
- `await flush()` and `await close()`: drain owned work, sync, checkpoint and release lock; bounded failure/error state.
- `health()`: `{ pendingRecords, pendingBytes, droppedRecords, writeErrors, lastError, lastWriteTime, storedBytes, revision, retentionDays, directory }` (null last error/time allowed). Additional fields permitted.
- `await query(filters, signal?)`: `{ summary, models, sessions, groupsTruncated, page: { items, nextCursor, hasMore } }`; optional AbortSignal cancels long reads and closes owned streams. Cancellation is not a write error.
- `exportRecords(filters, format, signal)`: async iterable of UTF-8 strings/Uint8Arrays, CSV or JSONL; stream with cancellation/backpressure; CSV escape spreadsheet formula prefixes in text columns.
- `await prune({ beforeDay })` or `await prune({ all: true })`: serialized with writes, operate only plugin-owned days; return `{ removedDays, removedRecords }` (unknown count may be null); clear corresponding checkpoints/query caches and invalidate cursors.

Filters: `{ from?, to?, provider?, model?, source?, status?, sessionId?, rootSessionId?, search?, groupByRoot?: boolean, limit?: 50, cursor? }`. Dates inclusive; omitted date bound means all retained days. search is bounded literal text on ID/title/model, no regex. No caller-controlled paths. Cursors opaque and bound to filter/identity/byte position; stale cursor => error with status 409. Other invalid input => status 400.

Summary fields (same on groups): `{ requests, inputTokens, outputTokens, totalTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens, reportedRequests, unknownUsageRequests, unverifiedUsageRequests, missingTotalRequests, errorRequests, abortedRequests, cacheHitRate }`. Sums include only reported usage; missing total stays excluded and counted. cacheHitRate = cacheRead/(input+cacheRead+cacheWrite) when denominator >0 else null. Group model adds provider/model; session adds sessionId/sessionTitle/rootSessionId. Group maps must be bounded; use at most 200 model/session rows, set groupsTruncated and ask user to refine filters. Query and export must not load whole JSONL/history into memory; use bounded caches and stream reads. Normal startup loads small indexes and incomplete tails only. Per-day checkpoints contain schema, generation, committed UTF-8 byte offset and aggregate together, atomically replace after log sync. Do not rewrite a growing global summary each call.

## HTTP/UI contract

Package @local/dsh-token-log; panel id token-log; locale namespace local-token-log; API prefix /api/local-token-log.

- GET /snapshot: query parameters range=today|7d|30d|all, from/to optional override, provider/model/source/status/sessionId/rootSessionId/search, groupByRoot=true|false, cursor. Returns `{ ...queryResult, health, settings: { retentionDays, timeZone: 'Asia/Shanghai' }, coverage: 'host-observed-adapter-usage' }`.
- GET /events: EventSource; events named `change`, small revision/health invalidation payload, initial notification and heartbeats while connected. No raw records pushed. Visible page only. Fetch snapshot after change, coalesce bursts and abort stale requests. Limit Host connections.
- GET /export: same filters + format=csv|jsonl; content-disposition attachment, streaming Response.
- POST /prune: JSON `{ all: true, confirm: 'DELETE' }` or `{ days: N, beforeDay: 'YYYY-MM-DD', confirm: 'DELETE' }`; 4KiB body cap, owner-only normal DSH exact routes, reject cross-site requests. beforeDay must match the explicitly confirmed Shanghai boundary for days; a midnight mismatch returns 409 without deletion. UI cancels its checkbox, updates the scope and requires a fresh successful snapshot before retry; response `{ ...pruneResult, health }`.

Snapshots list last/newest records; preserve stable cursor pages during live updates, return to first page explicitly. The label 'all' means retained records, not lifetime. Export must use normal authenticated download, never a public unauthenticated endpoint.

Client factory uses only require('react'), no other Harness client runtime imports or React duplication. ctx.slots.inject('sidebar.panellist', ...) + register sidebar.panellist id token-log order 58; inject('main', ...) register main key token-log. Meta title/description under locale/*.json. Live UI strings via ctx.locale namespace. Theme uses --dsw-alias-* only. Open session via inspected supported useSessions/ctx.uiWorkspace API; if unavailable omit unsafe fallback URL and show copy ID.

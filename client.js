window.__ModuleLoader__.load({
  id: '@local/dsh-token-log',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore } = React;
    const h = React.createElement;
    const API = 'api/local-token-log';
    const NS = 'local-token-log';
    const PANEL_ID = 'token-log';
    const TIME_ZONE = 'Asia/Shanghai';
    const SOURCES = ['chat', 'subagent', 'compaction', 'title', 'other'];
    const STATUSES = ['success', 'error', 'aborted', 'incomplete'];

    // Kept as JSON-compatible data so exported locale resources can be checked
    // against the runtime dictionaries without a build step or another import.
    const TEXT = [
      ["title", "Token log", "Token 日志"],
      ["subtitle", "Observed model calls and adapter-reported token usage on this Host.", "本 Host 可观察模型调用与适配器报告的 Token 用量流水。"],
      ["metaDescription", "Local model-call and token logs with filters, model/session summaries, streaming CSV/JSONL export and confirmed cleanup. Records only adapter-reported usage observed by this Host after activation; no billing estimates or historical backfill.", "本地模型调用与 Token 流水，支持筛选、模型/会话汇总、CSV/JSONL 流式导出与确认清理。仅记录启用后本 Host 观察到的适配器报告用量，不估算账单、不回填历史。"],
      ["timeZone", "Dates and times: Asia/Shanghai (UTC+8)", "日期与时间：Asia/Shanghai（北京时间 UTC+8）"],
      ["rangeTitle", "Time range", "时间范围"],
      ["rangeToday", "Today", "今天"],
      ["range7d", "Last 7 days", "近 7 天"],
      ["range30d", "Last 30 days", "近 30 天"],
      ["rangeAll", "All retained records", "全部保留记录"],
      ["rangeAllShort", "All", "全部"],
      ["rangeAllHelp", "All means records still retained, not lifetime usage.", "“全部”仅指仍保留的记录，不代表历史总消耗。"],
      ["retention", "Retention: {days} days", "保留期限：{days} 天"],
      ["retentionForever", "Retention: no automatic expiry", "保留期限：不自动过期"],
      ["refresh", "Refresh", "刷新"],
      ["refreshing", "Refreshing…", "正在刷新…"],
      ["loadingSnapshot", "Loading token logs…", "正在加载 Token 日志…"],
      ["liveConnecting", "Connecting live updates", "正在连接实时更新"],
      ["liveConnected", "Live updates connected", "实时更新已连接"],
      ["liveRetrying", "Live connection interrupted; reconnecting", "实时连接中断，正在重连"],
      ["livePaused", "Live updates paused while this page is hidden", "页面隐藏时已暂停实时更新"],
      ["liveUnavailable", "Live updates unavailable; refresh manually", "实时更新不可用，请手动刷新"],
      ["liveShortConnected", "Live", "实时"],
      ["liveShortConnecting", "Connecting", "连接中"],
      ["liveShortRetrying", "Reconnecting", "重连中"],
      ["liveShortPaused", "Paused", "已暂停"],
      ["liveShortUnavailable", "Offline", "未连接"],
      ["snapshotAt", "Updated {time}", "更新于 {time}"],
      ["snapshotUnavailable", "No snapshot loaded yet", "尚未加载快照"],
      ["coverageHelp", "Coverage: this Host’s observed adapter usage after activation. This is not a network-request counter or provider bill. No prompts or generated text are stored.", "覆盖范围：启用后本 Host 可观察的适配器报告用量。不是网络请求计数器或供应商账单，不保存提示词或生成内容。"],
      ["coverageShort", "Reported: {reported} · Unknown: {unknown}", "已报告：{reported} · 未知：{unknown}"],
      ["coverageDetails", "Coverage details", "用量口径详情"],
      ["statisticsDetails", "How to read these totals", "统计口径说明"],
      ["total", "Total tokens", "Token 总量"],
      ["input", "Input", "输入"],
      ["uncachedInput", "Uncached input", "未缓存输入"],
      ["cacheRead", "Cache read", "缓存读取"],
      ["cacheWrite", "Cache write", "缓存写入"],
      ["output", "Output", "输出"],
      ["outputAndReasoning", "Output tokens", "输出 Token"],
      ["reasoning", "Separate reasoning", "独立推理用量"],
      ["reasoningNoteShort", "Included in output; not added twice.", "已计入输出，不重复累加"],
      ["reasoningHelp", "Only separately reported reasoning is known; it is already included in output/total and is not added again. A zero subtotal does not prove a reported zero. Inspect individual requests for exact fields.", "仅独立报告的 reasoning 用量可知，已包含在输出/总量中，不重复相加。汇总为零不能证明已报告零消耗，请展开请求核对精确字段。"],
      ["requests", "Requests", "请求数"],
      ["modelRequests", "Model calls", "模型调用数"],
      ["callsUnit", "{count} calls", "{count} 次"],
      ["cacheHitRate", "Cache hit rate", "缓存命中率"],
      ["cacheHitHelp", "Cache read ÷ (input + cache read + cache write), using reported usage only.", "缓存读取 ÷（输入 + 缓存读取 + 缓存写入），仅使用已报告用量。"],
      ["topModelsTitle", "Top models by usage", "模型消耗分布"],
      ["viewAllModels", "All models", "全部模型"],
      ["tokenBreakdownTitle", "Token breakdown", "Token 构成明细"],
      ["noReportedUsage", "No reported token usage in this range yet.", "当前范围内暂无已报告的 Token 用量。"],
      ["breakdownUnavailable", "Only total tokens were reported; input/cache/output breakdown is unavailable.", "仅报告了总 Token，缺少输入/缓存/输出分项明细。"],
      ["outputShare", "Share of parts: {pct}%", "占已报告分项 {pct}%"],
      ["reportedSubtotalShort", "Reported subtotal", "已报告小计"],
      ["reportedTotals", "Reported totals", "已报告用量汇总"],
      ["reportedOnly", "Reported subtotal; other usage may be unknown", "已报告小计，其余可能未知"],
      ["reportedShort", "Reported", "已报告"],
      ["usageCoverage", "Reported: {reported} · Unknown usage: {unknown} (including {unverified} unverified) · Reported calls missing total: {missing}", "已报告：{reported} · 用量未知：{unknown}（其中未确认：{unverified}） · 已报告调用中缺总量：{missing}"],
      ["groupTotalMissing", "Reported calls missing total: {count}", "已报告调用中缺总量：{count}"],
      ["totalsHelp", "Totals exclude missing and unverified usage, including default zeros on failed calls. Input and cache counts are disjoint; missing totals are not inferred.", "汇总排除缺失与未确认用量（含失败调用的默认零值）。输入与缓存计数互不重叠，不推算缺失的总量。"],
      ["unknown", "Unknown", "未知"],
      ["none", "None", "无"],
      ["noError", "No recorded error", "无记录错误"],
      ["filters", "Filter requests", "筛选请求"],
      ["advancedFilters", "More filters", "更多筛选"],
      ["search", "Search", "搜索"],
      ["searchHint", "Request ID, session title or model", "搜索请求 ID、会话标题或模型…"],
      ["model", "Model", "模型"],
      ["provider", "Provider", "供应商"],
      ["session", "Session", "会话"],
      ["rootSession", "Root session", "主会话"],
      ["source", "Source", "来源"],
      ["status", "Status", "状态"],
      ["applyFilters", "Apply filters", "查询"],
      ["resetFilters", "Reset filters", "重置"],
      ["allModels", "Any model (exact name)", "按精确模型名筛选"],
      ["allSources", "All sources", "全部来源"],
      ["allStatuses", "All statuses", "全部状态"],
      ["sessionHint", "Any session (exact ID)", "按精确会话 ID 筛选"],
      ["clearProvider", "Clear provider filter", "清除供应商筛选"],
      ["clearRoot", "Clear root-session filter", "清除主会话筛选"],
      ["viewLabel", "Log view", "日志视图"],
      ["viewRequests", "Requests", "请求记录"],
      ["viewModels", "By model", "按模型"],
      ["viewSessions", "By session", "按会话"],
      ["groupByRoot", "Group sessions by root", "按主会话合并"],
      ["groupByRootHelp", "Groups include child calls only when their root is known. Unresolved ownership is shown as unknown, not guessed.", "仅在主会话归属明确时合并子调用；无法解析的归属显示为未知，不推测。"],
      ["groupsTruncated", "Only the first 200 groups are shown. Refine the filters to inspect a smaller set; exports still include all matching records.", "分组最多展示 200 行。请缩小筛选范围；导出仍包含全部匹配记录。"],
      ["requestLog", "Request log", "请求记录"],
      ["modelsHeading", "Model summary", "模型汇总"],
      ["sessionsHeading", "Session summary", "会话汇总"],
      ["logHint", "Newest first · 50 requests per page", "从新到旧 · 每页 50 条"],
      ["pageLabel", "Page {page}", "第 {page} 页"],
      ["previous", "Previous page", "上一页"],
      ["next", "Next page", "下一页"],
      ["firstPage", "Return to newest", "回到最新"],
      ["pagingHelp", "Live updates keep your current cursor. Return to newest explicitly to see the latest page.", "实时更新保留当前分页游标；要查看最新一页，请主动回到最新。"],
      ["pagingWindowHelp", "Only 64 page cursors are kept. Previous page works within that window; return to newest to restart navigation.", "最多保留 64 个分页游标，可在保留窗口内查看上一页；回到最新可重新开始翻页。"],
      ["emptyLog", "No matching requests. Try a wider range or reset the filters. Only model calls observed after this plugin was enabled can appear here.", "暂无匹配的请求记录。可切换时间范围或重置筛选；这里仅记录启用后观察到的模型调用。"],
      ["emptyPage", "No requests on this page. Return to newest or go to the previous page.", "当前页没有请求，请回到最新或查看上一页。"],
      ["emptyGroups", "No matching groups. Try a wider range or reset the filters.", "暂无匹配的汇总数据，可切换时间范围或重置筛选。"],
      ["retry", "Retry", "重试"],
      ["loadError", "Could not load the snapshot. Retry, or check recording health if the problem persists.", "无法加载快照。请重试；若持续失败，请检查记录健康状态。"],
      ["authError", "Owner authentication is required. Sign back into DSH, then refresh.", "需要 DSH 所有者身份验证。请重新登录后刷新。"],
      ["busyError", "The Host is busy serving log queries. Wait for an export or another query to finish, then retry.", "Host 的日志查询并发已满。请等待导出或其他查询结束后重试。"],
      ["cursorError", "This page cursor has expired, possibly after cleanup. Return to newest to reload; your filters will be kept.", "分页游标已失效（可能发生过清理）。请回到最新重新加载，筛选条件会保留。"],
      ["offlineError", "Could not reach the Host. Check the connection, then retry.", "无法连接 Host，请检查连接后重试。"],
      ["errorDetails", "Technical details", "技术详情"],
      ["staleSnapshot", "Showing the last successful snapshot; it may be out of date.", "正在显示上次成功快照，数据可能已过期。"],
      ["colTime", "Time", "时间"],
      ["colTokens", "Tokens (In / Out)", "Token（输入 / 输出）"],
      ["colTiming", "Timing", "耗时"],
      ["colDetails", "Details", "详情"],
      ["expand", "Expand request", "查看请求详情"],
      ["collapse", "Collapse request", "关闭请求详情"],
      ["detailsAction", "Details", "详情"],
      ["collapseAction", "Close", "关闭"],
      ["requestDetails", "Request details", "请求详情"],
      ["sectionOverview", "Overview", "基本信息"],
      ["sectionUsage", "Token usage", "Token 用量"],
      ["sectionTiming", "Performance", "耗时与吞吐"],
      ["sectionError", "Error", "错误信息"],
      ["schema", "Schema", "数据版本"],
      ["recordId", "Request ID", "请求 ID"],
      ["startTime", "Started", "开始时间"],
      ["endTime", "Completed", "完成时间"],
      ["day", "Completion day", "完成日期"],
      ["purpose", "Purpose", "用途"],
      ["reasoningEffort", "Reasoning effort", "推理强度"],
      ["parentSession", "Parent session", "父会话"],
      ["sessionTitle", "Session title", "会话标题"],
      ["usageStatus", "Usage confidence", "用量可信状态"],
      ["finishReason", "Finish reason", "结束原因"],
      ["duration", "End-to-end duration", "总耗时"],
      ["ttft", "Time to first generated fragment (local)", "首字延迟（本地）"],
      ["ttftShort", "TTFT", "首字"],
      ["firstText", "Time to first text", "首文本延迟"],
      ["outputRate", "End-to-end output rate", "输出速率"],
      ["error", "Error", "错误"],
      ["errorCode", "Error code", "错误代码"],
      ["errorStatus", "Error status", "错误状态码"],
      ["errorMessage", "Redacted error message", "已脱敏错误信息"],
      ["rawRecord", "Exact record (JSON)", "原始记录（JSON）"],
      ["milliseconds", "{value} ms", "{value} ms"],
      ["epochMs", "Epoch milliseconds", "Unix 毫秒时间戳"],
      ["tokensPerSecond", "{value} tok/s", "{value} tok/s"],
      ["sourceChat", "Chat", "聊天"],
      ["sourceSubagent", "Subagent", "子 Agent"],
      ["sourceCompaction", "Compaction", "压缩"],
      ["sourceTitle", "Title", "标题"],
      ["sourceOther", "Other", "其他"],
      ["statusSuccess", "Success", "成功"],
      ["statusError", "Error", "失败"],
      ["statusAborted", "Aborted", "已中止"],
      ["statusIncomplete", "Incomplete", "未完成"],
      ["usageReported", "Reported", "已报告"],
      ["usageUnverified", "Unverified — excluded from totals", "未确认，不计入汇总"],
      ["usageMissing", "Missing — excluded from totals", "缺失，不计入汇总"],
      ["usageUnverifiedShort", "Unverified", "未确认"],
      ["usageMissingShort", "Usage missing", "用量缺失"],
      ["clearFilter", "Clear", "清除"],
      ["openSession", "Open session", "打开会话"],
      ["copySessionId", "Copy session ID", "复制会话 ID"],
      ["copySucceeded", "Session ID copied.", "已复制会话 ID。"],
      ["copyFailed", "Could not copy. Select and copy the full ID in request details.", "无法复制，请在请求详情中选中完整 ID 手动复制。"],
      ["sessionNavigationUnavailable", "Session navigation is unavailable here. Copy the ID instead.", "此处无法使用会话跳转，请复制 ID。"],
      ["exportAction", "Export", "导出"],
      ["exportCsv", "Export CSV", "导出 CSV"],
      ["exportJsonl", "Export JSONL", "导出 JSONL"],
      ["exportHelp", "Downloads every record matching the applied filters, across all pages, using your DSH owner login. Exports are streamed by the Host.", "使用当前 DSH 所有者登录身份，流式导出已应用筛选条件下的全部记录（不限当前页）。"],
      ["manageAction", "Manage", "管理"],
      ["manageTitle", "Storage, health & coverage", "统计口径、健康状态与清理"],
      ["healthTitle", "Recording health", "记录健康状态"],
      ["healthOk", "Healthy", "正常"],
      ["healthIssue", "Issues reported", "存在异常"],
      ["pendingRecords", "Pending records", "待写记录"],
      ["pendingBytes", "Pending bytes", "待写字节"],
      ["droppedRecords", "Dropped records", "丢弃记录"],
      ["writeErrors", "Write errors", "写入错误"],
      ["lastWrite", "Last durable write", "最近持久化写入"],
      ["storedBytes", "Stored bytes", "存储字节"],
      ["revision", "Revision", "修订号"],
      ["healthLastError", "Last recording error", "最近记录错误"],
      ["cleanupTitle", "Clean up stored logs", "清理已存日志"],
      ["cleanupIntro", "Cleanup affects this plugin’s stored logs across all filters. It does not delete DSH sessions. Deleted records cannot be restored.", "清理作用于本插件全部存储记录，不受当前筛选限制；不会删除 DSH 会话。已删除的日志无法恢复。"],
      ["cleanupMode", "Cleanup scope", "清理范围"],
      ["cleanupOlder", "Keep recent days; remove older logs", "保留最近日期，清理更早记录"],
      ["cleanupAll", "Delete all retained logs", "删除全部保留记录"],
      ["cleanupDays", "Days to keep", "保留天数"],
      ["cleanupDaysHelp", "Keep this many calendar dates including today in Asia/Shanghai (1–36500). This is not a rolling 24-hour window.", "保留含今天在内的北京时间日期数（1–36500），不是按滚动 24 小时计算。"],
      ["cleanupInvalid", "Enter a whole number of days between 1 and 36500.", "请输入 1 到 36500 之间的整数天数。"],
      ["reviewCleanup", "Review cleanup…", "检查清理范围…"],
      ["confirmCleanup", "Confirm permanent deletion", "确认永久删除"],
      ["confirmCleanupOlder", "Delete all plugin records completed before {day} (Asia/Shanghai). Keep that date and later dates.", "删除本插件所有完成日期早于 {day}（北京时间）的记录，保留该日及以后的记录。"],
      ["confirmCleanupAll", "Permanently delete all logs currently retained by this plugin, regardless of the selected range or filters.", "永久删除本插件当前保留的全部日志，不受所选时间范围或筛选条件限制。"],
      ["cleanupAck", "I understand the scope and that deleted logs cannot be restored.", "我已了解清理范围，且已删除的日志无法恢复。"],
      ["cancel", "Cancel", "取消"],
      ["deleteRecords", "Delete these logs", "删除这些日志"],
      ["deleting", "Deleting…", "正在删除…"],
      ["cleanupFailed", "Cleanup did not return a confirmed success. Refresh to check the stored logs before reviewing and retrying; your chosen scope is kept.", "清理未返回明确的成功结果。请先刷新检查存储记录，再重新确认并重试；所选范围已保留。"],
      ["cleanupInterrupted", "Cleanup was interrupted; deletion may already have completed on the Host. Refresh to verify before retrying.", "清理连接中断，Host 可能已完成删除。请先刷新核实，再决定是否重试。"],
      ["cleanupSuccess", "Cleanup completed: {days} days removed; {records} records removed.", "清理完成：删除 {days} 个日期分片，{records} 条记录。"],
      ["cleanupCountUnknown", "count unavailable", "数量未知"],
      ["cleanupDateChanged", "The date in Asia/Shanghai has changed. The cleanup boundary was updated; review it and confirm again.", "北京时间已跨日，清理界限已更新；请重新检查范围并确认。"],
      ["refreshBeforeRetry", "Refresh before retrying cleanup", "刷新后再重试清理"]
    ];
    const DICTIONARIES = Object.fromEntries(['en', 'zh'].map((lang, index) =>
      [lang, Object.fromEntries(TEXT.map(row => [row[0], row[index + 1]]))]));

    const CSS = `
.tl-root {
  /* Light mode: recessed cool canvas + crisp white elevated block cards */
  --tl-canvas: color-mix(in srgb, var(--dsw-alias-label-primary) 5.5%, var(--dsw-alias-bg-base));
  --tl-card-bg: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base));
  --tl-card-subtle: color-mix(in srgb, var(--dsw-alias-label-primary) 3.2%, var(--tl-card-bg));
  --tl-well-bg: color-mix(in srgb, var(--dsw-alias-label-primary) 4.5%, var(--tl-card-bg));
  --tl-seg-active-bg: var(--tl-card-bg);
  --tl-card-border: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
  --tl-card-shadow: 0 1px 2px rgba(15, 17, 21, 0.045), 0 2px 8px rgba(15, 17, 21, 0.025);
  --tl-surface-hover: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2));
  --tl-surface-subtle: var(--tl-card-subtle);
  --tl-overlay-bg: var(--tl-card-bg);
  --tl-border: var(--dsw-alias-border-l2);
  --tl-border-soft: var(--dsw-alias-border-l1);
  --tl-text-muted: var(--dsw-alias-label-secondary);
  --tl-text-faint: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary));
  --tl-accent: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary));
  --tl-purple: var(--dsw-alias-state-done-primary, var(--tl-accent));
  --tl-success: var(--dsw-alias-state-success-primary);
  --tl-success-text: color-mix(in srgb, var(--tl-success) 55%, var(--dsw-alias-label-primary));
  --tl-warn: var(--dsw-alias-state-warn-primary);
  --tl-warn-text: color-mix(in srgb, var(--tl-warn) 55%, var(--dsw-alias-label-primary));
  --tl-error: var(--dsw-alias-state-error-primary);
  --tl-error-text: color-mix(in srgb, var(--tl-error) 72%, var(--dsw-alias-label-primary));
  --tl-track: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
  --tl-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;

  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: var(--tl-canvas);
  color: var(--dsw-alias-label-primary);
  font: 13px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  accent-color: var(--tl-accent);
  caret-color: var(--tl-accent);
  scrollbar-color: var(--tl-border) transparent;
}
body[data-ds-dark-theme] .tl-root {
  /* Dark mode: deep base canvas + elevated layer-1 cards with crisp borders */
  --tl-canvas: var(--dsw-alias-bg-base);
  --tl-card-bg: var(--dsw-alias-bg-layer-1);
  --tl-card-subtle: var(--dsw-alias-bg-layer-2);
  --tl-well-bg: var(--dsw-static-neutral-bluish-900, rgba(0, 0, 0, 0.28));
  --tl-seg-active-bg: var(--dsw-alias-bg-layer-2);
  --tl-card-border: var(--dsw-alias-border-l2);
  --tl-card-shadow: 0 2px 10px rgba(0, 0, 0, 0.28);
  --tl-success-text: color-mix(in srgb, var(--tl-success) 76%, var(--dsw-alias-label-primary));
  --tl-warn-text: color-mix(in srgb, var(--tl-warn) 76%, var(--dsw-alias-label-primary));
  --tl-error-text: color-mix(in srgb, var(--tl-error) 82%, var(--dsw-alias-label-primary));
  --tl-track: rgba(255, 255, 255, 0.08);
}

.tl-root *, .tl-root *::before, .tl-root *::after { box-sizing: border-box; }
.tl-root ::selection { background: color-mix(in srgb, var(--tl-accent) 26%, transparent); }
.tl-root h1, .tl-root h2, .tl-root h3, .tl-root p, .tl-root dl { margin: 0; }
.tl-root :is(button, a, input, select, summary, [tabindex]):focus-visible {
  outline: 2px solid var(--tl-accent);
  outline-offset: 2px;
}

.tl-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  container: token-log / inline-size;
  scrollbar-gutter: stable;
}

.tl-container {
  width: 100%;
  max-width: 1340px;
  margin: 0 auto;
  padding: calc(18px + var(--dsh-frame-top-clearance, 0px)) clamp(16px, 2.8vw, 32px) 36px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Shared elevated block card */
.tl-block {
  background: var(--tl-card-bg);
  border: 1px solid var(--tl-card-border);
  border-radius: 12px;
  box-shadow: var(--tl-card-shadow);
  min-width: 0;
}

/* 1. Page Header */
.tl-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 16px;
  padding: 14px 18px;
}
.tl-header-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}
.tl-header-badge {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--tl-accent) 12%, var(--tl-card-bg));
  color: var(--tl-accent);
  border: 1px solid color-mix(in srgb, var(--tl-accent) 20%, transparent);
  flex-shrink: 0;
}
.tl-header-titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tl-header-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.tl-title {
  font-size: 18px;
  line-height: 24px;
  font-weight: 600;
  letter-spacing: -0.015em;
}
.tl-subtitle {
  font-size: 12px;
  color: var(--tl-text-muted);
}
.tl-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 21px;
  padding: 0 8px;
  border-radius: 999px;
  border: 1px solid var(--tl-border-soft);
  background: var(--tl-surface-subtle);
  color: var(--tl-text-muted);
  font-size: 11px;
  font-weight: 500;
  white-space: nowrap;
}
.tl-live-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-idle-primary);
  flex-shrink: 0;
}
.tl-live-pill[data-state="connected"] {
  color: var(--tl-success-text);
  border-color: color-mix(in srgb, var(--tl-success) 25%, transparent);
  background: color-mix(in srgb, var(--tl-success) 10%, transparent);
}
.tl-live-pill[data-state="connected"] .tl-live-dot { background: var(--tl-success); }
.tl-live-pill[data-state="retrying"], .tl-live-pill[data-state="connecting"] {
  color: var(--tl-warn-text);
  border-color: color-mix(in srgb, var(--tl-warn) 25%, transparent);
  background: color-mix(in srgb, var(--tl-warn) 10%, transparent);
}
.tl-live-pill[data-state="retrying"] .tl-live-dot,
.tl-live-pill[data-state="connecting"] .tl-live-dot { background: var(--tl-warn); }
.tl-live-pill[data-state="unavailable"] {
  color: var(--tl-error-text);
  border-color: color-mix(in srgb, var(--tl-error) 25%, transparent);
  background: color-mix(in srgb, var(--tl-error) 10%, transparent);
}
.tl-live-pill[data-state="unavailable"] .tl-live-dot { background: var(--tl-error); }

.tl-header-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* Segmented control */
.tl-seg {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  max-width: 100%;
  padding: 3px;
  border-radius: 9px;
  background: var(--tl-well-bg);
  border: 1px solid var(--tl-border-soft);
  gap: 2px;
}
.tl-seg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 26px;
  padding: 0 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--tl-text-muted);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.12s, color 0.12s, box-shadow 0.12s;
}
.tl-seg-btn:hover:not([aria-pressed="true"]) {
  color: var(--dsw-alias-label-primary);
}
.tl-seg-btn[aria-pressed="true"] {
  background: var(--tl-seg-active-bg);
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08), 0 0 0 1px var(--tl-border-soft);
}

/* Buttons */
.tl-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 11px;
  border: 1px solid var(--tl-border);
  border-radius: 8px;
  background: var(--tl-card-bg);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.12s, border-color 0.12s, color 0.12s;
}
.tl-btn:hover:not(:disabled) {
  background: var(--tl-surface-hover);
  border-color: var(--dsw-alias-border-l3, var(--tl-border));
}
.tl-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.tl-btn-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--tl-text-muted);
}
.tl-btn-ghost:hover:not(:disabled) {
  background: var(--tl-surface-hover);
  border-color: transparent;
  color: var(--dsw-alias-label-primary);
}
.tl-btn-primary {
  background: var(--dsw-alias-brand-primary);
  border-color: var(--dsw-alias-brand-primary);
  color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base));
}
.tl-btn-primary:hover:not(:disabled) {
  opacity: 0.88;
  background: var(--dsw-alias-brand-primary);
  border-color: var(--dsw-alias-brand-primary);
}
.tl-btn-danger {
  background: color-mix(in srgb, var(--tl-error) 82%, black);
  border-color: color-mix(in srgb, var(--tl-error) 82%, black);
  color: var(--dsw-alias-label-on-color, #fff);
}
.tl-btn-danger:hover:not(:disabled) {
  opacity: 0.9;
  background: color-mix(in srgb, var(--tl-error) 82%, black);
  border-color: color-mix(in srgb, var(--tl-error) 82%, black);
}
.tl-btn-icon { width: 32px; padding: 0; }
.tl-btn-alert {
  border-color: color-mix(in srgb, var(--tl-warn) 45%, transparent);
  color: var(--tl-warn-text);
}
.tl-icon { width: 14px; height: 14px; flex-shrink: 0; }
.tl-spin { animation: tl-rotate 0.85s linear infinite; }
@keyframes tl-rotate { to { transform: rotate(360deg); } }

/* Export dropdown */
.tl-menu { position: relative; }
.tl-menu > summary { list-style: none; }
.tl-menu > summary::-webkit-details-marker { display: none; }
.tl-menu-pop {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 25;
  min-width: 176px;
  padding: 5px;
  border: 1px solid var(--tl-border);
  border-radius: 10px;
  background: var(--tl-overlay-bg);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.tl-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 7px;
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px;
  text-decoration: none;
  white-space: nowrap;
}
.tl-menu-item:hover { background: var(--tl-surface-hover); }
.tl-menu-hint {
  padding: 6px 10px 4px;
  border-top: 1px solid var(--tl-border-soft);
  margin-top: 2px;
  color: var(--tl-text-faint);
  font-size: 11px;
  line-height: 1.4;
  white-space: normal;
  min-width: 176px;
  max-width: 215px;
  width: auto;
}

/* 2. Four Bento KPI Cards */
.tl-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
.tl-kpi-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tl-kpi-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.tl-kpi-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--tl-text-muted);
}
.tl-kpi-ico {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: var(--tl-surface-subtle);
  color: var(--tl-text-muted);
}
.tl-kpi-ico[data-tone="accent"] {
  background: color-mix(in srgb, var(--tl-accent) 12%, transparent);
  color: var(--tl-accent);
}
.tl-kpi-ico[data-tone="success"] {
  background: color-mix(in srgb, var(--tl-success) 13%, transparent);
  color: var(--tl-success-text);
}
.tl-kpi-ico[data-tone="purple"] {
  background: color-mix(in srgb, var(--tl-purple) 13%, transparent);
  color: var(--tl-purple);
}
.tl-kpi-val {
  font-family: var(--tl-mono);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.025em;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-bar-track {
  height: 6px;
  border-radius: 999px;
  background: var(--tl-track);
  overflow: hidden;
  display: flex;
  gap: 1px;
}
.tl-bar-seg {
  height: 100%;
  transition: width 0.25s ease-out;
}
.tl-bar-seg-accent { background: var(--tl-accent); }
.tl-bar-seg-success { background: var(--tl-success); }
.tl-bar-seg-purple { background: var(--tl-purple); }
.tl-bar-seg-warn { background: var(--tl-warn); }
.tl-bar-seg-muted { background: var(--tl-text-faint); opacity: 0.45; }

.tl-kpi-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 4px 10px;
  font-size: 11.5px;
  color: var(--tl-text-muted);
  font-variant-numeric: tabular-nums;
}
.tl-kpi-legend {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}
.tl-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
  display: inline-block;
}

/* 3. Two-Column Insight Cards (Top Models + Token Breakdown) */
.tl-insight-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 14px;
}
.tl-insight-card {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.tl-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.tl-sec-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.tl-rank-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tl-rank-item {
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  color: inherit;
  font: inherit;
  display: flex;
  flex-direction: column;
  gap: 5px;
  cursor: pointer;
}
.tl-rank-item:hover .tl-rank-name { color: var(--tl-accent); }
.tl-rank-item[data-active="true"] .tl-rank-name { color: var(--tl-accent); font-weight: 600; }
.tl-rank-static {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.tl-rank-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.tl-rank-name-wrap {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.tl-rank-name {
  font-family: var(--tl-mono);
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.12s;
}
.tl-rank-meta {
  font-family: var(--tl-mono);
  font-size: 11.5px;
  color: var(--tl-text-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.tl-rank-bar {
  height: 5px;
  border-radius: 999px;
  background: var(--tl-track);
  overflow: hidden;
}
.tl-rank-fill {
  height: 100%;
  border-radius: 999px;
  background: var(--tl-accent);
  transition: width 0.25s ease-out;
}
.tl-break-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tl-break-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.tl-break-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
}
.tl-break-label {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-primary);
  font-weight: 500;
}
.tl-break-val {
  font-family: var(--tl-mono);
  font-size: 12px;
  color: var(--tl-text-muted);
  font-variant-numeric: tabular-nums;
}
.tl-break-note {
  padding-top: 8px;
  border-top: 1px solid var(--tl-border-soft);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11.5px;
  color: var(--tl-text-faint);
}

/* 4. Filter & View Toolbar Block Card */
.tl-toolbar-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.tl-toolbar-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px 14px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--tl-border-soft);
  background: var(--tl-well-bg);
}
.tl-tabs {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  max-width: 100%;
  gap: 4px;
}
.tl-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 11px;
  border: 1px solid transparent;
  border-radius: 7px;
  background: transparent;
  color: var(--tl-text-muted);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
}
.tl-tab:hover {
  background: var(--tl-surface-hover);
  color: var(--dsw-alias-label-primary);
}
.tl-tab[aria-pressed="true"] {
  background: var(--tl-seg-active-bg);
  border-color: var(--tl-border-soft);
  color: var(--dsw-alias-label-primary);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
}
.tl-tab-badge {
  font-family: var(--tl-mono);
  font-size: 11px;
  padding: 0 5px;
  height: 17px;
  line-height: 17px;
  border-radius: 999px;
  background: var(--tl-track);
  color: var(--tl-text-faint);
  font-variant-numeric: tabular-nums;
}
.tl-toolbar-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--tl-text-muted);
}

.tl-filter-bar {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 16px;
}
.tl-filter-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.tl-search-box {
  position: relative;
  flex: 1.5 1 220px;
  min-width: 180px;
}
.tl-search-icon {
  position: absolute;
  left: 10px;
  top: 50%;
  transform: translateY(-50%);
  width: 14px;
  height: 14px;
  color: var(--tl-text-faint);
  pointer-events: none;
}
.tl-input, .tl-select {
  height: 32px;
  padding: 0 10px;
  border: 1px solid var(--tl-border);
  border-radius: 8px;
  background: var(--tl-card-bg);
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  min-width: 0;
  transition: border-color 0.12s, background 0.12s;
}
.tl-input:hover:not(:disabled), .tl-select:hover:not(:disabled) {
  border-color: var(--dsw-alias-border-l3, var(--tl-border));
}
.tl-input:focus, .tl-select:focus {
  border-color: var(--tl-accent);
  outline: 2px solid transparent;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--tl-accent) 16%, transparent);
}
.tl-input::placeholder { color: var(--tl-text-faint); }
.tl-search-input { width: 100%; padding-left: 30px; }
.tl-model-input { flex: 1 1 155px; min-width: 130px; max-width: 240px; }
.tl-select { cursor: pointer; }
.tl-filter-row .tl-select { flex: 0 1 118px; min-width: 102px; }
.tl-session-input { flex: 1 1 240px; max-width: 340px; }
.tl-filter-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.tl-advanced-box {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid var(--tl-border-soft);
  background: var(--tl-surface-subtle);
}
.tl-chips {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.tl-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  max-width: 280px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--tl-accent) 28%, var(--tl-border-soft));
  background: color-mix(in srgb, var(--tl-accent) 9%, var(--tl-card-bg));
  font-size: 12px;
  color: var(--dsw-alias-label-primary);
}
.tl-chip-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-chip-x {
  padding: 0 2px;
  border: 0;
  background: none;
  color: var(--tl-text-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  line-height: 1;
}
.tl-chip-x:hover { color: var(--dsw-alias-label-primary); }

/* 5. Main Data Table Card */
.tl-card {
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.tl-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 11px 16px;
  border-bottom: 1px solid var(--tl-border-soft);
  font-size: 12.5px;
  color: var(--tl-text-muted);
}
.tl-card-head-title {
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
}
.tl-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--tl-text-muted);
  cursor: pointer;
}
.tl-check input { margin: 0; }

.tl-table-wrap {
  width: 100%;
  min-width: 0;
  overflow-x: auto;
}
.tl-table {
  width: 100%;
  min-width: 780px;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
.tl-table th {
  padding: 9px 14px;
  border-bottom: 1px solid var(--tl-border-soft);
  background: var(--tl-surface-subtle);
  color: var(--tl-text-faint);
  font-size: 11.5px;
  font-weight: 500;
  text-align: left;
  white-space: nowrap;
}
.tl-table th.tl-num-col, .tl-table td.tl-num-col { text-align: right; }
.tl-table td {
  padding: 10px 14px;
  border-bottom: 1px solid var(--tl-border-soft);
  vertical-align: middle;
}
.tl-table tbody tr:last-child td { border-bottom: 0; }
.tl-row-item {
  cursor: pointer;
  transition: background 0.1s;
}
.tl-row-item:hover { background: var(--tl-surface-hover); }
.tl-row-item[data-status="error"] {
  background: color-mix(in srgb, var(--tl-error) 5%, var(--tl-card-bg));
}
.tl-row-item[data-status="error"]:hover {
  background: color-mix(in srgb, var(--tl-error) 9%, var(--tl-card-bg));
}
.tl-row-item[data-selected="true"],
.tl-row-item[data-status="error"][data-selected="true"] {
  background: color-mix(in srgb, var(--tl-accent) 11%, var(--tl-card-bg));
}

/* Table cell elements */
.tl-cell-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.tl-time-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}
.tl-time-btn:hover .tl-time-clock { color: var(--tl-accent); }
.tl-time-clock {
  font-family: var(--tl-mono);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.tl-sub {
  font-size: 11.5px;
  color: var(--tl-text-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-sub-mono {
  font-family: var(--tl-mono);
  font-size: 11px;
  color: var(--tl-text-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-table .tl-sub, .tl-table .tl-sub-mono { max-width: 220px; }
.tl-model-pill {
  display: inline-block;
  vertical-align: middle;
  max-width: 210px;
  height: 22px;
  line-height: 20px;
  padding: 0 7px;
  border: 1px solid var(--tl-border);
  border-radius: 6px;
  background: var(--tl-surface-subtle);
  color: var(--dsw-alias-label-primary);
  font-family: var(--tl-mono);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  transition: border-color 0.12s, background 0.12s;
}
.tl-model-pill:hover {
  border-color: var(--tl-accent);
  background: color-mix(in srgb, var(--tl-accent) 9%, var(--tl-card-bg));
}
.tl-session-btn {
  display: block;
  max-width: 220px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  text-align: left;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.tl-session-btn:hover {
  color: var(--tl-accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}
.tl-source-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 5px;
  background: var(--tl-surface-subtle);
  color: var(--tl-text-muted);
  font-size: 11.5px;
  white-space: nowrap;
}
.tl-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 21px;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  white-space: nowrap;
  border: 1px solid var(--tl-border-soft);
  background: var(--tl-surface-subtle);
  color: var(--tl-text-muted);
}
.tl-badge-dot {
  width: 5.5px;
  height: 5.5px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
}
.tl-badge[data-tone="success"] {
  color: var(--tl-success-text);
  border-color: color-mix(in srgb, var(--tl-success) 26%, transparent);
  background: color-mix(in srgb, var(--tl-success) 10%, transparent);
}
.tl-badge[data-tone="success"] .tl-badge-dot { background: var(--tl-success); }
.tl-badge[data-tone="error"] {
  color: var(--tl-error-text);
  border-color: color-mix(in srgb, var(--tl-error) 28%, transparent);
  background: color-mix(in srgb, var(--tl-error) 10%, transparent);
}
.tl-badge[data-tone="error"] .tl-badge-dot { background: var(--tl-error); }
.tl-badge[data-tone="warn"] {
  color: var(--tl-warn-text);
  border-color: color-mix(in srgb, var(--tl-warn) 28%, transparent);
  background: color-mix(in srgb, var(--tl-warn) 10%, transparent);
}
.tl-badge[data-tone="warn"] .tl-badge-dot { background: var(--tl-warn); }

.tl-tok-main {
  font-family: var(--tl-mono);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.tl-tok-sep { color: var(--tl-text-faint); margin: 0 3px; }
.tl-tok-total {
  font-family: var(--tl-mono);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  white-space: nowrap;
}
.tl-timing-bar {
  display: inline-flex;
  align-items: stretch;
  gap: 7px;
  justify-content: flex-end;
}
.tl-timing-accent {
  width: 3px;
  border-radius: 2px;
  background: var(--tl-success);
  flex-shrink: 0;
}
.tl-timing-accent[data-speed="mid"] { background: var(--tl-warn); }
.tl-timing-accent[data-speed="slow"] { background: var(--tl-error); }
.tl-timing-accent[data-speed="none"] { background: var(--tl-border); }

/* Pagination footer */
.tl-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px 12px;
  padding: 10px 16px;
  border-top: 1px solid var(--tl-border-soft);
  background: var(--tl-surface-subtle);
  font-size: 12px;
  color: var(--tl-text-muted);
}
.tl-footer-actions { display: flex; align-items: center; gap: 6px; }
.tl-footnote {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 16px;
  padding: 2px 4px 0;
  color: var(--tl-text-faint);
  font-size: 11.5px;
}
.tl-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--tl-accent);
  font: inherit;
  cursor: pointer;
  text-decoration: none;
}
.tl-link:hover { text-decoration: underline; text-underline-offset: 2px; }

/* Alerts, loading, empty */
.tl-alert {
  padding: 11px 14px;
  border-radius: 10px;
  border: 1px solid var(--tl-card-border);
  background: var(--tl-card-bg);
  font-size: 12.5px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.tl-alert-error {
  border-color: color-mix(in srgb, var(--tl-error) 35%, transparent);
  background: color-mix(in srgb, var(--tl-error) 8%, var(--tl-card-bg));
  color: var(--tl-error-text);
}
.tl-empty {
  padding: 40px 20px;
  text-align: center;
  color: var(--tl-text-muted);
  font-size: 13px;
}
.tl-empty-compact {
  padding: 20px 8px;
  text-align: center;
  color: var(--tl-text-faint);
  font-size: 12px;
}
.tl-loading {
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tl-skeleton {
  height: 36px;
  border-radius: 8px;
  background: var(--dsw-alias-bg-skeleton, var(--tl-surface-subtle));
}

/* Slide-over Drawer with modular block cards inside */
.tl-backdrop {
  position: absolute;
  inset: 0;
  z-index: 40;
  background: var(--dsw-alias-bg-mask-2, rgba(0, 0, 0, 0.24));
  display: flex;
  justify-content: flex-end;
}
.tl-drawer {
  width: min(540px, 94%);
  height: 100%;
  container: token-log-drawer / inline-size;
  background: var(--tl-canvas);
  border-left: 1px solid var(--tl-border);
  box-shadow: -12px 0 36px rgba(0, 0, 0, 0.24);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.tl-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 18px;
  background: var(--tl-card-bg);
  border-bottom: 1px solid var(--tl-card-border);
}
.tl-drawer-title {
  font-size: 15px;
  font-weight: 600;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-drawer-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.tl-drawer-card {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tl-drawer-metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.tl-mini-stat {
  padding: 10px 11px;
  border-radius: 9px;
  border: 1px solid var(--tl-card-border);
  background: var(--tl-card-bg);
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}
.tl-mini-stat-k { font-size: 11px; color: var(--tl-text-faint); }
.tl-mini-stat-v {
  font-family: var(--tl-mono);
  font-size: 14px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.tl-drawer-sec-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--tl-text-muted);
}
.tl-kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
}
.tl-kv-item {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--tl-border-soft);
}
.tl-kv-wide { grid-column: 1 / -1; }
.tl-kv-item dt { font-size: 11px; color: var(--tl-text-faint); }
.tl-kv-item dd {
  margin: 0;
  font-size: 12.5px;
  color: var(--dsw-alias-label-primary);
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.tl-kv-mono { font-family: var(--tl-mono); font-size: 12px; }
.tl-drawer-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}
.tl-root pre {
  margin: 8px 0 0;
  max-width: 100%;
  max-height: 280px;
  overflow: auto;
  padding: 12px;
  border: 1px solid var(--tl-border-soft);
  border-radius: 8px;
  background: var(--tl-surface-subtle);
  color: var(--dsw-alias-label-primary);
  font: 11.5px/1.5 var(--tl-mono);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.tl-note {
  font-size: 12px;
  color: var(--tl-text-muted);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.tl-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.tl-field label {
  font-size: 12px;
  color: var(--tl-text-muted);
  font-weight: 500;
}
.tl-cleanup-grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  gap: 10px;
}
.tl-confirm {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--tl-error) 45%, transparent);
  background: color-mix(in srgb, var(--tl-error) 7%, var(--tl-card-bg));
}
.tl-progress { width: 100%; accent-color: var(--tl-error); }

@container token-log (max-width: 860px) {
  .tl-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .tl-insight-grid { grid-template-columns: minmax(0, 1fr); }
}
@container token-log (max-width: 820px) {
  .tl-filter-actions { margin-left: 0; }
  .tl-model-input { max-width: none; }
}
@container token-log (max-width: 560px) {
  .tl-container { padding: calc(14px + var(--dsh-frame-top-clearance, 0px)) 12px 28px; gap: 12px; }
  .tl-kpi-grid { grid-template-columns: minmax(0, 1fr); }
  .tl-search-box, .tl-model-input, .tl-filter-row .tl-select { flex: 1 1 100%; max-width: none; }
  .tl-menu-pop { left: 0; right: auto; max-width: calc(100cqi - 32px); }
}
@container token-log-drawer (max-width: 440px) {
  .tl-kv-grid, .tl-cleanup-grid { grid-template-columns: minmax(0, 1fr); }
  .tl-drawer-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (prefers-reduced-motion: reduce) {
  .tl-spin, .tl-bar-seg, .tl-rank-fill, .tl-btn, .tl-seg-btn, .tl-tab {
    animation: none;
    transition: none;
  }
}
    `;

    const sourceKeys = { chat: 'sourceChat', subagent: 'sourceSubagent', compaction: 'sourceCompaction', title: 'sourceTitle', other: 'sourceOther' };
    const statusKeys = { success: 'statusSuccess', error: 'statusError', aborted: 'statusAborted', incomplete: 'statusIncomplete' };
    const usageKeys = { reported: 'usageReported', unverified: 'usageUnverified', missing: 'usageMissing' };
    const EMPTY_DRAFT = { range: 'today', search: '', model: '', sessionId: '', source: '', status: '' };
    const INITIAL_FILTERS = { ...EMPTY_DRAFT, range: 'today', groupByRoot: true, provider: '', rootSessionId: '' };

    function reportedTotal(summary) {
      if (!summary) return null;
      if (summary.requests > 0 && summary.reportedRequests === summary.missingTotalRequests) return null;
      return summary.totalTokens;
    }

    function reportedField(summary, key) {
      if (!summary) return null;
      if (summary.requests > 0 && summary.reportedRequests === 0) return null;
      return summary[key];
    }

    function liveErrorState(readyState) {
      return readyState === 2 ? 'unavailable' : 'retrying'; // EventSource.CLOSED = 2.
    }

    function hasAdvancedFilters(filters) {
      return Boolean(filters.sessionId);
    }

    function formatDuration(ms) {
      if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return null;
      if (ms < 999.5) return `${Math.round(ms)} ms`;
      if (ms < 59950) return `${(ms / 1000).toFixed(ms < 9995 ? 2 : 1)} s`;
      const totalSecs = Math.round(ms / 1000);
      const mins = Math.floor(totalSecs / 60);
      const secs = totalSecs % 60;
      return `${mins}m ${secs}s`;
    }

    function formatShortDay(record) {
      if (typeof record?.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.day)) {
        return record.day.slice(5);
      }
      if (typeof record?.endTime === 'number' && Number.isFinite(record.endTime)) {
        return new Date(record.endTime + 8 * 3600000).toISOString().slice(5, 10);
      }
      return '';
    }

    function durationSpeed(ms) {
      if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return 'none';
      if (ms < 5000) return 'fast';
      if (ms < 15000) return 'mid';
      return 'slow';
    }

    function sharePercent(part, whole) {
      if (typeof part !== 'number' || typeof whole !== 'number' || whole <= 0 || part <= 0) return 0;
      return Math.min(100, Math.round((part / whole) * 1000) / 10);
    }

    function queryParams(filters, cursor) {
      const params = new URLSearchParams();
      params.set('range', filters.range);
      params.set('groupByRoot', String(filters.groupByRoot));
      for (const key of ['provider', 'model', 'source', 'status', 'sessionId', 'rootSessionId', 'search']) {
        if (filters[key]) params.set(key, filters[key]);
      }
      if (cursor) params.set('cursor', cursor);
      return params;
    }

    function cleanupBeforeDay(days) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      const part = type => parts.find(value => value.type === type).value;
      return new Date(Date.UTC(Number(part('year')), Number(part('month')) - 1,
        Number(part('day')) - (days - 1))).toISOString().slice(0, 10);
    }

    function svgIcon(paths, className = 'tl-icon') {
      return h('svg', {
        className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true
      }, ...paths.map((d, index) => h('path', { key: index, d })));
    }

    function NavIcon({ size = 20, active = false }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
        'aria-hidden': true, focusable: false,
        style: { color: `var(--dsw-alias-${active ? 'brand-primary' : 'label-primary'})` }
      }, h('rect', { x: 4, y: 3, width: 16, height: 18, rx: 2 }),
      h('path', { d: 'M8 8h8M8 12h3M8 16h3M15 12v4m3-6v6' }));
    }

    function createPage(ctx) {
      const subscribeLocale = callback => ctx.locale.subscribe(callback);
      const getLocale = () => ctx.locale.getSnapshot();
      const translate = ctx.locale.bind(NS);

      return function TokenLogPage() {
        const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);
        const t = translate;
        const language = locale.active;
        const { numberFormat, compactFormat, percentFormat, timeFormat, clockFormat } = useMemo(() => ({
          numberFormat: new Intl.NumberFormat(language, { maximumFractionDigits: 2 }),
          compactFormat: new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 1 }),
          percentFormat: new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 }),
          timeFormat: new Intl.DateTimeFormat(language, {
            timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
          }),
          clockFormat: new Intl.DateTimeFormat(language, {
            timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
          })
        }), [language]);
        const num = value => typeof value === 'number' && Number.isFinite(value) ? numberFormat.format(value) : t('unknown');
        const compactNum = value => typeof value === 'number' && Number.isFinite(value)
          ? (value >= 10000 ? compactFormat.format(value) : numberFormat.format(value)) : t('unknown');
        const cellNum = value => typeof value === 'number' && Number.isFinite(value) ? numberFormat.format(value) : '—';
        const text = value => value === null || value === undefined || value === '' ? t('unknown') : String(value);
        const time = value => typeof value === 'number' && Number.isFinite(value) ? timeFormat.format(new Date(value)) : t('unknown');
        const source = value => sourceKeys[value] ? t(sourceKeys[value]) : t('unknown');
        const status = value => statusKeys[value] ? t(statusKeys[value]) : t('unknown');
        const confidence = value => usageKeys[value] ? t(usageKeys[value]) : t('unknown');
        const millis = value => typeof value === 'number' && Number.isFinite(value) ? t('milliseconds', { value: num(value) }) : t('unknown');

        const [filters, setFilters] = useState(INITIAL_FILTERS);
        const [draft, setDraft] = useState(EMPTY_DRAFT);
        const [advancedOpen, setAdvancedOpen] = useState(false);
        const [pagination, setPagination] = useState({ cursors: [null], index: 0, base: 0 });
        const [view, setView] = useState('requests');
        const [selectedRecordKey, setSelectedRecordKey] = useState(null);
        const [manageOpen, setManageOpen] = useState(false);
        const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
        const [visibilityEpoch, setVisibilityEpoch] = useState(0);
        const [live, setLive] = useState('connecting');
        const [refresh, setRefresh] = useState(0);
        const [result, setResult] = useState(null);
        const [loading, setLoading] = useState(false);
        const [loadError, setLoadError] = useState(null);
        const [notice, setNotice] = useState(null);
        const [cleanupMode, setCleanupMode] = useState('days');
        const [cleanupDays, setCleanupDays] = useState('30');
        const [confirmation, setConfirmation] = useState(null);
        const [acknowledged, setAcknowledged] = useState(false);
        const [pruning, setPruning] = useState(false);
        const [cleanupError, setCleanupError] = useState(null);
        const [cleanupResult, setCleanupResult] = useState(null);
        const [cleanupNeedsRefresh, setCleanupNeedsRefresh] = useState(false);

        const mounted = useRef(false);
        const visibleRef = useRef(visible);
        visibleRef.current = visible;
        const fetching = useRef(false);
        const sequence = useRef(0);
        const invalidation = useRef({ timer: null, pending: false, pendingRevision: -1, lastFetch: 0 });
        const snapshotController = useRef(null);
        const eventSource = useRef(null);
        const cursorInvalid = useRef(false);
        const cleanupFailureSequence = useRef(0);
        const pruneController = useRef(null);
        const pruningRef = useRef(false);
        const exportMenuRef = useRef(null);
        const drawerCloseRef = useRef(null);
        const drawerRef = useRef(null);
        const rootRef = useRef(null);
        const lastFocusRef = useRef(null);
        const wasDrawerOpenRef = useRef(false);
        const scrollRef = useRef(null);
        const lastRevisionRef = useRef(null);
        const sseDisconnectedRef = useRef(false);
        const cursor = pagination.cursors[pagination.index];
        const pageNumber = pagination.base + pagination.index + 1;
        const filterKey = queryParams(filters).toString();
        const requestKey = queryParams(filters, cursor).toString();
        const snapshot = result?.filterKey === filterKey ? result.value : null;
        const currentPage = snapshot && result.requestKey === requestKey ? snapshot.page : null;
        const pageItems = currentPage?.items.slice(0, 50) || [];
        const selectedRecord = selectedRecordKey
          ? pageItems.find((record, index) => (record.id || `${pageNumber}-${index}`) === selectedRecordKey) || null
          : null;
        const drawerOpen = Boolean(selectedRecord || manageOpen);

        const invalidate = useCallback((revision = Infinity) => {
          const state = invalidation.current;
          if (cursorInvalid.current) { state.pending = false; state.pendingRevision = -1; return; }
          if (typeof revision === 'number' && lastRevisionRef.current !== null && revision <= lastRevisionRef.current) return;
          state.pending = true;
          state.pendingRevision = Math.max(state.pendingRevision, typeof revision === 'number' ? revision : Infinity);
          if (!visibleRef.current || state.timer !== null) return;
          state.timer = setTimeout(() => {
            state.timer = null;
            if (!visibleRef.current || fetching.current || pruningRef.current) return;
            if (lastRevisionRef.current !== null && state.pendingRevision <= lastRevisionRef.current) {
              state.pending = false;
              state.pendingRevision = -1;
              return;
            }
            state.pending = false;
            state.pendingRevision = -1;
            setRefresh(value => value + 1);
          }, Math.max(500, 1000 - (Date.now() - state.lastFetch)));
        }, []);

        useEffect(() => {
          mounted.current = true;
          return () => {
            mounted.current = false;
            pruneController.current?.abort();
          };
        }, []);

        useEffect(() => {
          const onKeyDown = event => {
            if (event.defaultPrevented || event.isComposing) return;
            if (event.key === 'Escape') {
              if (exportMenuRef.current?.open) {
                exportMenuRef.current.open = false;
                exportMenuRef.current.querySelector('summary')?.focus?.();
                return;
              }
              if (manageOpen) {
                setManageOpen(false);
              } else if (selectedRecord) {
                setSelectedRecordKey(null);
              }
              return;
            }
            if (event.key === 'Tab' && drawerOpen && drawerRef.current) {
              const active = document.activeElement;
              // Only cycle focus when focus is inside this plugin panel so host sidebar navigation stays intact.
              if (active && rootRef.current && !rootRef.current.contains(active)) return;
              const focusable = [...drawerRef.current.querySelectorAll(
                'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
              )].filter(node => node.offsetParent !== null);
              if (!focusable.length) return;
              const first = focusable[0];
              const last = focusable[focusable.length - 1];
              if (event.shiftKey) {
                if (active === first || !drawerRef.current.contains(active)) {
                  event.preventDefault();
                  last.focus();
                }
              } else if (active === last || !drawerRef.current.contains(active)) {
                event.preventDefault();
                first.focus();
              }
            }
          };
          const onPointerDown = event => {
            if (exportMenuRef.current?.open && !exportMenuRef.current.contains(event.target)) {
              exportMenuRef.current.open = false;
            }
          };
          document.addEventListener('keydown', onKeyDown);
          document.addEventListener('pointerdown', onPointerDown);
          return () => {
            document.removeEventListener('keydown', onKeyDown);
            document.removeEventListener('pointerdown', onPointerDown);
          };
        }, [selectedRecord, manageOpen, drawerOpen]);

        useEffect(() => {
          if (scrollRef.current) scrollRef.current.inert = drawerOpen;
          if (drawerOpen) {
            drawerCloseRef.current?.focus?.();
          } else if (wasDrawerOpenRef.current) {
            const target = lastFocusRef.current;
            lastFocusRef.current = null;
            if (target?.isConnected) target.focus?.();
          }
          wasDrawerOpenRef.current = drawerOpen;
          return () => {
            if (scrollRef.current) scrollRef.current.inert = false;
          };
        }, [drawerOpen]);

        useEffect(() => {
          const onVisibility = () => {
            const isVisible = document.visibilityState !== 'hidden';
            visibleRef.current = isVisible;
            setVisible(isVisible);
            setVisibilityEpoch(value => value + 1);
            if (!isVisible) {
              snapshotController.current?.abort();
              pruneController.current?.abort();
              eventSource.current?.close();
              const state = invalidation.current;
              if (state.timer !== null) clearTimeout(state.timer);
              state.timer = null;
              state.pending = false;
            }
          };
          document.addEventListener('visibilitychange', onVisibility);
          return () => document.removeEventListener('visibilitychange', onVisibility);
        }, []);

        useEffect(() => {
          if (!visible) return;
          const controller = new AbortController();
          snapshotController.current = controller;
          const id = ++sequence.current;
          cursorInvalid.current = false;
          fetching.current = true;
          invalidation.current.lastFetch = Date.now();
          setLoading(true);
          setLoadError(null);
          (async () => {
            try {
              const response = await fetch(`${API}/snapshot?${requestKey}`, {
                signal: controller.signal, credentials: 'same-origin', cache: 'no-store'
              });
              if (!response.ok) {
                const problem = new Error();
                problem.status = response.status;
                try { problem.detail = (await response.json()).error; } catch { /* non-JSON failure */ }
                throw problem;
              }
              const value = await response.json();
              if (!value || !value.summary || !Array.isArray(value.page?.items) ||
                  !Array.isArray(value.models) || !Array.isArray(value.sessions)) throw new Error('Invalid snapshot');
              if (controller.signal.aborted || id !== sequence.current) return;
              const rev = typeof value.health?.revision === 'number' ? value.health.revision : null;
              lastRevisionRef.current = rev;
              if (rev !== null && invalidation.current.pending && invalidation.current.pendingRevision <= rev) {
                invalidation.current.pending = false;
                invalidation.current.pendingRevision = -1;
              }
              setResult({ value, filterKey, requestKey, time: Date.now() });
              const pageIds = new Set(value.page.items.slice(0, 50).map((record, index) => record.id || `${pageNumber}-${index}`));
              setSelectedRecordKey(previous => previous && pageIds.has(previous) ? previous : null);
              if (id > cleanupFailureSequence.current) setCleanupNeedsRefresh(false);
            } catch (error) {
              if (controller.signal.aborted || id !== sequence.current) return;
              if (error.status === 409) cursorInvalid.current = true;
              setLoadError({ status: error.status || 0, detail: error.detail || null,
                key: error.status === 409 ? 'cursorError' : error.status === 401 || error.status === 403 ? 'authError' :
                  error.status === 429 ? 'busyError' : error instanceof TypeError ? 'offlineError' : 'loadError' });
            } finally {
              if (id === sequence.current && !controller.signal.aborted) {
                fetching.current = false;
                setLoading(false);
                if (invalidation.current.pending) invalidate();
              }
            }
          })();
          return () => {
            controller.abort();
            if (snapshotController.current === controller) snapshotController.current = null;
            if (id === sequence.current) {
              sequence.current++;
              fetching.current = false;
            }
          };
        }, [requestKey, filterKey, pageNumber, refresh, visible, visibilityEpoch, invalidate]);

        useEffect(() => {
          if (!visible) {
            setLive('paused');
            setLoading(false);
            return;
          }
          let events;
          let disposed = false;
          setLive('connecting');
          try {
            events = new EventSource(`${API}/events`, { withCredentials: true });
            eventSource.current = events;
            events.onopen = () => {
              if (disposed || !visibleRef.current) return;
              setLive('connected');
              if (sseDisconnectedRef.current) {
                sseDisconnectedRef.current = false;
                invalidate();
              }
            };
            events.addEventListener('change', event => {
              if (disposed || !visibleRef.current) return;
              let revision = Infinity;
              try {
                const payload = event?.data ? JSON.parse(event.data) : null;
                if (typeof payload?.revision === 'number') {
                  revision = payload.revision;
                  if (lastRevisionRef.current !== null && revision <= lastRevisionRef.current) return;
                }
              } catch { /* fallback to refresh */ }
              invalidate(revision);
            });
            events.onerror = () => {
              if (!disposed && visibleRef.current) {
                sseDisconnectedRef.current = true;
                setLive(liveErrorState(events.readyState));
              }
            };
          } catch {
            setLive('unavailable');
          }
          return () => {
            disposed = true;
            events?.close();
            if (eventSource.current === events) eventSource.current = null;
            const state = invalidation.current;
            if (state.timer !== null) clearTimeout(state.timer);
            state.timer = null;
            state.pending = false;
          };
        }, [visible, visibilityEpoch, invalidate]);

        function firstPage() {
          cursorInvalid.current = false;
          setPagination({ cursors: [null], index: 0, base: 0 });
          setSelectedRecordKey(null);
          setRefresh(value => value + 1);
        }

        function openRecordDrawer(key, focusTarget = null) {
          if (selectedRecordKey === key) {
            setSelectedRecordKey(null);
            return;
          }
          if (!drawerOpen) {
            lastFocusRef.current = focusTarget || document.activeElement;
          }
          setManageOpen(false);
          setSelectedRecordKey(key);
        }

        function openManageDrawer() {
          if (!drawerOpen) lastFocusRef.current = document.activeElement;
          setSelectedRecordKey(null);
          setManageOpen(true);
        }

        function closeDrawers() {
          setSelectedRecordKey(null);
          setManageOpen(false);
        }

        function updateFilters(next, showRequests = false, preserveDraft = false) {
          setFilters(next);
          setAdvancedOpen(previous => hasAdvancedFilters(next) ? true : previous);
          if (!preserveDraft) {
            setDraft(Object.fromEntries(Object.keys(EMPTY_DRAFT).map(key => [key, next[key] || ''])));
          } else {
            setDraft(previous => ({ ...previous, range: next.range }));
          }
          setPagination({ cursors: [null], index: 0, base: 0 });
          setSelectedRecordKey(null);
          if (showRequests) setView('requests');
        }

        function submitFilters(event) {
          event.preventDefault();
          const clean = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()]));
          updateFilters({ ...filters, ...clean,
            rootSessionId: clean.sessionId ? '' : filters.rootSessionId,
            provider: clean.model === filters.model ? filters.provider : '' });
        }

        function resetFilters() {
          setAdvancedOpen(false);
          updateFilters({ ...INITIAL_FILTERS, range: filters.range, groupByRoot: filters.groupByRoot });
        }

        function workspaceService() {
          return ctx.get('uiWorkspace');
        }

        function openSession(id) {
          const service = workspaceService();
          if (typeof service?.openSession !== 'function') { setNotice('sessionNavigationUnavailable'); return; }
          try { service.openSession(id); } catch { setNotice('sessionNavigationUnavailable'); }
        }

        async function copySession(id) {
          try {
            await navigator.clipboard.writeText(id);
            if (mounted.current) setNotice('copySucceeded');
          } catch { if (mounted.current) setNotice('copyFailed'); }
        }

        function sessionActions(id) {
          if (!id) return null;
          return h('div', { className: 'tl-drawer-actions' },
            typeof workspaceService()?.openSession === 'function'
              ? h('button', { type: 'button', className: 'tl-link', onClick: () => openSession(id),
                'aria-label': `${t('openSession')}: ${id}` }, t('openSession')) : null,
            h('button', { type: 'button', className: 'tl-link', onClick: () => copySession(id),
              'aria-label': `${t('copySessionId')}: ${id}` }, t('copySessionId')));
        }

        function reviewCleanup(event) {
          event.preventDefault();
          setCleanupError(null);
          setCleanupResult(null);
          setAcknowledged(false);
          if (cleanupMode === 'all') { setConfirmation({ all: true }); return; }
          const days = Number(cleanupDays);
          if (!/^\d+$/.test(cleanupDays) || !Number.isSafeInteger(days) || days < 1 || days > 36500) {
            setConfirmation(null);
            setCleanupError({ key: 'cleanupInvalid' });
            return;
          }
          setConfirmation({ days, beforeDay: cleanupBeforeDay(days) });
        }

        async function deleteLogs() {
          if (!confirmation || !acknowledged || pruningRef.current || cleanupNeedsRefresh) return;
          const target = confirmation;
          if (!target.all && target.beforeDay !== cleanupBeforeDay(target.days)) {
            setConfirmation({ ...target, beforeDay: cleanupBeforeDay(target.days) });
            setAcknowledged(false);
            setCleanupError({ key: 'cleanupDateChanged' });
            return;
          }
          const controller = new AbortController();
          pruneController.current = controller;
          pruningRef.current = true;
          setPruning(true);
          setCleanupError(null);
          setCleanupResult(null);
          try {
            const response = await fetch(`${API}/prune`, {
              method: 'POST', credentials: 'same-origin', signal: controller.signal,
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(target.all ? { all: true, confirm: 'DELETE' } : { days: target.days, beforeDay: target.beforeDay, confirm: 'DELETE' })
            });
            if (!response.ok) {
              const error = new Error();
              error.status = response.status;
              try { error.detail = (await response.json()).error; } catch { /* non-JSON failure */ }
              throw error;
            }
            const value = await response.json();
            if (!Number.isInteger(value.removedDays)) throw new Error('Invalid cleanup response');
            if (!mounted.current) return;
            setCleanupResult(value);
            setConfirmation(null);
            setAcknowledged(false);
            firstPage();
          } catch (error) {
            if (!mounted.current) return;
            cleanupFailureSequence.current = sequence.current;
            if (error.status === 409 && !target.all) setConfirmation({ ...target, beforeDay: cleanupBeforeDay(target.days) });
            setCleanupError({ key: controller.signal.aborted ? 'cleanupInterrupted' : error.status === 409 ? 'cleanupDateChanged' : 'cleanupFailed',
              status: error.status || 0, detail: error.detail || null });
            setCleanupNeedsRefresh(true);
            setAcknowledged(false);
          } finally {
            pruningRef.current = false;
            pruneController.current = null;
            if (mounted.current) {
              setPruning(false);
              if (invalidation.current.pending) invalidate();
            }
          }
        }

        function kvGrid(entries) {
          return h('dl', { className: 'tl-kv-grid' }, entries.map(([key, value, opts = {}]) =>
            h('div', { key, className: `tl-kv-item${opts.wide ? ' tl-kv-wide' : ''}` },
              h('dt', null, t(key)),
              h('dd', { className: opts.mono ? 'tl-kv-mono' : undefined }, value))));
        }

        function technicalDetails(error) {
          if (!error?.status && !error?.detail) return null;
          return h('details', { style: { marginTop: 4 } }, h('summary', null, t('errorDetails')),
            h('pre', null, [error.status ? `HTTP ${error.status}` : '', error.detail ? String(error.detail) : ''].filter(Boolean).join('\n')));
        }

        function statusTone(value) {
          if (value === 'success') return 'success';
          if (value === 'error') return 'error';
          if (value === 'aborted' || value === 'incomplete') return 'warn';
          return 'neutral';
        }

        const summary = snapshot?.summary;
        const health = snapshot?.health;
        const healthIssue = health && (health.droppedRecords > 0 || health.writeErrors > 0 || health.lastError);

        function renderKpiBlocks() {
          const hasSummary = Boolean(summary);
          const fmtMetric = (value, compact = false) => {
            if (!hasSummary) return '—';
            return compact ? compactNum(value) : num(value);
          };
          const totalVal = reportedTotal(summary);
          const repInput = reportedField(summary, 'inputTokens');
          const repCacheRead = reportedField(summary, 'cacheReadTokens');
          const repCacheWrite = reportedField(summary, 'cacheWriteTokens');
          const repOutput = reportedField(summary, 'outputTokens');
          const inputVal = typeof repInput === 'number' ? repInput : 0;
          const cacheReadVal = typeof repCacheRead === 'number' ? repCacheRead : 0;
          const cacheWriteVal = typeof repCacheWrite === 'number' ? repCacheWrite : 0;
          const outputVal = typeof repOutput === 'number' ? repOutput : 0;
          const partsSum = inputVal + cacheReadVal + cacheWriteVal + outputVal;
          const isPartial = Boolean(summary && (summary.unknownUsageRequests > 0 || summary.missingTotalRequests > 0));

          const reqTotal = summary?.requests || 0;
          const reqReported = summary?.reportedRequests || 0;
          const reqUnknown = summary?.unknownUsageRequests || 0;
          const hitRate = typeof summary?.cacheHitRate === 'number' && Number.isFinite(summary.cacheHitRate) ? summary.cacheHitRate : null;
          const reasoningVal = summary && (summary.reasoningTokens > 0 || summary.requests === 0) ? summary.reasoningTokens : null;
          const outputSharePct = sharePercent(outputVal, partsSum);

          return h('section', { className: 'tl-kpi-grid', 'aria-label': t('reportedTotals') },
            // KPI 1: Total Tokens
            h('div', { className: 'tl-block tl-kpi-card', title: `${t('total')}: ${fmtMetric(totalVal)} · ${t('reportedOnly')}` },
              h('div', { className: 'tl-kpi-head' },
                h('span', { className: 'tl-kpi-title' }, t('total')),
                isPartial ? h('span', { className: 'tl-source-tag', title: t('reportedOnly') }, t('reportedSubtotalShort'))
                  : h('span', { className: 'tl-kpi-ico', 'data-tone': 'accent' },
                    svgIcon(['M12 2 2 7l10 5 10-5-10-5Z', 'M2 17l10 5 10-5', 'M2 12l10 5 10-5']))),
              h('div', { className: 'tl-kpi-val' }, fmtMetric(totalVal, true)),
              h('div', { className: 'tl-bar-track', 'aria-hidden': true },
                h('div', { className: 'tl-bar-seg tl-bar-seg-accent', style: { width: `${sharePercent(inputVal, partsSum)}%` } }),
                h('div', { className: 'tl-bar-seg tl-bar-seg-success', style: { width: `${sharePercent(cacheReadVal, partsSum)}%` } }),
                h('div', { className: 'tl-bar-seg tl-bar-seg-warn', style: { width: `${sharePercent(cacheWriteVal, partsSum)}%` } }),
                h('div', { className: 'tl-bar-seg tl-bar-seg-purple', style: { width: `${sharePercent(outputVal, partsSum)}%` } })),
              h('div', { className: 'tl-kpi-foot' },
                h('span', { className: 'tl-kpi-legend' }, h('span', { className: 'tl-dot', style: { background: 'var(--tl-accent)' } }), `${t('uncachedInput')} ${fmtMetric(repInput, true)}`),
                h('span', { className: 'tl-kpi-legend' }, h('span', { className: 'tl-dot', style: { background: 'var(--tl-purple)' } }), `${t('output')} ${fmtMetric(repOutput, true)}`))),

            // KPI 2: Model Requests
            h('div', { className: 'tl-block tl-kpi-card', title: summary ? `${t('modelRequests')}: ${num(summary.requests)} · ${t('coverageShort', { reported: num(reqReported), unknown: num(reqUnknown) })}` : undefined },
              h('div', { className: 'tl-kpi-head' },
                h('span', { className: 'tl-kpi-title' }, t('modelRequests')),
                h('span', { className: 'tl-kpi-ico' },
                  svgIcon(['M22 12h-4l-3 9L9 3l-3 9H2']))),
              h('div', { className: 'tl-kpi-val' }, fmtMetric(summary?.requests, true)),
              h('div', { className: 'tl-bar-track', 'aria-hidden': true },
                h('div', { className: 'tl-bar-seg tl-bar-seg-success', style: { width: `${sharePercent(reqReported, reqTotal)}%` } }),
                h('div', { className: 'tl-bar-seg tl-bar-seg-muted', style: { width: `${sharePercent(reqUnknown, reqTotal)}%` } })),
              h('div', { className: 'tl-kpi-foot' },
                h('span', null, `${t('reportedShort')} ${fmtMetric(summary?.reportedRequests)}`),
                h('span', null, `${t('unknown')} ${fmtMetric(summary?.unknownUsageRequests)}`))),

            // KPI 3: Cache Hit Rate
            h('div', { className: 'tl-block tl-kpi-card', title: t('cacheHitHelp') },
              h('div', { className: 'tl-kpi-head' },
                h('span', { className: 'tl-kpi-title' }, t('cacheHitRate')),
                h('span', { className: 'tl-kpi-ico', 'data-tone': 'success' },
                  svgIcon(['M13 2 3 14h9l-1 8 10-12h-9l1-8Z']))),
              h('div', { className: 'tl-kpi-val' }, hitRate !== null ? percentFormat.format(hitRate) : '—'),
              h('div', { className: 'tl-bar-track', 'aria-hidden': true },
                h('div', { className: 'tl-bar-seg tl-bar-seg-success', style: { width: `${hitRate !== null ? Math.min(100, Math.round(hitRate * 1000) / 10) : 0}%` } })),
              h('div', { className: 'tl-kpi-foot' },
                h('span', null, `${t('cacheRead')} ${fmtMetric(repCacheRead, true)}`),
                h('span', null, `${t('cacheWrite')} ${fmtMetric(repCacheWrite, true)}`))),

            // KPI 4: Output & Separate Reasoning
            h('div', { className: 'tl-block tl-kpi-card', title: t('reasoningHelp') },
              h('div', { className: 'tl-kpi-head' },
                h('span', { className: 'tl-kpi-title' }, t('outputAndReasoning')),
                h('span', { className: 'tl-kpi-ico', 'data-tone': 'purple' },
                  svgIcon(['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z']))),
              h('div', { className: 'tl-kpi-val' }, fmtMetric(repOutput, true)),
              h('div', { className: 'tl-bar-track', 'aria-hidden': true },
                h('div', { className: 'tl-bar-seg tl-bar-seg-purple', style: { width: `${outputSharePct}%` } })),
              h('div', { className: 'tl-kpi-foot' },
                h('span', null, `${t('reasoning')} ${fmtMetric(reasoningVal, true)}`),
                h('span', null, partsSum > 0 ? t('outputShare', { pct: outputSharePct }) : '—'))));
        }

        function renderInsightBlocks() {
          if (summary && summary.requests === 0) return null;
          const topModels = [...(snapshot?.models || [])]
            .sort((a, b) => (reportedTotal(b) ?? -1) - (reportedTotal(a) ?? -1) || (b.requests || 0) - (a.requests || 0))
            .slice(0, 4);
          const maxModelTokens = topModels.reduce((max, item) => {
            const total = reportedTotal(item);
            return typeof total === 'number' && total > max ? total : max;
          }, 0);

          const repInput = reportedField(summary, 'inputTokens');
          const repCacheRead = reportedField(summary, 'cacheReadTokens');
          const repCacheWrite = reportedField(summary, 'cacheWriteTokens');
          const repOutput = reportedField(summary, 'outputTokens');
          const inputVal = typeof repInput === 'number' ? repInput : 0;
          const cacheReadVal = typeof repCacheRead === 'number' ? repCacheRead : 0;
          const cacheWriteVal = typeof repCacheWrite === 'number' ? repCacheWrite : 0;
          const outputVal = typeof repOutput === 'number' ? repOutput : 0;
          const breakdownTotal = inputVal + cacheReadVal + cacheWriteVal + outputVal;
          const totalReportedVal = reportedTotal(summary);
          const reasoningVal = summary && (summary.reasoningTokens > 0 || summary.requests === 0) ? summary.reasoningTokens : null;

          const breakdownRows = [
            { key: 'uncachedInput', value: inputVal, color: 'var(--tl-accent)' },
            { key: 'cacheRead', value: cacheReadVal, color: 'var(--tl-success)' },
            { key: 'cacheWrite', value: cacheWriteVal, color: 'var(--tl-warn)' },
            { key: 'output', value: outputVal, color: 'var(--tl-purple)' }
          ];

          return h('section', { className: 'tl-insight-grid', 'aria-label': t('topModelsTitle') },
            // Left Block: Top Models
            h('div', { className: 'tl-block tl-insight-card' },
              h('div', { className: 'tl-sec-head' },
                h('h2', { className: 'tl-sec-title' }, t('topModelsTitle')),
                h('button', { type: 'button', className: 'tl-link', onClick: () => setView('models') }, t('viewAllModels'))),
              !snapshot ? (loading ? renderLoading() : h('p', { className: 'tl-empty-compact' }, t('snapshotUnavailable')))
                : !topModels.length
                ? h('p', { className: 'tl-empty-compact' }, t('noReportedUsage'))
                : h('div', { className: 'tl-rank-list' }, topModels.map((item, index) => {
                  const total = reportedTotal(item);
                  const pct = maxModelTokens > 0 && typeof total === 'number' && total > 0
                    ? Math.max(2, Math.round((total / maxModelTokens) * 100))
                    : 0;
                  const activeModel = Boolean(item.model && filters.model === item.model && (filters.provider || '') === (item.provider || ''));
                  const content = [
                    h('div', { key: 'row', className: 'tl-rank-row' },
                      h('div', { className: 'tl-rank-name-wrap' },
                        h('span', { className: 'tl-rank-name', title: text(item.model) }, text(item.model)),
                        item.provider ? h('span', { className: 'tl-sub' }, item.provider) : null),
                      h('span', { className: 'tl-rank-meta' }, `${compactNum(total)} · ${t('callsUnit', { count: num(item.requests) })}`)),
                    h('div', { key: 'bar', className: 'tl-rank-bar', 'aria-hidden': true },
                      h('div', { className: 'tl-rank-fill', style: { width: `${pct}%` } }))
                  ];
                  if (!item.model) {
                    return h('div', { key: `unknown-${index}`, className: 'tl-rank-static' }, ...content);
                  }
                  return h('button', {
                    key: `${item.model}-${item.provider || ''}-${index}`,
                    type: 'button',
                    className: 'tl-rank-item',
                    'data-active': activeModel ? 'true' : undefined,
                    'aria-pressed': activeModel,
                    onClick: () => {
                      updateFilters(activeModel
                        ? { ...filters, model: '', provider: '' }
                        : { ...filters, model: item.model, provider: item.provider || '' }, true);
                    }
                  }, ...content);
                }))),

            // Right Block: Token Breakdown
            h('div', { className: 'tl-block tl-insight-card' },
              h('div', { className: 'tl-sec-head' },
                h('h2', { className: 'tl-sec-title' }, t('tokenBreakdownTitle')),
                h('button', { type: 'button', className: 'tl-link', onClick: openManageDrawer }, t('statisticsDetails'))),
              !snapshot ? (loading ? renderLoading() : h('p', { className: 'tl-empty-compact' }, t('snapshotUnavailable')))
                : breakdownTotal <= 0
                ? h('p', { className: 'tl-empty-compact' }, typeof totalReportedVal === 'number' && totalReportedVal > 0 ? t('breakdownUnavailable') : t('noReportedUsage'))
                : h(React.Fragment, null,
                  h('div', { className: 'tl-break-list' }, breakdownRows.map(row => {
                    const pct = sharePercent(row.value, breakdownTotal);
                    return h('div', { key: row.key, className: 'tl-break-row' },
                      h('div', { className: 'tl-break-top' },
                        h('span', { className: 'tl-break-label' },
                          h('span', { className: 'tl-dot', style: { background: row.color } }),
                          t(row.key)),
                        h('span', { className: 'tl-break-val' }, `${num(row.value)} (${pct}%)`)),
                      h('div', { className: 'tl-rank-bar', 'aria-hidden': true },
                        h('div', { className: 'tl-rank-fill', style: { width: `${pct}%`, background: row.color } })));
                  })),
                  h('div', { className: 'tl-break-note' },
                    h('span', null, `${t('reasoning')}: ${num(reasoningVal)}`),
                    h('span', null, t('reasoningNoteShort'))))));
        }

        function renderRecordDrawer() {
          if (!selectedRecord) return null;
          const usage = selectedRecord.usage || {};
          const timestamp = value => h(React.Fragment, null, time(value),
            typeof value === 'number' ? h('span', { className: 'tl-sub-mono', style: { display: 'block', marginTop: 2 } }, `${t('epochMs')}: ${String(value)}`) : null);
          return h('div', {
            className: 'tl-backdrop',
            role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'tl-record-drawer-title',
            onClick: event => { if (event.target === event.currentTarget) closeDrawers(); }
          },
          h('div', { className: 'tl-drawer', ref: drawerRef },
            h('div', { className: 'tl-drawer-head' },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
                h('h2', { id: 'tl-record-drawer-title', className: 'tl-drawer-title' }, t('requestDetails')),
                h('span', { className: 'tl-badge', 'data-tone': statusTone(selectedRecord.status) },
                  h('span', { className: 'tl-badge-dot', 'aria-hidden': true }), status(selectedRecord.status))),
              h('button', { ref: drawerCloseRef, type: 'button', className: 'tl-btn tl-btn-ghost', onClick: closeDrawers }, t('collapseAction'))),
            h('div', { className: 'tl-drawer-body' },
              h('div', { className: 'tl-drawer-metrics' },
                h('div', { className: 'tl-mini-stat' },
                  h('span', { className: 'tl-mini-stat-k' }, t('total')),
                  h('span', { className: 'tl-mini-stat-v' }, selectedRecord.usageStatus === 'reported' ? compactNum(usage.totalTokens) : '—')),
                h('div', { className: 'tl-mini-stat' },
                  h('span', { className: 'tl-mini-stat-k' }, t('input')),
                  h('span', { className: 'tl-mini-stat-v' }, selectedRecord.usageStatus === 'reported' ? compactNum(usage.inputTokens) : '—')),
                h('div', { className: 'tl-mini-stat' },
                  h('span', { className: 'tl-mini-stat-k' }, t('output')),
                  h('span', { className: 'tl-mini-stat-v' }, selectedRecord.usageStatus === 'reported' ? compactNum(usage.outputTokens) : '—')),
                h('div', { className: 'tl-mini-stat' },
                  h('span', { className: 'tl-mini-stat-k' }, t('colTiming')),
                  h('span', { className: 'tl-mini-stat-v' }, formatDuration(selectedRecord.durationMs) || '—'))),
              h('section', { className: 'tl-block tl-drawer-card' },
                h('h3', { className: 'tl-drawer-sec-title' }, t('sectionOverview')),
                kvGrid([
                  ['model', text(selectedRecord.model), { mono: true }],
                  ['provider', text(selectedRecord.provider)],
                  ['source', source(selectedRecord.source)],
                  ['purpose', text(selectedRecord.purpose)],
                  ['finishReason', text(selectedRecord.finishReason), { mono: true }],
                  ['reasoningEffort', text(selectedRecord.reasoningEffort)],
                  ['startTime', timestamp(selectedRecord.startTime)],
                  ['endTime', timestamp(selectedRecord.endTime)],
                  ['recordId', text(selectedRecord.id), { mono: true, wide: true }],
                  ['session', h(React.Fragment, null,
                    selectedRecord.sessionTitle ? h('div', { style: { fontWeight: 500, marginBottom: 2 } }, selectedRecord.sessionTitle) : null,
                    h('div', { className: 'tl-kv-mono' }, text(selectedRecord.sessionId)),
                    sessionActions(selectedRecord.sessionId)), { wide: true }],
                  ['rootSession', h(React.Fragment, null,
                    h('div', { className: 'tl-kv-mono' }, text(selectedRecord.rootSessionId)),
                    sessionActions(selectedRecord.rootSessionId)), { wide: true }],
                  ['parentSession', text(selectedRecord.parentSessionId), { mono: true }],
                  ['day', `${text(selectedRecord.day)} · v${num(selectedRecord.schema)}`, { mono: true }]
                ])),
              h('section', { className: 'tl-block tl-drawer-card' },
                h('h3', { className: 'tl-drawer-sec-title' }, t('sectionUsage')),
                kvGrid([
                  ['usageStatus', confidence(selectedRecord.usageStatus), { wide: true }],
                  ['total', num(usage.totalTokens), { mono: true }],
                  ['input', num(usage.inputTokens), { mono: true }],
                  ['output', num(usage.outputTokens), { mono: true }],
                  ['cacheRead', num(usage.cacheReadTokens), { mono: true }],
                  ['cacheWrite', num(usage.cacheWriteTokens), { mono: true }],
                  ['reasoning', num(usage.reasoningTokens), { mono: true }]
                ]),
                h('p', { className: 'tl-note' }, t('reasoningHelp'))),
              h('section', { className: 'tl-block tl-drawer-card' },
                h('h3', { className: 'tl-drawer-sec-title' }, t('sectionTiming')),
                kvGrid([
                  ['duration', millis(selectedRecord.durationMs), { mono: true }],
                  ['ttft', millis(selectedRecord.ttftMs), { mono: true }],
                  ['firstText', millis(selectedRecord.firstTextMs), { mono: true }],
                  ['outputRate', typeof selectedRecord.outputTokensPerSecond === 'number' && Number.isFinite(selectedRecord.outputTokensPerSecond)
                    ? t('tokensPerSecond', { value: num(selectedRecord.outputTokensPerSecond) }) : t('unknown'), { mono: true }]
                ])),
              selectedRecord.error ? h('section', { className: 'tl-block tl-drawer-card' },
                h('h3', { className: 'tl-drawer-sec-title' }, t('sectionError')),
                kvGrid([
                  ['errorCode', text(selectedRecord.error.code), { mono: true }],
                  ['errorStatus', text(selectedRecord.error.status), { mono: true }],
                  ['errorMessage', text(selectedRecord.error.message), { wide: true }]
                ])) : null,
              h('section', { className: 'tl-block tl-drawer-card' },
                h('details', null, h('summary', { className: 'tl-note', style: { cursor: 'pointer' } }, t('rawRecord')),
                  h('pre', null, JSON.stringify(selectedRecord, null, 2)))))));
        }

        function renderManageDrawer() {
          if (!manageOpen) return null;
          return h('div', {
            className: 'tl-backdrop',
            role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'tl-manage-drawer-title',
            onClick: event => { if (event.target === event.currentTarget) closeDrawers(); }
          },
          h('div', { className: 'tl-drawer', ref: drawerRef },
            h('div', { className: 'tl-drawer-head' },
              h('h2', { id: 'tl-manage-drawer-title', className: 'tl-drawer-title' }, t('manageTitle')),
              h('button', { ref: drawerCloseRef, type: 'button', className: 'tl-btn tl-btn-ghost', onClick: closeDrawers }, t('collapseAction'))),
            h('div', { className: 'tl-drawer-body' },
              h('section', { className: 'tl-block tl-drawer-card' },
                h('h3', { className: 'tl-drawer-sec-title' }, t('statisticsDetails')),
                h('p', { className: 'tl-note' }, summary ? t('usageCoverage', {
                  reported: num(summary.reportedRequests), unknown: num(summary.unknownUsageRequests),
                  unverified: num(summary.unverifiedUsageRequests), missing: num(summary.missingTotalRequests)
                }) : t('snapshotUnavailable')),
                h('p', { className: 'tl-note' }, t('totalsHelp')),
                h('p', { className: 'tl-note' }, t('cacheHitHelp')),
                h('p', { className: 'tl-note' }, `${t('reasoning')}: ${num(summary && (summary.reasoningTokens > 0 || summary.requests === 0) ? summary.reasoningTokens : null)}`),
                h('p', { className: 'tl-note' }, t('reasoningHelp')),
                h('p', { className: 'tl-note' }, t('coverageHelp'))),
              h('section', { className: 'tl-block tl-drawer-card' },
                h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
                  h('h3', { className: 'tl-drawer-sec-title' }, t('healthTitle')),
                  health ? h('span', { className: 'tl-badge', 'data-tone': healthIssue ? 'warn' : 'success' },
                    h('span', { className: 'tl-badge-dot', 'aria-hidden': true }), t(healthIssue ? 'healthIssue' : 'healthOk')) : null),
                kvGrid([
                  ['pendingRecords', num(health?.pendingRecords), { mono: true }],
                  ['pendingBytes', num(health?.pendingBytes), { mono: true }],
                  ['droppedRecords', num(health?.droppedRecords), { mono: true }],
                  ['writeErrors', num(health?.writeErrors), { mono: true }],
                  ['storedBytes', num(health?.storedBytes), { mono: true }],
                  ['revision', num(health?.revision), { mono: true }],
                  ['lastWrite', time(health?.lastWriteTime), { wide: true }],
                  ['healthLastError', health ? health.lastError ?
                    typeof health.lastError === 'string' ? health.lastError : JSON.stringify(health.lastError) : t('none') : t('unknown'), { wide: true }]
                ]),
                snapshot?.settings ? h('p', { className: 'tl-note' }, snapshot.settings.retentionDays === 0 ? t('retentionForever')
                  : t('retention', { days: num(snapshot.settings.retentionDays) })) : null),
              h('section', { className: 'tl-block tl-drawer-card' },
                h('h3', { className: 'tl-drawer-sec-title' }, t('cleanupTitle')),
                h('p', { className: 'tl-note' }, t('cleanupIntro')),
                h('form', { onSubmit: reviewCleanup, style: { display: 'flex', flexDirection: 'column', gap: 10 } },
                  h('div', { className: 'tl-cleanup-grid' },
                    h('div', { className: 'tl-field' }, h('label', { htmlFor: 'tl-cleanup-mode' }, t('cleanupMode')),
                      h('select', { id: 'tl-cleanup-mode', className: 'tl-select', style: { maxWidth: 'none', width: '100%' }, value: cleanupMode, disabled: pruning,
                        onChange: event => { setCleanupMode(event.target.value); setConfirmation(null); setAcknowledged(false); } },
                        h('option', { value: 'days' }, t('cleanupOlder')), h('option', { value: 'all' }, t('cleanupAll')))),
                    cleanupMode === 'days' ? h('div', { className: 'tl-field' }, h('label', { htmlFor: 'tl-cleanup-days' }, t('cleanupDays')),
                      h('input', { id: 'tl-cleanup-days', className: 'tl-input', type: 'number', min: 1, max: 36500, step: 1,
                        value: cleanupDays, disabled: pruning, required: true, 'aria-describedby': 'tl-cleanup-days-help',
                        onChange: event => { setCleanupDays(event.target.value); setConfirmation(null); setAcknowledged(false); } })) : null),
                  cleanupMode === 'days' ? h('p', { id: 'tl-cleanup-days-help', className: 'tl-note' }, t('cleanupDaysHelp')) : null,
                  h('div', null, h('button', { type: 'submit', className: 'tl-btn', disabled: pruning || cleanupNeedsRefresh }, t('reviewCleanup')))),
                confirmation ? h('section', { className: 'tl-confirm', 'aria-labelledby': 'tl-confirm-heading' },
                  h('h3', { id: 'tl-confirm-heading', style: { fontSize: 13, fontWeight: 600 } }, t('confirmCleanup')),
                  h('p', { className: 'tl-note', style: { color: 'var(--dsw-alias-label-primary)' } },
                    confirmation.all ? t('confirmCleanupAll') : t('confirmCleanupOlder', { day: confirmation.beforeDay })),
                  h('label', { className: 'tl-check', style: { color: 'var(--dsw-alias-label-primary)' } },
                    h('input', { type: 'checkbox', checked: acknowledged, disabled: pruning || cleanupNeedsRefresh,
                      onChange: event => setAcknowledged(event.target.checked) }), t('cleanupAck')),
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
                    h('button', { type: 'button', className: 'tl-btn tl-btn-danger', disabled: !acknowledged || pruning || cleanupNeedsRefresh || !visible,
                      onClick: deleteLogs }, t(pruning ? 'deleting' : 'deleteRecords')),
                    h('button', { type: 'button', className: 'tl-btn', disabled: pruning,
                      onClick: () => { setConfirmation(null); setAcknowledged(false); } }, t('cancel'))),
                  pruning ? h('progress', { className: 'tl-progress', 'aria-label': t('deleting') }) : null) : null,
                cleanupError ? h('div', { className: 'tl-alert tl-alert-error', role: 'alert' }, h('p', null, t(cleanupError.key)),
                  technicalDetails(cleanupError), cleanupNeedsRefresh ? h('div', null, h('button', { type: 'button', className: 'tl-btn', disabled: loading || !visible,
                    onClick: firstPage }, t('refreshBeforeRetry'))) : null) : null,
                cleanupResult ? h('p', { className: 'tl-alert', role: 'status' }, t('cleanupSuccess', {
                  days: num(cleanupResult.removedDays), records: cleanupResult.removedRecords === null || cleanupResult.removedRecords === undefined
                    ? t('cleanupCountUnknown') : num(cleanupResult.removedRecords)
                })) : null))));
        }

        function renderRequests() {
          const rows = pageItems.map((record, index) => {
            const id = `${pageNumber}-${index}`;
            const key = record.id || id;
            const selected = selectedRecordKey === key;
            const usage = record.usageStatus === 'reported' ? record.usage || {} : {};
            const completed = typeof record.endTime === 'number' && Number.isFinite(record.endTime) ? new Date(record.endTime) : null;
            const cacheRead = typeof usage.cacheReadTokens === 'number' && usage.cacheReadTokens > 0 ? usage.cacheReadTokens : 0;
            const cacheWrite = typeof usage.cacheWriteTokens === 'number' && usage.cacheWriteTokens > 0 ? usage.cacheWriteTokens : 0;
            const durText = formatDuration(record.durationMs);
            const ttftText = formatDuration(record.ttftMs);
            const speed = durationSpeed(record.durationMs);
            return h('tr', {
              key, className: 'tl-row-item', 'data-selected': selected ? 'true' : undefined,
              'data-status': record.status === 'error' ? 'error' : undefined,
              onClick: event => {
                if (typeof window !== 'undefined' && window.getSelection?.()?.toString()) return;
                const trigger = event.currentTarget.querySelector?.('.tl-time-btn') || null;
                openRecordDrawer(key, trigger);
              }
            },
            h('td', null, h('button', {
              type: 'button', className: 'tl-time-btn',
              title: completed ? time(record.endTime) : t('requestDetails'),
              'aria-expanded': selected,
              'aria-label': `${t(selected ? 'collapse' : 'expand')}: ${text(record.id)}`,
              onClick: event => { event.stopPropagation(); openRecordDrawer(key, event.currentTarget); }
            }, completed
              ? h(React.Fragment, null,
                h('span', { className: 'tl-time-clock' }, clockFormat.format(completed)),
                h('span', { className: 'tl-sub-mono' }, formatShortDay(record)))
              : h('span', { className: 'tl-sub' }, t('unknown')))),
            h('td', null, h('div', { className: 'tl-cell-stack' },
              record.model ? h('button', {
                type: 'button', className: 'tl-model-pill', title: record.model,
                onClick: event => {
                  event.stopPropagation();
                  updateFilters({ ...filters, model: record.model, provider: record.provider || '' }, true);
                }
              }, record.model) : h('span', { className: 'tl-sub' }, t('unknown')),
              h('span', { className: 'tl-sub', title: text(record.provider) }, text(record.provider)))),
            h('td', null, h('div', { className: 'tl-cell-stack' },
              record.sessionId ? h('button', {
                type: 'button', className: 'tl-session-btn',
                title: `${record.sessionTitle || ''} ${record.sessionId}`,
                onClick: event => {
                  event.stopPropagation();
                  updateFilters({ ...filters, sessionId: record.sessionId, rootSessionId: '' }, true);
                }
              }, record.sessionTitle || record.sessionId) : h('span', { className: 'tl-sub' }, t('unknown')),
              record.sessionId && record.sessionTitle ? h('span', { className: 'tl-sub-mono', title: record.sessionId }, record.sessionId) : null)),
            h('td', null, h('span', { className: 'tl-source-tag' }, source(record.source))),
            h('td', null, h('div', { className: 'tl-cell-stack', style: { alignItems: 'flex-start' } },
              h('span', { className: 'tl-badge', 'data-tone': statusTone(record.status) },
                h('span', { className: 'tl-badge-dot', 'aria-hidden': true }), status(record.status)),
              record.usageStatus !== 'reported' ? h('span', { className: 'tl-sub', title: confidence(record.usageStatus) },
                t(record.usageStatus === 'unverified' ? 'usageUnverifiedShort' : 'usageMissingShort')) : null)),
            h('td', { className: 'tl-num-col' }, h('div', { className: 'tl-cell-stack', style: { alignItems: 'flex-end' } },
              record.usageStatus === 'reported'
                ? h('span', { className: 'tl-tok-main' }, cellNum(usage.inputTokens), h('span', { className: 'tl-tok-sep' }, '/'), cellNum(usage.outputTokens))
                : h('span', { className: 'tl-sub' }, '—'),
              (cacheRead > 0 || cacheWrite > 0) ? h('span', { className: 'tl-sub-mono' },
                [cacheRead > 0 ? `↓${num(cacheRead)}` : '', cacheWrite > 0 ? `↑${num(cacheWrite)}` : ''].filter(Boolean).join(' ')) : null)),
            h('td', { className: 'tl-num-col' },
              h('span', { className: 'tl-tok-total', title: record.usageStatus !== 'reported' ? confidence(record.usageStatus) : undefined },
                record.usageStatus === 'reported' ? cellNum(usage.totalTokens) : '—')),
            h('td', { className: 'tl-num-col' },
              h('div', { className: 'tl-timing-bar' },
                h('div', { className: 'tl-cell-stack', style: { alignItems: 'flex-end' } },
                  h('span', { className: 'tl-tok-main' }, durText || '—'),
                  ttftText ? h('span', { className: 'tl-sub-mono' }, `${t('ttftShort')} ${ttftText}`) : null),
                h('span', { className: 'tl-timing-accent', 'data-speed': speed, 'aria-hidden': true }))));
          });

          return h('section', { className: 'tl-block tl-card', 'aria-label': t('requestLog') },
            h('div', { className: 'tl-card-head' },
              h('span', { className: 'tl-card-head-title' }, t('requestLog')),
              h('span', null, t('logHint'))),
            !currentPage ? loading ? renderLoading()
              : h('p', { className: 'tl-empty' }, t('snapshotUnavailable'))
              : !pageItems.length ? h('p', { className: 'tl-empty' }, t(pageNumber > 1 ? 'emptyPage' : 'emptyLog'))
              : h('div', { className: 'tl-table-wrap', role: 'region', 'aria-label': t('requestLog'), tabIndex: 0 },
                h('table', { className: 'tl-table' },
                  h('thead', null, h('tr', null,
                    h('th', { scope: 'col', style: { width: 92 } }, t('colTime')),
                    h('th', { scope: 'col', style: { width: '22%' } }, t('model')),
                    h('th', { scope: 'col', style: { width: '24%' } }, t('session')),
                    h('th', { scope: 'col', style: { width: 78 } }, t('source')),
                    h('th', { scope: 'col', style: { width: 94 } }, t('status')),
                    h('th', { scope: 'col', className: 'tl-num-col', style: { width: 150 } }, t('colTokens')),
                    h('th', { scope: 'col', className: 'tl-num-col', style: { width: 92 } }, t('total')),
                    h('th', { scope: 'col', className: 'tl-num-col', style: { width: 108 } }, t('colTiming')))),
                  h('tbody', null, rows))),
            h('div', { className: 'tl-footer' },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' } },
                h('span', { className: 'tl-sub-mono', style: { color: 'var(--dsw-alias-label-primary)' } }, t('pageLabel', { page: num(pageNumber) })),
                pageNumber > 1 ? h('span', null, t('pagingHelp')) : null,
                pagination.base > 0 ? h('span', null, t('pagingWindowHelp')) : null),
              h('div', { className: 'tl-footer-actions' },
                h('button', { type: 'button', className: 'tl-btn', disabled: pageNumber === 1 || loading || pruning,
                  onClick: firstPage }, t('firstPage')),
                h('button', { type: 'button', className: 'tl-btn', disabled: pagination.index === 0 || loading || pruning,
                  onClick: () => { setPagination(previous => ({ ...previous, index: previous.index - 1 })); setSelectedRecordKey(null); } }, t('previous')),
                h('button', { type: 'button', className: 'tl-btn', disabled: !currentPage?.hasMore || !currentPage?.nextCursor || loading || pruning,
                  onClick: () => {
                    setPagination(previous => {
                      const cursors = [...previous.cursors.slice(0, previous.index + 1), currentPage.nextCursor];
                      const overflow = Math.max(0, cursors.length - 64);
                      return { cursors: cursors.slice(overflow), index: previous.index + 1 - overflow, base: previous.base + overflow };
                    });
                    setSelectedRecordKey(null);
                  } }, t('next')))));
        }

        function renderGroups() {
          const models = view === 'models';
          const groups = (models ? snapshot?.models : snapshot?.sessions) || [];
          const headers = [models ? 'model' : filters.groupByRoot ? 'rootSession' : 'session', 'requests', 'total', 'input', 'cacheRead', 'cacheWrite', 'output', 'cacheHitRate'];
          return h('section', { className: 'tl-block tl-card', 'aria-label': t(models ? 'modelsHeading' : 'sessionsHeading') },
            h('div', { className: 'tl-card-head' },
              h('span', { className: 'tl-card-head-title' }, t(models ? 'modelsHeading' : 'sessionsHeading')),
              !models ? h('label', { className: 'tl-check', title: t('groupByRootHelp') },
                h('input', { type: 'checkbox', checked: filters.groupByRoot,
                  onChange: event => updateFilters({ ...filters, groupByRoot: event.target.checked }) }),
                t('groupByRoot')) : null),
            snapshot?.groupsTruncated ? h('div', { style: { padding: '8px 16px', borderBottom: '1px solid var(--tl-border-soft)' } },
              h('p', { className: 'tl-note' }, t('groupsTruncated'))) : null,
            !snapshot ? loading ? renderLoading() : h('p', { className: 'tl-empty' }, t('snapshotUnavailable'))
              : !groups.length ? h('p', { className: 'tl-empty' }, t('emptyGroups'))
              : h('div', { className: 'tl-table-wrap', role: 'region', 'aria-label': t(models ? 'modelsHeading' : 'sessionsHeading'), tabIndex: 0 },
                h('table', { className: 'tl-table' },
                  h('thead', null, h('tr', null, headers.map((key, index) =>
                    h('th', { key, scope: 'col', className: index ? 'tl-num-col' : undefined }, t(key))))),
                  h('tbody', null, groups.map((group, index) => {
                    const id = filters.groupByRoot ? group.rootSessionId : group.sessionId;
                    const label = models ? group.model : id ? group.sessionTitle || id : null;
                    const drill = () => {
                      if (!label) return;
                      updateFilters(models ? { ...filters, model: group.model, provider: group.provider || '' }
                        : { ...filters, sessionId: filters.groupByRoot ? '' : id, rootSessionId: filters.groupByRoot ? id : '' }, true);
                    };
                    return h('tr', { key: index, className: label ? 'tl-row-item' : undefined, onClick: label ? () => {
                      if (typeof window !== 'undefined' && window.getSelection?.()?.toString()) return;
                      drill();
                    } : undefined },
                    h('td', null, h('div', { className: 'tl-cell-stack' },
                      label ? h('button', {
                        type: 'button', className: models ? 'tl-model-pill' : 'tl-session-btn', title: label,
                        onClick: event => { event.stopPropagation(); drill(); }
                      }, label)
                        : h('span', { className: 'tl-sub' }, t('unknown')),
                      models
                        ? (group.provider ? h('span', { className: 'tl-sub-mono', title: group.provider }, group.provider) : null)
                        : (id && group.sessionTitle ? h('span', { className: 'tl-sub-mono', title: id }, id) : null),
                      group.unknownUsageRequests > 0 ? h('span', { className: 'tl-sub' }, `${t('unknown')}: ${num(group.unknownUsageRequests)}`) : null,
                      group.missingTotalRequests > 0 ? h('span', { className: 'tl-sub' }, t('groupTotalMissing', { count: num(group.missingTotalRequests) })) : null)),
                    ...['requests', 'totalTokens', 'inputTokens', 'cacheReadTokens', 'cacheWriteTokens', 'outputTokens'].map(key =>
                      h('td', {
                        key, className: 'tl-num-col tl-tok-main',
                        title: key === 'totalTokens' && (group.missingTotalRequests > 0 || group.unknownUsageRequests > 0) ? t('reportedOnly') : undefined
                      }, num(key === 'requests' ? group.requests : key === 'totalTokens' ? reportedTotal(group) : reportedField(group, key)))),
                    h('td', { className: 'tl-num-col tl-tok-main' },
                      typeof group.cacheHitRate === 'number' && Number.isFinite(group.cacheHitRate) ? percentFormat.format(group.cacheHitRate) : '—'));
                  })))));
        }

        function renderLoading() {
          return h('div', { className: 'tl-loading', role: 'status', 'aria-label': t('loadingSnapshot') },
            h('div', { className: 'tl-skeleton', 'aria-hidden': true }),
            h('div', { className: 'tl-skeleton', 'aria-hidden': true }),
            h('div', { className: 'tl-skeleton', 'aria-hidden': true }));
        }

        const liveKeys = { connecting: 'liveConnecting', connected: 'liveConnected', retrying: 'liveRetrying', paused: 'livePaused', unavailable: 'liveUnavailable' };
        const liveShortKeys = { connecting: 'liveShortConnecting', connected: 'liveShortConnected', retrying: 'liveShortRetrying', paused: 'liveShortPaused', unavailable: 'liveShortUnavailable' };
        const exportHref = format => `${API}/export?${queryParams(filters).toString()}&format=${format}`;
        const hasActiveFilter = Boolean(filters.search || filters.model || filters.provider || filters.sessionId || filters.rootSessionId || filters.source || filters.status);

        const activeChips = [
          filters.search ? { key: 'search', label: `${t('search')}: ${filters.search}`, clear: () => updateFilters({ ...filters, search: '' }) } : null,
          filters.provider ? { key: 'provider', label: `${t('provider')}: ${filters.provider}`, clear: () => updateFilters({ ...filters, provider: '' }) } : null,
          filters.rootSessionId ? { key: 'root', label: `${t('rootSession')}: ${filters.rootSessionId}`, clear: () => updateFilters({ ...filters, rootSessionId: '' }) } : null,
          filters.sessionId ? { key: 'session', label: `${t('session')}: ${filters.sessionId}`, clear: () => updateFilters({ ...filters, sessionId: '' }) } : null,
          filters.model ? { key: 'model', label: `${t('model')}: ${filters.model}`, clear: () => updateFilters({ ...filters, model: '', provider: '' }) } : null,
          filters.source ? { key: 'source', label: `${t('source')}: ${source(filters.source)}`, clear: () => updateFilters({ ...filters, source: '' }) } : null,
          filters.status ? { key: 'status', label: `${t('status')}: ${status(filters.status)}`, clear: () => updateFilters({ ...filters, status: '' }) } : null
        ].filter(Boolean);

        const tabCounts = {
          requests: summary ? num(summary.requests) : null,
          models: snapshot?.models ? num(snapshot.models.length) : null,
          sessions: snapshot?.sessions ? num(snapshot.sessions.length) : null
        };

        return h('div', { className: 'tl-root', ref: rootRef, 'aria-busy': loading || pruning },
          h('style', null, CSS),
          h('div', { className: 'tl-scroll', ref: scrollRef },
            h('div', { className: 'tl-container' },
              // Block 1: Header Bar Card
              h('header', { className: 'tl-block tl-header' },
                h('div', { className: 'tl-header-left' },
                  h('span', { className: 'tl-header-badge', 'aria-hidden': true },
                    svgIcon(['M4 4h16v16H4z', 'M8 9h8', 'M8 13h4', 'M8 17h4', 'M15 13v4'])),
                  h('div', { className: 'tl-header-titles' },
                    h('div', { className: 'tl-header-title-row' },
                      h('h1', { className: 'tl-title' }, t('title')),
                      h('span', { className: 'tl-live-pill', 'data-state': live, title: t(liveKeys[live]), role: 'status' },
                        h('span', { className: 'tl-live-dot', 'aria-hidden': true }), t(liveShortKeys[live]))),
                    h('p', { className: 'tl-subtitle' }, t('subtitle')))),
                h('div', { className: 'tl-header-right' },
                  h('div', { className: 'tl-seg', role: 'group', 'aria-label': t('rangeTitle') },
                    ...[['today', 'rangeToday'], ['7d', 'range7d'], ['30d', 'range30d'], ['all', 'rangeAllShort']].map(([range, key]) =>
                      h('button', {
                        key: range, type: 'button', className: 'tl-seg-btn', 'aria-pressed': filters.range === range,
                        title: range === 'all' ? t('rangeAll') : undefined,
                        onClick: () => updateFilters({ ...filters, range }, false, true)
                      }, t(key)))),
                  h('button', {
                    type: 'button', className: 'tl-btn tl-btn-icon', disabled: loading || pruning || !visible,
                    title: t(loading ? 'refreshing' : 'refresh'), 'aria-label': t(loading ? 'refreshing' : 'refresh'),
                    onClick: () => setRefresh(value => value + 1)
                  }, svgIcon(['M21 12a9 9 0 1 1-2.64-6.36', 'M21 3v6h-6'], `tl-icon${loading ? ' tl-spin' : ''}`)),
                  h('details', { className: 'tl-menu', ref: exportMenuRef },
                    h('summary', { className: 'tl-btn' },
                      svgIcon(['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3']),
                      t('exportAction')),
                    h('div', { className: 'tl-menu-pop' },
                      h('a', { className: 'tl-menu-item', href: exportHref('csv'), download: true,
                        onClick: () => { if (exportMenuRef.current) exportMenuRef.current.open = false; } }, t('exportCsv')),
                      h('a', { className: 'tl-menu-item', href: exportHref('jsonl'), download: true,
                        onClick: () => { if (exportMenuRef.current) exportMenuRef.current.open = false; } }, t('exportJsonl')),
                      h('p', { className: 'tl-menu-hint' }, t('exportHelp')))),
                  h('button', {
                    type: 'button', className: `tl-btn${healthIssue ? ' tl-btn-alert' : ''}`,
                    onClick: openManageDrawer,
                    title: healthIssue ? t('healthIssue') : t('manageTitle')
                  }, svgIcon(['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z']),
                  t('manageAction')))),

              // Block 2: Four KPI Cards
              renderKpiBlocks(),

              // Block 3: Two Insight Cards (Top Models + Token Breakdown)
              renderInsightBlocks(),

              // Alerts / Notices
              loadError ? h('div', { className: 'tl-alert tl-alert-error', role: 'alert' },
                h('p', null, t(loadError.key)), snapshot ? h('p', { className: 'tl-note' }, t('staleSnapshot')) : null,
                h('div', null, h('button', { type: 'button', className: 'tl-btn', disabled: loading || !visible,
                  onClick: loadError.status === 409 ? firstPage : () => setRefresh(value => value + 1) }, t(loadError.status === 409 ? 'firstPage' : 'retry'))),
                technicalDetails(loadError)) : null,
              notice ? h('div', { className: 'tl-alert', role: 'status', style: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } },
                h('span', null, t(notice)),
                h('button', { type: 'button', className: 'tl-chip-x', onClick: () => setNotice(null), 'aria-label': t('collapseAction') }, '×')) : null,

              // Block 4: View Tabs + Filter Workspace Card
              h('section', { className: 'tl-block tl-toolbar-card', 'aria-label': t('filters') },
                h('div', { className: 'tl-toolbar-top' },
                  h('div', { className: 'tl-tabs', role: 'group', 'aria-label': t('viewLabel') },
                    ...[['requests', 'viewRequests'], ['models', 'viewModels'], ['sessions', 'viewSessions']].map(([key, label]) =>
                      h('button', { key, type: 'button', className: 'tl-tab', 'aria-pressed': view === key, onClick: () => setView(key) },
                        t(label),
                        tabCounts[key] !== null ? h('span', { className: 'tl-tab-badge' }, tabCounts[key]) : null))),
                  h('div', { className: 'tl-toolbar-meta' },
                    snapshot ? h('span', { className: 'tl-sub-mono' }, t('snapshotAt', { time: time(result.time) })) : null)),
                h('form', { className: 'tl-filter-bar', onSubmit: submitFilters },
                  h('div', { className: 'tl-filter-row' },
                    h('div', { className: 'tl-search-box' },
                      svgIcon(['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M21 21l-4.35-4.35'], 'tl-search-icon'),
                      h('input', {
                        id: 'tl-filter-search', className: 'tl-input tl-search-input', type: 'search',
                        value: draft.search, placeholder: t('searchHint'), 'aria-label': t('search'),
                        maxLength: 128, autoComplete: 'off', spellCheck: false,
                        onChange: event => setDraft(previous => ({ ...previous, search: event.target.value }))
                      })),
                    h('input', {
                      id: 'tl-filter-model', className: 'tl-input tl-model-input', type: 'text',
                      value: draft.model, placeholder: t('allModels'), 'aria-label': t('model'),
                      maxLength: 256, autoComplete: 'off', spellCheck: false,
                      onChange: event => setDraft(previous => ({ ...previous, model: event.target.value }))
                    }),
                    h('select', {
                      id: 'tl-filter-source', className: 'tl-select', value: draft.source, 'aria-label': t('source'),
                      onChange: event => {
                        const value = event.target.value;
                        setDraft(previous => ({ ...previous, source: value }));
                        updateFilters({ ...filters, source: value }, false, true);
                      }
                    }, h('option', { value: '' }, t('allSources')), SOURCES.map(value => h('option', { key: value, value }, source(value)))),
                    h('select', {
                      id: 'tl-filter-status', className: 'tl-select', value: draft.status, 'aria-label': t('status'),
                      onChange: event => {
                        const value = event.target.value;
                        setDraft(previous => ({ ...previous, status: value }));
                        updateFilters({ ...filters, status: value }, false, true);
                      }
                    }, h('option', { value: '' }, t('allStatuses')), STATUSES.map(value => h('option', { key: value, value }, status(value)))),
                    h('div', { className: 'tl-filter-actions' },
                      h('button', {
                        type: 'button', className: 'tl-btn tl-btn-ghost', 'aria-expanded': advancedOpen,
                        onClick: () => setAdvancedOpen(open => !open)
                      }, t('advancedFilters')),
                      hasActiveFilter ? h('button', { type: 'button', className: 'tl-btn tl-btn-ghost', onClick: resetFilters }, t('resetFilters')) : null,
                      h('button', { type: 'submit', className: 'tl-btn tl-btn-primary' }, t('applyFilters')))),
                  advancedOpen ? h('div', { className: 'tl-advanced-box' },
                    h('label', { htmlFor: 'tl-filter-sessionId', className: 'tl-kpi-title' }, t('session')),
                    h('input', {
                      id: 'tl-filter-sessionId', className: 'tl-input tl-session-input', type: 'text',
                      value: draft.sessionId, placeholder: t('sessionHint'), maxLength: 256, autoComplete: 'off', spellCheck: false,
                      onChange: event => setDraft(previous => ({ ...previous, sessionId: event.target.value }))
                    })) : null,
                  activeChips.length > 0 ? h('div', { className: 'tl-chips' }, activeChips.map(chip =>
                    h('span', { key: chip.key, className: 'tl-chip' },
                      h('span', { className: 'tl-chip-text', title: chip.label }, chip.label),
                      h('button', { type: 'button', className: 'tl-chip-x', 'aria-label': `${t('clearFilter')} ${chip.label}`, onClick: chip.clear }, '×')))) : null)),

              // Block 5: Main Data Table Card
              view === 'requests' ? renderRequests() : renderGroups(),

              // Minimal Footnote
              h('footer', { className: 'tl-footnote' },
                h('span', null, `${t('timeZone')}${filters.range === 'all' ? ` · ${t('rangeAllHelp')}` : ''}`),
                h('button', { type: 'button', className: 'tl-link', onClick: openManageDrawer },
                  `${t('statisticsDetails')} · ${t('healthTitle')} (${health ? t(healthIssue ? 'healthIssue' : 'healthOk') : t('unknown')})`)))),
          renderRecordDrawer(),
          renderManageDrawer());
      };
    }

    function apply(ctx) {
      ctx.effect(() => {
        const disposers = Object.entries(DICTIONARIES).map(([language, dictionary]) => ctx.locale.register(NS, language, dictionary));
        return () => disposers.forEach(dispose => dispose());
      });
      const Page = createPage(ctx);
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 58, label: () => t('title') }, NavIcon)));
      ctx.effect(() => ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, Page)));
    }

    return { apply, inject: ['slots', 'locale'] };
  }
});

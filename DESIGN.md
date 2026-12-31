---
name: Token 日志
description: 分块卡片式（Bento）DSH 原生 Token 请求日志与用量观察页
colors:
  primary: "var(--dsw-alias-brand-primary)"
  accent: "var(--dsw-alias-state-business-primary)"
  page: "var(--dsw-alias-bg-base)"
  surface: "var(--dsw-alias-bg-layer-1)"
  surface-hover: "var(--dsw-alias-interactive-bg-hover)"
  text: "var(--dsw-alias-label-primary)"
  text-secondary: "var(--dsw-alias-label-secondary)"
  border: "var(--dsw-alias-border-l2)"
  success: "var(--dsw-alias-state-success-primary)"
  warn: "var(--dsw-alias-state-warn-primary)"
  danger: "var(--dsw-alias-state-error-primary)"
typography:
  kpi:
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.15
  heading:
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.33
  section:
    fontSize: "15px"
    fontWeight: 600
  card-title:
    fontSize: "14px"
    fontWeight: 600
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    fontSize: "13px"
    lineHeight: 1.45
  label:
    fontSize: "12px"
  micro:
    fontSize: "11px"
rounded:
  bar: "2px"
  tag: "5px"
  control: "6px"
  button: "7px"
  segment: "8px"
  popover: "9px"
  card: "10px"
  block: "12px"
  pill: "999px"
spacing:
  tight: "4px"
  compact: "8px"
  field: "12px"
  standard: "16px"
  wide: "24px"
  page: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "var(--dsw-alias-label-primary-foreground)"
    rounded: "{rounded.button}"
    padding: "0 10px"
  button-danger:
    backgroundColor: "color-mix(in srgb, var(--dsw-alias-state-error-primary) 82%, black)"
    textColor: "var(--dsw-alias-label-on-color)"
    rounded: "{rounded.button}"
    padding: "0 10px"
---

# Design System: Token 日志

## Overview

**Creative North Star: "清晰分块的 Bento 卡片式 Token 观察台"**

采用现代控制台的分块卡片视觉架构：微凹页面底布 + 独立圆角抬升卡片区块（12px 圆角、柔和边框与轻投影），按“顶栏控制卡 → 四宫格 KPI 卡片 → 两栏分布洞察卡 → 视图与筛选工作区卡 → 主数据表格卡”的节奏自上而下组织信息；请求详情与存储维护以带卡片分区的右侧滑出抽屉呈现。

**Key Characteristics:**
- 浅色模式（柔和灰底布 + 纯白抬升卡片）与暗色模式（深底布 + Layer-1 卡片 + 下沉槽）均有明确的一块一块空间层次。
- 四枚独立 KPI 卡片带图标、24px 等宽大数字与多段占比微条，两栏洞察卡展示按 Token 消耗排序的模型分布与 Token 构成明细。
- 语义色圆点状态胶囊、等宽模型标签、耗时/首字色条指示，桌面端 8 列紧凑无多余横滚。
- 完整键盘与无障碍支持（原生行触点、`inert` 背景锁定、焦点移入/归还、`prefers-reduced-motion`、DSH 桌面壳顶部安全区）。
- 严格诚实口径：`reportedField` 与 `reportedTotal` 确保全未知/未确认时绝不把分项或总量伪装成 0，独立 reasoning 不重复累加。

## Colors

颜色完全基于 DSH 官方 CSS 变量。浅色模式以 `color-mix(in srgb, var(--dsw-alias-label-primary) 5.5%, var(--dsw-alias-bg-base))` 为页面底布、`--dsw-alias-bg-layer-1` 纯白为卡片表面；暗色模式通过 `body[data-ds-dark-theme] .tl-root` 以 `--dsw-alias-bg-base` 为底布、`--dsw-alias-bg-layer-1` 为卡片表面、更深 `--tl-well-bg` 为分段与 Tab 轨道，防止暗色层级倒置。状态徽章文字在浅/深色下分别按 55% / 76% 混入主文本色以满足对比度要求。

## Typography

系统无衬线字体与系统等宽字体（`ui-monospace`），零外部字体加载。KPI 大号数字 24px/600、页面标题 18px/600、抽屉标题 15px/600、卡片数字 14px/600、正文 13px、控件与等宽数字 12.5px、元数据与徽章 11.5px、次级时间戳与辅助提示 11px。全部数字启用 `font-variant-numeric: tabular-nums`。

## Layout

1. **Block 1 页头控制卡**：左侧图标徽章 + 标题/副标题/实时状态胶囊；右侧分段时间选择器（今天 / 近 7 天 / 近 30 天 / 全部，即时切换并保留文本草稿）、刷新、CSV/JSONL 导出菜单、管理抽屉入口。
2. **Block 2 四宫格 KPI 卡片**：Token 总量（含四段分项条：未缓存输入/缓存读/缓存写/输出 + 部分已报告标识）、模型调用数（已报告 vs 未知进度条）、缓存命中率（命中率条 + 缓存读写量）、输出 Token（独立推理用量 + 占分项比例）。容器宽度 `<= 860px` 折为 2×2，`<= 560px` 折为单列。
3. **Block 3 两栏洞察卡片**（空数据时自动隐藏避免重复空提示）：左卡展示按已报告 Token 降序排列的 Top 4 模型消耗条（点击可筛选/再次点击取消）；右卡展示未缓存输入、缓存读取、缓存写入、输出四项明细条与独立推理说明。
4. **Block 4 视图与筛选工作区卡**：顶部下沉栏提供带数量角标的请求记录 / 按模型 / 按会话 Tab 及快照时间；下方为单行搜索、模型输入、来源/状态即时下拉、更多筛选（会话 ID）、查询/重置与已生效条件芯片（含搜索词）。
5. **Block 5 主数据表格卡 + 卡片式右侧抽屉**：8 列紧凑请求表（最小宽 780px），点击整行或时间按钮滑出 540px 详情抽屉（顶置 4 枚迷你指标卡 + 分块元数据卡 + 原始 JSON 卡）；管理抽屉采用同样卡片分区收纳统计口径、记录健康与二次确认清理。

## Elevation & Depth

浅色与深色模式均通过“凹陷底布 + 抬升卡片 + 轻阴影与描边”形成清晰模块化分块；下拉导出菜单与右侧滑出抽屉在此之上使用柔和遮罩与层级投影。

## Shapes

模块大卡片 12px、浮层菜单/提示框 10px、分段槽/徽章块 9px、按钮/输入框 8px、标签与芯片 6px、来源标签 5px、状态胶囊 999px、色条 2px。

## Components

- **导航**：单一侧栏入口 `token-log` 与匹配主槽位，不修改聊天流或右侧栏。
- **右侧详情抽屉**：按基本信息、Token 用量、耗时与吞吐、错误信息与原始 JSON 分组展示，打开时聚焦关闭按钮、关闭时恢复焦点。
- **右侧管理抽屉**：收纳统计口径说明、健康指标与清理表单（二次确认 + 勾选 + 北京时间跨日保护）。
- **统计与状态**：严格区分已报告、未确认与缺失，独立 reasoning 不重复相加；不估算费用。

## Do's and Don'ts

### Do:
- **Do** 全部配色与层次通过 DSH 主题变量与 `color-mix()` 实现，兼顾浅深色模式。
- **Do** 保持表格主导、详情与维护进抽屉，避免原生折叠块堆满页面。
- **Do** 保留每行与分组行的原生键盘按钮触点及焦点归还。
- **Do** 诚实披露未进行真实浏览器截图验收的边界。

### Don't:
- **Don't** 发明供应商费用、网络请求总数或历史回填结果。
- **Don't** 直接用浅色高亮状态色作为白底小字前景色导致对比度不足。
- **Don't** 伪造模拟 DOM 或假截图。

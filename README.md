# Token 日志 / Token log

轻量、本地存储的 DeepSeek Harness 插件，用于查看**本 Host 可观察模型调用的适配器报告用量**。纯 ESM、零新增运行依赖、无构建步骤，可与上下文洞察独立共存。

A lightweight, local-only model-call and reported Token-usage log for DeepSeek Harness. No billing estimates, historical backfill, prompt storage, or generated-text storage.

## 功能

- 清晰的分块卡片布局，适配 DSH 浅色 / 深色主题与中英文界面。
- Token 总量、调用数、缓存命中率、输出与独立推理概览；模型消耗排行与 Token 构成明细。
- 今天 / 近 7 天 / 近 30 天 / 全部保留记录，支持模型、会话、来源、状态与文本筛选。
- 请求记录、模型汇总与会话汇总视图；每页 50 条，右侧抽屉查看完整记录。
- 按已应用筛选条件流式导出 CSV / JSONL，覆盖全部分页；清理日志需要二次确认。
- 北京时间日分片、原子检查点、尾部恢复、有界写入队列与读租约、记录健康状态。

## 安装与使用

要求：DSH `^0.3.0-rc.4`、Node `>=22.19.0`。

```sh
git clone https://github.com/shuhe-ya/dsh-token-log.git
cd dsh-token-log
node scripts/check.mjs
node --test test/*.test.js
```

在 DSH 插件管理器中安装并启用该本地目录，使用你实际克隆目录的绝对路径。不需要 `npm install`，也不需要构建或启动另一个服务器。

启用后在左侧栏打开 **Token 日志**。首次启用没有历史数据是正常状态，下一次可观察模型调用完成后才出现真实记录。如果更新后界面尚未变化，使用 DSH 标准重载机制后刷新页面。

## 统计口径

- 输入是**未缓存输入**，缓存读取和写入另列，不再扣一次缓存。
- 保留适配器报告的 `totalTokens`，不推算缺失总量；独立推理计数不重复累加到输出或总量，未独立报告时显示未知。
- 同一模型流多次报告 usage 时取最后有效累计快照，不相加。严格区分已报告、未确认和缺失用量，失败默认全零不当作已确认消耗。
- 请求数是被观察的模型流调用数，不是精确 HTTP 次数。内部重试、外部 CLI / Host 或缺少会话上下文的调用不保证完全覆盖；未知归属不推测。
- 延迟和吞吐是本地端到端观测，不是供应商精确解码速度或账单。

## 数据与隐私

默认数据保存在 DSH 存储根目录的 `storages/local-token-log/<profile>`，尊重 `DSH_HOME` 与 bundle 的路径配置。默认保留 90 天；`retentionDays: 0` 表示不自动过期。“全部”仅指仍保留的记录，不代表终身累计。

插件不保存提示词、输出正文或完整异常对象，不向外部服务上传记录，不修改 DSH 核心或会话，不增加 Agent 工具或系统提示词。页面和导出使用 DSH 所有者鉴权，清理接口拒绝跨站操作。

记录仍可能包含模型名、会话 ID、经过脱敏的会话标题与错误摘要，应按私人数据管理。**不要提交真实日志、导出文件、检查点、DSH profile、API 密钥或环境配置。**仓库测试只使用合成数据；安全细节见 [安全说明](SECURITY.md)。

## 配置

通过 DSH 配置编辑机制调整 bundle 配置，不要由插件手工改写 profile 文件。

```yaml
retentionDays: 90        # 0 为不自动过期
maxPendingBytes: 1048576
syncIntervalMs: 1000
```

配置使用零依赖 Standard Schema。当前 DSH 的图形 schema 投影可能显示 `unsupported`，这不表示插件未激活；保留策略可用 YAML 调整后重载。

## 开发与验证

```sh
node scripts/check.mjs
node --test test/*.test.js
node scripts/bench.mjs    # 可选：只生成临时合成数据
```

当前自动化测试 81 项通过，涵盖用量口径、鉴权边界、持久化恢复、清理与导出取消、生命周期竞态和客户端纯函数。源码检查与测试不等于真实浏览器验收：深浅主题、窄屏、屏幕阅读器与下载交互仍需单独检查。

查询按范围流式扫描，不是固定成本；队列满、磁盘错误或异常断电可能漏记，页面健康状态会披露。本插件不是绝不丢日志的审计系统。更多说明见 [验证记录](docs/VERIFICATION.md) 和 [贡献指南](CONTRIBUTING.md)。

## 许可证

[MIT](LICENSE)。`package.json` 的 `private: true` 仅防止误发布到 npm，不影响 GitHub 仓库开源。

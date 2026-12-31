# 贡献指南

欢迎修复缺陷、改进可访问性、补充测试或完善文档。请先描述问题、复现条件与预期行为，避免在 issue 或补丁中提供私人部署信息。

## 本地验证

要求 Node `>=22.19.0`，不需要安装运行依赖或构建客户端。

```sh
node scripts/check.mjs
node --test test/*.test.js
git diff --check
```

可选运行 `node scripts/bench.mjs`，基准只使用临时合成数据。不要修改真实 profile 或把运行日志复制进仓库。

## 保持的契约

- 原样透传模型流与异常，日志收集不能改变模型调用结果。
- 区分已报告、未确认与缺失用量；不推算账单、缺失总量或未知会话归属。
- 保持有界队列、缓存、游标、读租约和 SSE 连接，清理与卸载必须释放资源。
- 使用 DSH 原生模块加载器、React、主题与标准插件机制，不添加替代服务器。
- UI 文案同步更新 `client.js`、`locale/en.json` 与 `locale/zh.json`。
- 为缺陷修复添加合成回归测试；诚实区分源码检查与真实浏览器验证。

模块与接口详见 [开发契约](docs/DEVELOPMENT.md)，验证边界详见 [验证记录](docs/VERIFICATION.md)，敏感信息要求见 [安全说明](SECURITY.md)。

提交贡献即同意以本项目的 [MIT 许可证](LICENSE) 发布该贡献。

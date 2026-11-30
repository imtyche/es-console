# Security Policy / 安全策略

## Supported versions / 支持版本

| Version | Supported |
| --- | --- |
| 1.1.x | ✅ |
| < 1.1 | ❌ |

## Threat model / 威胁模型

ES Console is a **client-side only** tool. It stores connection URL, username and password in the browser's `localStorage` (key `es-console-config`) and sends requests directly from the browser to Elasticsearch. There is **no** backend, login, or server-side secret storage.
本工具为**纯客户端**应用，连接地址、用户名与密码保存在浏览器 `localStorage`（键 `es-console-config`），请求由浏览器直接发往 Elasticsearch。**没有**后端、登录或服务端密钥存储。

This design is acceptable for local development, testing and trusted intranets. It is **not** suitable for exposing to the public internet or for handling production credentials.
该设计适合本地开发、测试与可信内网，**不**适合公网暴露或处理生产凭据。

## Reporting a vulnerability / 报告漏洞

Please open a private report via GitHub's **Security → Report a vulnerability** for the repository, or contact the maintainer directly. Do not file public issues with exploitable details.
请通过仓库的 **Security → Report a vulnerability** 私下提交，或联系维护者，勿在公开 Issue 中披露可利用细节。

## Safe usage / 安全用法

- Use a least-privilege ES account; avoid `elastic` superuser. / 使用最小权限账号，避免 `elastic` 超级用户。
- Keep the tool on localhost or an intranet; do not host it publicly with saved credentials. / 仅在本地或内网使用，不要在公网保存凭据托管。
- The hosted demo runs on mock data only — never enter real credentials there. / 在线演示仅使用 Mock 数据，切勿输入真实凭据。
- To harden for a team, place an authenticated reverse proxy in front of ES, or add a server-side proxy to this app. / 团队使用建议在 ES 前加鉴权反向代理，或为本应用增加服务端代理。

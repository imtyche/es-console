# ES Console · Elasticsearch GUI 操作台

> **EN:** A lightweight, browser-only Elasticsearch GUI for developers and ops — inspect clusters, manage indices, and query data without a backend.
>
> **中文:** 轻量、纯前端的 Elasticsearch 可视化操作台，面向开发与运维人员，无需后端即可查看集群、管理索引和查询数据。

![Vue 3](https://img.shields.io/badge/Vue-3-4FC08D?logo=vue.js&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Ant Design Vue](https://img.shields.io/badge/Ant%20Design%20Vue-4-1677ff)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)
![Release](https://img.shields.io/badge/release-v1.1.0-blue)
![Demo](https://img.shields.io/badge/demo-live-2ea44f)

**Live demo / 在线演示:** <https://es-console-demo.app.workbuddy.host/?sharecode=TVKGPTF4F4>
> Runs entirely on **mock data** — no real cluster, no login, no credentials. / 完全基于 **Mock 数据** 运行，无需连接真实 ES，无需登录或输入任何凭据。

---

## ⚠️ Security notice / 安全须知

**EN:** This is a **pure front-end** app: your browser talks to Elasticsearch **directly**, and connection settings (including passwords) are stored in **`localStorage` in plain text**. It is intended for **local development, testing, and intranet/ops use only**. Do **not** point it at a production cluster over the public internet, and never enter real credentials on a shared or public machine. See [Security & limitations](#security--limitations-安全与限制) for details and safer options.

**中文:** 本项目为**纯前端**应用，浏览器会**直连** Elasticsearch，连接配置（含密码）以**明文**保存在 **`localStorage`** 中。仅适合**本地开发、测试与内网运维**场景。请勿在公网环境连接生产集群，也不要在公共设备上输入真实凭据。详见[安全与限制](#security--limitations-安全与限制)。

---

## Screenshots / 截图

| Cluster overview / 集群概览 | Index management / 索引管理 |
| :---: | :---: |
| ![Overview](docs/screenshots/01-overview.png) | ![Indices](docs/screenshots/02-index-management.png) |

| Data browsing / 数据浏览 | Advanced REST request / 高级请求 |
| :---: | :---: |
| ![Browse](docs/screenshots/03-data-browse.png) | ![Advanced](docs/screenshots/04-advanced-request.png) |

**30-second walkthrough / 30 秒操作演示** (connect → indices → mapping → query → REST request):

![Demo walkthrough](docs/screenshots/demo-walkthrough.gif)

---

## Features / 功能

| Feature / 功能 | Description / 说明 |
| --- | --- |
| **Cluster overview / 集群概览** | Health, version, nodes, shards, docs, storage, JVM heap, node & allocation tables. / 健康状态、版本、节点、分片、文档数、存储、JVM 堆、节点与分片分配表。 |
| **Multi-connection / 多连接** | Save and switch between multiple ES connections; connection test on save. / 保存并切换多个 ES 连接，保存时自动测试连通性。 |
| **Index management / 索引管理** | List, search, create (shards/replicas/**custom Mapping JSON**), view mapping, delete with confirmation. / 列表、搜索、创建（分片/副本/**自定义 Mapping JSON**）、查看 Mapping、二次确认删除。 |
| **Data browsing / 数据浏览** | Field filters (match / term / wildcard), visible-column picker, pagination. / 字段筛选（模糊/精确/通配）、显示列选择、分页浏览。 |
| **Data operations / 数据操作** | Insert single doc or **bulk JSON array**, load & update doc by `_id`, form/JSON modes. / 单条或 **JSON 数组批量写入**，按 `_id` 加载与更新文档，表单/JSON 双模式。 |
| **Query DSL / DSL 查询** | Run hand-written Query DSL in the Advanced Request console; results shown as table + raw JSON. / 在高级请求控制台执行手写 Query DSL，结果同时以表格与原始 JSON 展示。 |
| **Import / Export / 导入导出** | Export selected indices (mapping + settings + docs) to ZIP via scroll; restore from ZIP. / 通过 scroll 将选中索引（Mapping、Settings、文档）导出为 ZIP，并支持回导恢复。 |
| **Advanced request / 高级请求** | Raw GET/POST/PUT/DELETE/HEAD/PATCH with preset shortcuts for common ES APIs, status + latency. / 原生 HTTP 请求，内置常用 ES API 快捷入口，展示状态码与耗时。 |
| **Light / Dark theme / 明暗主题** | One-click theme switch, persisted locally. / 一键切换明暗主题，配置本地持久化。 |

### Typical scenarios / 典型场景

**1. Create an index with a custom mapping / 创建带 Mapping 的索引**

`Index management → Create index` and paste a mapping JSON:

```json
{
  "mappings": {
    "properties": {
      "title":      { "type": "text" },
      "status":     { "type": "keyword" },
      "views":      { "type": "integer" },
      "created_at": { "type": "date" }
    }
  }
}
```

**2. Query with Query DSL / 使用 Query DSL 查询**

`Advanced request → POST /my-index/_search`:

```json
{
  "query": {
    "bool": {
      "must": [{ "match": { "title": "elasticsearch" } }],
      "filter": [{ "term": { "status": "published" } }]
    }
  },
  "size": 20
}
```

**3. Bulk write / 批量写入**

`Data operations → JSON mode` accepts a JSON array, or use `POST /_bulk` with NDJSON in Advanced request:

```json
[
  { "title": "Doc A", "status": "published" },
  { "title": "Doc B", "status": "draft" }
]
```

**4. Back up / restore indices / 索引备份与恢复**

Select indices in `Index management` → `Export selected (.zip)` → later `Import ZIP` to recreate indices and bulk-write documents. / 在「索引管理」勾选索引并导出 ZIP，之后通过「导入 ZIP」重建索引并批量写回文档。

---

## Quick start / 快速开始

**Prerequisites:** Node.js 18+ (Node 20+ recommended) and an Elasticsearch cluster reachable from your browser.

```bash
git clone https://github.com/imtyche/es-console.git
cd es-console
npm install
npm run dev
```

Open the URL Vite prints (default <http://localhost:5173>), then click **Connection management / 连接管理** to add your ES URL (e.g. `http://localhost:9200`) and credentials. / 打开 Vite 输出的地址，点击**连接管理**填写 ES 地址（如 `http://localhost:9200`）与凭据即可。

```bash
npm run build      # production build / 生产构建
npm run preview    # preview the build / 预览构建结果
```

### Demo mode / 演示模式

Run the UI against built-in mock data without any real cluster:

```bash
# Runtime: add ?demo=1 to any URL
http://localhost:5173/?demo=1

# Or bake it into a build:
VITE_DEMO_MODE=true npm run build
```

Demo mode injects a fake connection, intercepts every API call in memory, and never sends credentials anywhere. / 演示模式会注入一个虚拟连接，在内存中拦截所有 API 请求，不会向外发送任何凭据。

---

## Security & limitations / 安全与限制

| # | Note / 说明 |
| --- | --- |
| 1 | **Browser-direct connection:** the browser must reach ES directly. Enable CORS on ES, e.g. `http.cors.enabled: true` and `http.cors.allow-origin`. / **浏览器直连：** 需确保浏览器可访问 ES，并在 ES 端开启 CORS。 |
| 2 | **Plain-text credentials:** connections (including passwords) live in `localStorage` under `es-console-config`. Anyone with local/browser access can read them. / **明文凭据：** 连接信息（含密码）明文保存在 `localStorage`，本机或浏览器访问者均可读取。 |
| 3 | **No backend, no auth layer:** there is no server-side proxy, no login, and no permission control. Use only on trusted networks with a least-privilege ES account. / **无后端、无鉴权层：** 没有服务端代理、登录与权限控制，请仅在可信网络搭配最小权限账号使用。 |
| 4 | **Public demo is mock-only:** the hosted demo uses fake data and fake connection info — never enter real credentials there. / **公开演示仅使用 Mock 数据：** 请勿在演示站输入真实凭据。 |
| 5 | **Safer options / 更安全的做法:** put a reverse proxy with authentication in front of ES, or extend this app with a server-side proxy that injects credentials. / 可在 ES 前增加带鉴权的反向代理，或自行扩展服务端代理以托管凭据。 |
| 6 | **Large exports:** index export uses scroll and runs in the browser; very large indices can be slow or hit browser memory limits. / **大索引导出：** 使用 scroll 在浏览器内拉取，超大索引可能较慢或受内存限制。 |
| 7 | **Compatibility:** developed against Elasticsearch 8.x cat/REST APIs; older versions may report missing fields gracefully. / **兼容性：** 面向 ES 8.x 的 cat/REST API 开发，旧版本可能缺少部分字段。 |

---

## Roadmap / 路线图

See [ROADMAP.md](ROADMAP.md). Highlights: saved query snippets, index templates & aliases, visual DSL builder, optional server-side proxy, i18n, and CI checks. / 计划包括：查询片段收藏、索引模板与别名、可视化 DSL 构建器、可选服务端代理、国际化与 CI 检查。

## License / 许可证

[MIT](LICENSE) © way

---

*Built with Vue 3 + Vite + Ant Design Vue. Maintained as a small utility — issues and PRs are welcome. / 基于 Vue 3 + Vite + Ant Design Vue，欢迎提交 Issue 与 PR。*

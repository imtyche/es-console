# ES 操作台 (Elasticsearch GUI)

纯前端、单页的 Elasticsearch 操作台。所有配置保存在浏览器 localStorage 中。

## 技术栈

- Vue 3 (Composition API) + Vite
- Ant Design Vue 4
- Axios
- Pinia + pinia-plugin-persistedstate
- 明/暗主题切换（CSS Variables + Ant Design ConfigProvider）

## 功能

1. **启动鉴权**：首次打开弹出连接配置 Modal（ES 地址 / 用户名 / 密码），自动测试连通性
2. **布局**：顶部导航 + 左侧菜单 + 主内容区
3. **主题切换**：顶部 Switch 切换 light / dark
4. **索引管理**
   - 查看索引列表（健康状态、文档数、存储大小等）
   - 创建索引（名称、分片、副本、自定义 Mapping JSON）
   - 删除索引（二次确认）
5. **数据操作**
   - 插入数据（单条 / 批量 JSON）
   - 查询数据（按 ID 简易模式 / Query DSL 高级模式）
   - 结果表格 + 原始 JSON 展示

## 快速开始

```bash
cd es-console
npm install
npm run dev
```

浏览器打开控制台输出的本地地址（默认 http://localhost:5173）。

## 使用说明

1. 首次进入会弹出「连接 Elasticsearch」对话框，填写 ES 地址（如 `http://localhost:9200`），可选用户名密码，点击「保存并连接」。
2. 连接成功后即可使用「索引管理」和「数据操作」菜单。
3. 右上角可切换明暗主题，配置会持久化到 localStorage。

## 项目结构

```
src/
├── api/es.js              # Axios 封装的 ES 接口
├── stores/config.js       # Pinia 配置 + 主题（持久化）
├── components/
│   └── ConfigModal.vue    # 连接配置弹窗
├── views/
│   ├── IndexManagement.vue # 索引 CRUD
│   └── DataOperations.vue  # 数据插入与查询
├── styles/theme.css       # CSS 变量主题
├── App.vue                # 主布局
└── main.js
```

## 注意事项

- 纯前端项目，请确保浏览器能直接访问目标 ES（注意 CORS）。若 ES 开启了 CORS 限制，需在 ES 端配置 `http.cors.enabled: true` 等。
- 密码明文保存在 localStorage，仅适合开发/内网环境。

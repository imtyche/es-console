<template>
  <div class="about-page">
    <div class="page-card about-hero">
      <div class="hero-icon-wrap">
        <DatabaseOutlined class="hero-icon" />
      </div>
      <h1 class="hero-title">ES 操作台</h1>
      <p class="hero-subtitle">轻量、纯前端的 Elasticsearch 可视化控制台</p>
      <a-space wrap>
        <a-tag color="blue">v{{ version }}</a-tag>
        <a-tag>Vue 3</a-tag>
        <a-tag>Ant Design Vue 4</a-tag>
        <a-tag>Vite</a-tag>
        <a-tag>Pinia</a-tag>
      </a-space>
    </div>

    <a-row :gutter="[16, 16]">
      <a-col :xs="24" :lg="14">
        <div class="page-card">
          <h3 class="section-title">项目简介</h3>
          <p class="desc">
            ES 操作台是一个<strong>纯前端、单页应用</strong>的 Elasticsearch GUI。
            无需后端服务，所有连接配置保存在浏览器 localStorage 中，打开即可使用。
            适合开发、测试、内网运维场景下快速查看集群状态、管理索引、浏览与操作数据。
          </p>
          <p class="desc">
            设计目标是「够用、清爽、可扩展」：核心能力覆盖日常 80% 的 ES 操作，
            同时保持代码结构简单，方便按需继续增加模板、别名、REST 控制台等能力。
          </p>
        </div>

        <div class="page-card" style="margin-top: 16px">
          <h3 class="section-title">当前功能</h3>
          <a-list size="small" :data-source="features" bordered>
            <template #renderItem="{ item }">
              <a-list-item>
                <a-list-item-meta>
                  <template #avatar>
                    <component :is="item.icon" class="feature-icon" />
                  </template>
                  <template #title>
                    <span class="feature-title">{{ item.title }}</span>
                  </template>
                  <template #description>{{ item.desc }}</template>
                </a-list-item-meta>
              </a-list-item>
            </template>
          </a-list>
        </div>
      </a-col>

      <a-col :xs="24" :lg="10">
        <div class="page-card">
          <h3 class="section-title">技术栈</h3>
          <a-descriptions :column="1" size="small" bordered>
            <a-descriptions-item label="框架">Vue 3 Composition API</a-descriptions-item>
            <a-descriptions-item label="构建">Vite</a-descriptions-item>
            <a-descriptions-item label="UI">Ant Design Vue 4</a-descriptions-item>
            <a-descriptions-item label="状态">Pinia + 持久化</a-descriptions-item>
            <a-descriptions-item label="请求">Axios</a-descriptions-item>
            <a-descriptions-item label="压缩">JSZip（索引导出/导入）</a-descriptions-item>
            <a-descriptions-item label="主题">亮色 / 暗色（CSS Variables）</a-descriptions-item>
          </a-descriptions>
        </div>

        <div class="page-card" style="margin-top: 16px">
          <h3 class="section-title">使用须知</h3>
          <a-alert
            type="info"
            show-icon
            style="margin-bottom: 12px"
            message="纯前端直连 Elasticsearch，请确保浏览器可访问目标集群，并正确配置 CORS。"
          />
          <ul class="tips">
            <li>连接信息（含密码）保存在 localStorage，仅建议在开发/内网环境使用。</li>
            <li>导出 ZIP 含 mapping、settings 与文档，大索引滚动拉取可能较慢，请耐心等待。</li>
            <li>删除索引等危险操作均有二次确认，仍请谨慎操作生产环境。</li>
          </ul>
        </div>

        <div class="page-card" style="margin-top: 16px">
          <h3 class="section-title">快捷入口</h3>
          <a-space wrap>
            <a-button type="primary" @click="go('overview')">
              <template #icon><DashboardOutlined /></template>
              集群概览
            </a-button>
            <a-button @click="go('index')">
              <template #icon><TableOutlined /></template>
              索引管理
            </a-button>
            <a-button @click="go('simple')">
              <template #icon><SearchOutlined /></template>
              数据浏览
            </a-button>
          </a-space>
        </div>
      </a-col>
    </a-row>

    <div class="page-card about-footer">
      <span>作者 way · 开源友好 · 仅供学习与运维辅助</span>
      <span class="footer-sep">·</span>
      <span>当前页面版本 {{ version }}</span>
      <a
          href="https://github.com/imtyche/es-console"
          target="_blank"
          rel="noopener noreferrer"
          class="github-link"
          title="GitHub 项目"
      >
        <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            class="github-icon">
          <path
              fill="currentColor"
              d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-2.13c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.23-1.28-5.23-5.69 0-1.26.45-2.29 1.18-3.1-.12-.29-.51-1.47.11-3.06 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.59.23 2.77.11 3.06.73.81 1.18 1.84 1.18 3.1 0 4.42-2.69 5.39-5.25 5.67.41.36.78 1.08.78 2.18v3.24c0 .3.21.65.79.54A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"
          />
        </svg>
      </a>
    </div>
  </div>
</template>

<script setup>
import { h } from 'vue'
import {
  DatabaseOutlined,
  DashboardOutlined,
  TableOutlined,
  SearchOutlined,
  FileTextOutlined,
  SettingOutlined,
  ExportOutlined
} from '@ant-design/icons-vue'

const version = '1.1.0'

const features = [
  {
    icon: DashboardOutlined,
    title: '集群概览',
    desc: '健康状态、节点、分片分配、存储与 JVM 等关键指标一屏查看。'
  },
  {
    icon: TableOutlined,
    title: '索引管理',
    desc: '列表、创建、删除、查看 Mapping；支持多索引导出 ZIP 与导入恢复。'
  },
  {
    icon: SearchOutlined,
    title: '数据浏览',
    desc: '按索引快速浏览文档，适合日常抽查与简单检索。'
  },
  {
    icon: FileTextOutlined,
    title: '数据操作',
    desc: '单条/批量写入，按 ID 查询或编写 Query DSL，结果表格与原始 JSON。'
  },
  {
    icon: SettingOutlined,
    title: '多连接与主题',
    desc: '支持多个 ES 连接切换，亮/暗主题，配置本地持久化。'
  },
  {
    icon: ExportOutlined,
    title: '导入导出',
    desc: '索引 mapping、settings、文档一键打包导出，ZIP 回导恢复。'
  }
]

const emit = defineEmits(['navigate'])

function go(key) {
  emit('navigate', key)
}
</script>

<style scoped>
.about-page {
  max-width: 1100px;
  margin: 0 auto;
}

.about-hero {
  text-align: center;
  padding: 36px 24px 28px;
  margin-bottom: 16px;
}

.hero-icon-wrap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 16px;
  background: linear-gradient(135deg, #1677ff 0%, #69b1ff 100%);
  margin-bottom: 16px;
  box-shadow: 0 8px 20px rgba(22, 119, 255, 0.25);
}

.hero-icon {
  font-size: 32px;
  color: #fff;
}

.hero-title {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 0.5px;
}

.hero-subtitle {
  margin: 0 0 16px;
  color: var(--text-secondary);
  font-size: 15px;
}

.section-title {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.desc {
  margin: 0 0 12px;
  line-height: 1.7;
  color: var(--text-secondary);
  font-size: 14px;
}

.desc strong {
  color: var(--text-primary);
}

.feature-icon {
  font-size: 18px;
  color: #1677ff;
  margin-top: 2px;
}

.feature-title {
  font-weight: 600;
}

.tips {
  margin: 0;
  padding-left: 18px;
  color: var(--text-secondary);
  font-size: 13px;
  line-height: 1.8;
}

.about-footer {
  margin-top: 16px;
  text-align: center;
  color: var(--text-secondary);
  font-size: 13px;
  padding: 14px 16px;
}

.footer-sep {
  margin: 0 8px;
  opacity: 0.5;
}
</style>

<template>
  <a-config-provider :theme="antdTheme">
    <a-layout class="app-root">
      <!-- 顶部导航 -->
      <a-layout-header class="app-header">
        <div class="header-left">
          <DatabaseOutlined class="logo-icon" />
          <span class="logo-text">ES 操作台</span>

          <!-- 多连接切换 -->
          <template v-if="store.connections.length > 0">
            <a-select
              :value="store.activeId"
              style="min-width: 220px; max-width: 360px"
              placeholder="选择连接"
              :options="store.connectionOptions"
              @change="onSwitchConnection"
            />
          </template>
          <a-tag v-else color="warning" class="url-tag">未连接</a-tag>
          <a-tag v-if="isDemo" color="gold" class="demo-tag">DEMO · Mock Data</a-tag>
        </div>
        <div class="header-right">
          <a-space :size="12">
            <a-tooltip :title="store.theme === 'dark' ? '切换到亮色' : '切换到暗色'">
              <a-switch
                :checked="store.theme === 'dark'"
                checked-children="暗"
                un-checked-children="亮"
                @change="onThemeChange"
              />
            </a-tooltip>
            <a-button type="default" @click="showConfig = true">
              <template #icon><SettingOutlined /></template>
              连接管理
            </a-button>
          </a-space>
        </div>
      </a-layout-header>

      <a-layout>
        <a-layout-sider
          v-model:collapsed="collapsed"
          collapsible
          :width="200"
          :collapsed-width="64"
          class="app-sider"
          theme="dark"
        >
          <a-menu
            v-model:selectedKeys="selectedKeys"
            theme="dark"
            mode="inline"
            @click="onMenuClick"
          >
            <a-menu-item key="overview">
              <template #icon><DashboardOutlined /></template>
              <span>概览</span>
            </a-menu-item>
            <a-menu-item key="index">
              <template #icon><TableOutlined /></template>
              <span>索引管理</span>
            </a-menu-item>
            <a-menu-item key="simple">
              <template #icon><SearchOutlined /></template>
              <span>数据浏览</span>
            </a-menu-item>
            <a-menu-item key="data">
              <template #icon><FileTextOutlined /></template>
              <span>数据操作</span>
            </a-menu-item>
            <a-menu-item key="advanced">
              <template #icon><ApiOutlined /></template>
              <span>高级请求</span>
            </a-menu-item>
            <a-menu-item key="about">
              <template #icon><InfoCircleOutlined /></template>
              <span>关于</span>
            </a-menu-item>
          </a-menu>
        </a-layout-sider>

        <a-layout-content class="app-content">
          <IndexOverview
            v-if="currentView === 'overview'"
            :key="'overview-' + (store.activeId || 'none')"
            ref="overviewRef"
          />
          <IndexManagement
            v-else-if="currentView === 'index'"
            :key="'index-' + (store.activeId || 'none')"
            ref="indexRef"
          />
          <SimpleQuery
            v-else-if="currentView === 'simple'"
            :key="'simple-' + (store.activeId || 'none')"
          />
          <DataOperations
            v-else-if="currentView === 'data'"
            :key="'data-' + (store.activeId || 'none')"
            ref="dataRef"
          />
          <AdvancedRequest
            v-else-if="currentView === 'advanced'"
            :key="'advanced-' + (store.activeId || 'none')"
          />
          <About
            v-else-if="currentView === 'about'"
            @navigate="onNavigate"
          />
        </a-layout-content>
      </a-layout>
    </a-layout>

    <ConfigModal v-model:open="showConfig" @success="onConfigSuccess" />
  </a-config-provider>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import {
  DatabaseOutlined,
  SettingOutlined,
  TableOutlined,
  FileTextOutlined,
  SearchOutlined,
  DashboardOutlined,
  InfoCircleOutlined,
  ApiOutlined
} from '@ant-design/icons-vue'
import { theme as antTheme, message } from 'ant-design-vue'
import { useConfigStore } from './stores/config'
import { isDemoMode } from './api/mock'
import ConfigModal from './components/ConfigModal.vue'
import IndexOverview from './views/IndexOverview.vue'
import IndexManagement from './views/IndexManagement.vue'
import DataOperations from './views/DataOperations.vue'
import SimpleQuery from './views/SimpleQuery.vue'
import About from './views/About.vue'
import AdvancedRequest from './views/AdvancedRequest.vue'

const store = useConfigStore()
const isDemo = isDemoMode()
const showConfig = ref(false)
const collapsed = ref(false)
const selectedKeys = ref(['overview'])
const currentView = ref('overview')
const overviewRef = ref(null)
const indexRef = ref(null)
const dataRef = ref(null)

const antdTheme = computed(() => ({
  algorithm: store.theme === 'dark' ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
  token: {
    colorPrimary: '#1677ff',
    borderRadius: 6
  }
}))

function onMenuClick({ key }) {
  currentView.value = key
  selectedKeys.value = [key]
}

function onNavigate(key) {
  currentView.value = key
  selectedKeys.value = [key]
}

function onThemeChange() {
  store.toggleTheme()
}

function onSwitchConnection(id) {
  store.setActive(id)
  const c = store.connections.find((x) => x.id === id)
  message.success(`已切换到：${c?.name || c?.url || id}`)
}

function onConfigSuccess() {
  // 连接变更后子组件靠 :key 重建刷新
}

onMounted(() => {
  store.applyTheme()
  if (!store.activeId && store.connections.length > 0) {
    store.setActive(store.connections[0].id)
  }
  if (!store.isConfigured) {
    showConfig.value = true
  }
})

watch(
  () => store.theme,
  (val) => {
    document.documentElement.setAttribute('data-theme', val || 'light')
  },
  { immediate: true }
)
</script>

<style scoped>
.app-root {
  min-height: 100vh;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: var(--header-bg) !important;
  border-bottom: 1px solid var(--border-color);
  padding: 0 20px;
  height: 56px;
  line-height: 56px;
  position: sticky;
  top: 0;
  z-index: 100;
  gap: 12px;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--text-primary);
  overflow: hidden;
  flex: 1;
  min-width: 0;
}

.logo-icon {
  font-size: 22px;
  flex-shrink: 0;
}

.logo-text {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.3px;
  white-space: nowrap;
  flex-shrink: 0;
}

.url-tag {
  margin-left: 4px;
}

.demo-tag {
  margin-left: 4px;
  flex-shrink: 0;
}

.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.app-sider {
  background: #001529 !important;
}

.app-content {
  padding: 20px;
  background: var(--bg-color);
  min-height: calc(100vh - 56px);
  overflow: auto;
}
</style>

<template>
  <div>
    <a-empty
      v-if="!store.isConfigured"
      description="请先在右上角配置 Elasticsearch 连接"
      style="margin-top: 80px"
    />

    <template v-else>
      <div class="page-card toolbar">
        <a-space wrap>
          <a-button type="primary" :loading="loading" @click="loadAll">
            <template #icon><ReloadOutlined /></template>
            刷新概览
          </a-button>
          <a-tag v-if="connLabel" color="processing">{{ connLabel }}</a-tag>
          <span v-if="lastUpdated" class="muted">更新于 {{ lastUpdated }}</span>
        </a-space>
      </div>

      <a-spin :spinning="loading">
        <!-- 集群状态卡片 -->
        <a-row :gutter="[16, 16]">
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="集群状态" :value="healthStatusText">
                <template #prefix>
                  <a-badge :status="healthBadge" />
                </template>
              </a-statistic>
              <div class="stat-extra">{{ clusterName || '-' }}</div>
            </a-card>
          </a-col>
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="ES 版本" :value="esVersion" />
              <div class="stat-extra">{{ luceneVersion ? 'Lucene ' + luceneVersion : '' }}</div>
            </a-card>
          </a-col>
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="节点数" :value="nodeCount" />
              <div class="stat-extra">数据节点 {{ dataNodeCount }} · 主节点 {{ masterNodeCount }}</div>
            </a-card>
          </a-col>
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="索引数" :value="indexCount" />
              <div class="stat-extra">
                分片 {{ shardTotal }}（主 {{ activePrimaryShards }} / 活跃 {{ activeShards }}）
              </div>
            </a-card>
          </a-col>
        </a-row>

        <a-row :gutter="[16, 16]" style="margin-top: 16px">
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="文档总数" :value="docsCount" :group-separator="','" />
              <div class="stat-extra">已删除文档 {{ docsDeleted }}</div>
            </a-card>
          </a-col>
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="存储总量" :value="storeSizeText" />
              <div class="stat-extra">主分片存储 {{ priStoreSizeText }}</div>
            </a-card>
          </a-col>
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="未分配分片" :value="unassignedShards" />
              <div class="stat-extra">
                初始化 {{ initializingShards }} · 重定位 {{ relocatingShards }}
              </div>
            </a-card>
          </a-col>
          <a-col :xs="24" :sm="12" :lg="6">
            <a-card size="small" class="stat-card">
              <a-statistic title="集群 JVM 堆" :value="jvmHeapText" />
              <div class="stat-extra">已用 {{ jvmHeapUsedText }} / {{ jvmHeapMaxText }}</div>
            </a-card>
          </a-col>
        </a-row>

        <!-- 集群健康明细 -->
        <div class="page-card" style="margin-top: 16px">
          <h3 class="section-title">集群健康明细</h3>
          <a-descriptions bordered size="small" :column="{ xs: 1, sm: 2, md: 3 }">
            <a-descriptions-item label="集群名称">{{ health.cluster_name || clusterName || '-' }}</a-descriptions-item>
            <a-descriptions-item label="状态">
              <a-tag :color="healthColor">{{ health.status || '-' }}</a-tag>
            </a-descriptions-item>
            <a-descriptions-item label="超时">{{ health.timed_out === true ? '是' : '否' }}</a-descriptions-item>
            <a-descriptions-item label="节点总数">{{ health.number_of_nodes ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="数据节点">{{ health.number_of_data_nodes ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="活跃主分片">{{ health.active_primary_shards ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="活跃分片">{{ health.active_shards ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="重定位分片">{{ health.relocating_shards ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="初始化分片">{{ health.initializing_shards ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="未分配分片">{{ health.unassigned_shards ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="延迟未分配">{{ health.delayed_unassigned_shards ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="进行中任务">{{ health.number_of_pending_tasks ?? '-' }}</a-descriptions-item>
            <a-descriptions-item label="活跃分片占比">
              {{
                health.active_shards_percent_as_number != null
                  ? Number(health.active_shards_percent_as_number).toFixed(2) + '%'
                  : '-'
              }}
            </a-descriptions-item>
            <a-descriptions-item label="tagline">{{ info.tagline || '-' }}</a-descriptions-item>
            <a-descriptions-item label="build">
              {{ info.version?.build_hash || info.version?.build_flavor || '-' }}
            </a-descriptions-item>
          </a-descriptions>
        </div>

        <!-- 节点 -->
        <div class="page-card">
          <h3 class="section-title">节点信息</h3>
          <a-table
            :columns="nodeColumns"
            :data-source="nodes"
            :pagination="nodes.length > 8 ? { pageSize: 8 } : false"
            row-key="node.id"
            size="small"
            :scroll="{ x: true }"
          />
        </div>

        <!-- 磁盘分配 -->
        <div class="page-card">
          <h3 class="section-title">磁盘与分片分配</h3>
          <a-table
            :columns="allocColumns"
            :data-source="allocation"
            :pagination="false"
            row-key="node"
            size="small"
            :scroll="{ x: true }"
          />
        </div>

        <!-- 索引列表 -->
        <div class="page-card">
          <div class="section-head">
            <h3 class="section-title" style="margin: 0">索引列表（{{ indices.length }}）</h3>
            <a-input-search
              v-model:value="indexKeyword"
              placeholder="过滤索引名"
              allow-clear
              style="width: 220px"
            />
          </div>
          <a-table
            :columns="indexColumns"
            :data-source="filteredIndices"
            :pagination="{ pageSize: 15, showSizeChanger: true, showTotal: (t) => `共 ${t} 个` }"
            row-key="index"
            size="small"
            :scroll="{ x: true }"
          >
            <template #bodyCell="{ column, record }">
              <template v-if="column.key === 'health'">
                <a-tag :color="indexHealthColor(record.health)">{{ record.health || '-' }}</a-tag>
              </template>
            </template>
          </a-table>
        </div>
      </a-spin>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { message } from 'ant-design-vue'
import { ReloadOutlined } from '@ant-design/icons-vue'
import { useConfigStore } from '../stores/config'
import { getOverviewData } from '../api/es'

const store = useConfigStore()
const loading = ref(false)
const lastUpdated = ref('')
const indexKeyword = ref('')

const info = ref({})
const health = ref({})
const stats = ref({})
const indices = ref([])
const nodes = ref([])
const allocation = ref([])

const connLabel = computed(() => {
  const c = store.activeConnection
  if (!c) return ''
  return `${c.name || ''} ${c.url || ''}`.trim()
})

const clusterName = computed(
  () => health.value.cluster_name || info.value.cluster_name || stats.value.cluster_name || ''
)
const esVersion = computed(() => info.value.version?.number || '-')
const luceneVersion = computed(() => info.value.version?.lucene_version || '')

const healthStatusText = computed(() => (health.value.status || '-').toUpperCase())
const healthBadge = computed(() => {
  const s = health.value.status
  if (s === 'green') return 'success'
  if (s === 'yellow') return 'warning'
  if (s === 'red') return 'error'
  return 'default'
})
const healthColor = computed(() => {
  const s = health.value.status
  if (s === 'green') return 'success'
  if (s === 'yellow') return 'warning'
  if (s === 'red') return 'error'
  return 'default'
})

const nodeCount = computed(() => health.value.number_of_nodes ?? nodes.value.length ?? 0)
const dataNodeCount = computed(() => health.value.number_of_data_nodes ?? '-')
const masterNodeCount = computed(() => nodes.value.filter((n) => n.master === '*').length)

const indexCount = computed(() => indices.value.length)
const activePrimaryShards = computed(() => health.value.active_primary_shards ?? '-')
const activeShards = computed(() => health.value.active_shards ?? '-')
const shardTotal = computed(() => {
  const a = Number(health.value.active_shards) || 0
  const u = Number(health.value.unassigned_shards) || 0
  const i = Number(health.value.initializing_shards) || 0
  const r = Number(health.value.relocating_shards) || 0
  return a + u + i + r || '-'
})
const unassignedShards = computed(() => health.value.unassigned_shards ?? 0)
const initializingShards = computed(() => health.value.initializing_shards ?? 0)
const relocatingShards = computed(() => health.value.relocating_shards ?? 0)

const docsCount = computed(() => {
  const fromStats = stats.value.indices?.docs?.count
  if (fromStats != null) return fromStats
  return indices.value.reduce((s, i) => s + (Number(i['docs.count']) || 0), 0)
})
const docsDeleted = computed(() => {
  const fromStats = stats.value.indices?.docs?.deleted
  if (fromStats != null) return fromStats
  return indices.value.reduce((s, i) => s + (Number(i['docs.deleted']) || 0), 0)
})

function formatBytes(n) {
  if (n == null || n === '' || Number.isNaN(Number(n))) return '-'
  let v = Number(n)
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`
}

const storeSizeText = computed(() => {
  const b = stats.value.indices?.store?.size_in_bytes
  if (b != null) return formatBytes(b)
  // fallback: 无法精确相加 cat 的可读字符串，直接显示条目汇总提示
  return indices.value[0]?.['store.size'] ? '见下方索引列表' : '-'
})
const priStoreSizeText = computed(() => {
  const b = stats.value.indices?.store?.size_in_bytes
  // cluster stats 没有单独 pri，用 cat 提示
  return b != null ? formatBytes(b) : '-'
})

const jvmHeapUsedText = computed(() => formatBytes(stats.value.nodes?.jvm?.mem?.heap_used_in_bytes))
const jvmHeapMaxText = computed(() => formatBytes(stats.value.nodes?.jvm?.mem?.heap_max_in_bytes))
const jvmHeapText = computed(() => {
  const used = stats.value.nodes?.jvm?.mem?.heap_used_in_bytes
  const max = stats.value.nodes?.jvm?.mem?.heap_max_in_bytes
  if (used != null && max) {
    return `${((used / max) * 100).toFixed(1)}%`
  }
  return '-'
})

const filteredIndices = computed(() => {
  const kw = (indexKeyword.value || '').trim().toLowerCase()
  if (!kw) return indices.value
  return indices.value.filter((i) => String(i.index || '').toLowerCase().includes(kw))
})

const nodeColumns = [
  { title: '名称', dataIndex: 'name', key: 'name', ellipsis: true },
  { title: 'IP', dataIndex: 'ip', key: 'ip', width: 130 },
  { title: '角色', dataIndex: 'node.role', key: 'role', width: 100 },
  { title: 'Master', dataIndex: 'master', key: 'master', width: 80 },
  { title: 'Heap%', dataIndex: 'heap.percent', key: 'heap', width: 80 },
  { title: 'RAM%', dataIndex: 'ram.percent', key: 'ram', width: 80 },
  { title: 'CPU', dataIndex: 'cpu', key: 'cpu', width: 70 },
  { title: 'Load1m', dataIndex: 'load_1m', key: 'load', width: 80 },
  { title: '磁盘使用%', dataIndex: 'disk.used_percent', key: 'disk', width: 100 },
  { title: '磁盘总量', dataIndex: 'disk.total', key: 'diskTotal', width: 100 }
]

const allocColumns = [
  { title: '节点', dataIndex: 'node', key: 'node', ellipsis: true },
  { title: '分片数', dataIndex: 'shards', key: 'shards', width: 90 },
  { title: '索引占用', dataIndex: 'disk.indices', key: 'di', width: 110 },
  { title: '已用磁盘', dataIndex: 'disk.used', key: 'du', width: 110 },
  { title: '可用', dataIndex: 'disk.avail', key: 'da', width: 110 },
  { title: '总量', dataIndex: 'disk.total', key: 'dt', width: 110 },
  { title: '使用%', dataIndex: 'disk.percent', key: 'dp', width: 90 }
]

const indexColumns = [
  { title: '索引', dataIndex: 'index', key: 'index', ellipsis: true },
  { title: '健康', key: 'health', width: 90 },
  { title: '状态', dataIndex: 'status', key: 'status', width: 90 },
  { title: '文档数', dataIndex: 'docs.count', key: 'docs', width: 100 },
  { title: '已删除', dataIndex: 'docs.deleted', key: 'del', width: 90 },
  { title: '存储', dataIndex: 'store.size', key: 'size', width: 100 },
  { title: '主分片存储', dataIndex: 'pri.store.size', key: 'psize', width: 110 },
  { title: '主分片', dataIndex: 'pri', key: 'pri', width: 80 },
  { title: '副本', dataIndex: 'rep', key: 'rep', width: 70 },
  { title: '创建时间', dataIndex: 'creation.date.string', key: 'created', width: 180 }
]

function indexHealthColor(h) {
  if (h === 'green') return 'success'
  if (h === 'yellow') return 'warning'
  if (h === 'red') return 'error'
  return 'default'
}

async function loadAll() {
  if (!store.isConfigured) return
  loading.value = true
  try {
    const data = await getOverviewData()
    info.value = data.info?.__error ? {} : data.info || {}
    health.value = data.health?.__error ? {} : data.health || {}
    stats.value = data.stats?.__error ? {} : data.stats || {}
    indices.value = Array.isArray(data.indices) ? data.indices : []
    nodes.value = Array.isArray(data.nodes) ? data.nodes : []
    allocation.value = Array.isArray(data.allocation) ? data.allocation : []

    if (data.info?.__error) message.warning('集群信息: ' + data.info.__error)
    if (data.health?.__error) message.warning('健康信息: ' + data.health.__error)

    lastUpdated.value = new Date().toLocaleString()
  } catch (e) {
    message.error('加载概览失败: ' + e.message)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (store.isConfigured) loadAll()
})

watch(
  () => store.activeId,
  () => {
    if (store.isConfigured) loadAll()
  }
)

watch(
  () => store.isConfigured,
  (val) => {
    if (val) loadAll()
  }
)

defineExpose({ loadAll })
</script>

<style scoped>
.toolbar {
  margin-bottom: 16px;
}
.muted {
  color: var(--text-secondary);
  font-size: 13px;
}
.stat-card {
  border-radius: 8px;
  height: 100%;
}
.stat-extra {
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}
.section-title {
  margin: 0 0 12px;
  font-size: 15px;
  font-weight: 600;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  gap: 12px;
  flex-wrap: wrap;
}
</style>

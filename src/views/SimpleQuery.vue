<template>
  <div>
    <a-empty
      v-if="!store.isConfigured"
      description="请先在右上角配置 Elasticsearch 连接"
      style="margin-top: 80px"
    />

    <template v-else>
      <!-- 查询条件区 -->
      <div class="page-card">
        <a-form layout="inline" class="query-bar">
          <a-form-item label="索引">
            <a-select
              v-model:value="selectedIndex"
              show-search
              allow-clear
              placeholder="输入关键字模糊搜索索引"
              style="width: 280px"
              :options="indexOptions"
              :filter-option="filterIndex"
              :loading="loadingIndices"
              @change="onIndexChange"
            />
          </a-form-item>
          <a-form-item label="每页">
            <a-select v-model:value="pageSize" style="width: 100px" @change="onPageSizeChange">
              <a-select-option :value="10">10</a-select-option>
              <a-select-option :value="20">20</a-select-option>
              <a-select-option :value="50">50</a-select-option>
              <a-select-option :value="100">100</a-select-option>
            </a-select>
          </a-form-item>
          <a-form-item>
            <a-space>
              <a-button type="primary" :disabled="!selectedIndex" :loading="loading" @click="runQuery(1)">
                查询
              </a-button>
              <a-button :disabled="!selectedIndex" @click="resetFilters">重置筛选</a-button>
              <a-button :loading="loadingIndices" @click="refreshIndices">刷新索引</a-button>
            </a-space>
          </a-form-item>
        </a-form>

        <!-- 字段筛选：下拉选择字段 + 输入值 -->
        <div v-if="selectedIndex && fieldNames.length" class="filter-area">
          <div class="filter-title">字段筛选（可选，多个条件为 AND）</div>
          <div v-for="(f, idx) in filters" :key="idx" class="filter-row">
            <a-select
              v-model:value="f.field"
              show-search
              placeholder="选择字段"
              style="width: 180px"
              :options="fieldOptions"
              :filter-option="filterField"
              allow-clear
            />
            <a-select v-model:value="f.op" style="width: 110px">
              <a-select-option value="match">模糊包含</a-select-option>
              <a-select-option value="term">精确等于</a-select-option>
              <a-select-option value="wildcard">通配符</a-select-option>
            </a-select>
            <a-input
              v-model:value="f.value"
              placeholder="筛选值"
              style="width: 200px"
              allow-clear
              @pressEnter="runQuery(1)"
            />
            <a-button type="text" danger :disabled="filters.length <= 1" @click="removeFilter(idx)">
              删除
            </a-button>
          </div>
          <a-button type="dashed" size="small" @click="addFilter" style="margin-top: 4px">
            + 添加筛选条件
          </a-button>
        </div>
      </div>

      <!-- 结果表格 -->
      <div class="page-card">
        <div class="result-header">
          <span>
            查询结果
            <template v-if="queried">
              <span class="result-meta">共 {{ total }} 条</span>
            </template>
          </span>
          <a-space v-if="fieldNames.length">
            <span class="label">显示列：</span>
            <a-select
              v-model:value="visibleFields"
              mode="multiple"
              placeholder="选择要显示的字段"
              style="min-width: 260px; max-width: 480px"
              :options="fieldOptions"
              :max-tag-count="3"
              allow-clear
            />
          </a-space>
        </div>

        <a-empty v-if="!selectedIndex" description="请先选择索引" />
        <a-empty v-else-if="queried && !loading && rows.length === 0" description="没有数据" />

        <a-table
          v-else-if="selectedIndex"
          :columns="tableColumns"
          :data-source="rows"
          :loading="loading"
          row-key="_rowKey"
          size="small"
          :scroll="{ x: true }"
          :pagination="{
            current: page,
            pageSize: pageSize,
            total: total,
            showSizeChanger: false,
            showTotal: (t) => `共 ${t} 条`,
            onChange: onPageChange
          }"
        >
          <template #bodyCell="{ column, record }">
            <template v-if="column.key === '_id'">
              <a-typography-text code copyable style="font-size: 12px">
                {{ record._id }}
              </a-typography-text>
            </template>
            <template v-else>
              <span class="cell-text">{{ formatCell(record._source?.[column.key]) }}</span>
            </template>
          </template>
        </a-table>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useConfigStore } from '../stores/config'
import { getIndices, getMapping, search } from '../api/es'

const store = useConfigStore()

const loadingIndices = ref(false)
const loading = ref(false)
const indices = ref([])
const selectedIndex = ref(undefined)

const fieldNames = ref([])
const visibleFields = ref([])
const filters = ref([{ field: undefined, op: 'match', value: '' }])

const page = ref(1)
const pageSize = ref(10)
const total = ref(0)
const rows = ref([])
const queried = ref(false)

const indexOptions = computed(() =>
  indices.value.map((i) => ({ label: i.index, value: i.index }))
)

const fieldOptions = computed(() =>
  fieldNames.value.map((f) => ({ label: f, value: f }))
)

const tableColumns = computed(() => {
  const cols = [
    {
      title: '_id',
      key: '_id',
      dataIndex: '_id',
      width: 200,
      fixed: 'left',
      ellipsis: true
    }
  ]
  const fields =
    visibleFields.value?.length > 0
      ? visibleFields.value
      : fieldNames.value.slice(0, 8)

  for (const f of fields) {
    cols.push({
      title: f,
      key: f,
      dataIndex: f,
      ellipsis: true,
      width: 160
    })
  }
  return cols
})

function filterIndex(input, option) {
  return (option?.label ?? '').toLowerCase().includes((input || '').toLowerCase())
}

function filterField(input, option) {
  return (option?.label ?? '').toLowerCase().includes((input || '').toLowerCase())
}

function formatCell(val) {
  if (val === null || val === undefined) return '-'
  if (typeof val === 'object') {
    try {
      return JSON.stringify(val)
    } catch {
      return String(val)
    }
  }
  return String(val)
}

function extractFields(mappingNode, prefix = '', out = []) {
  if (!mappingNode || typeof mappingNode !== 'object') return out
  // mapping 可能是 { properties: {...} } 或直接 properties
  const props = mappingNode.properties || mappingNode
  if (!props || typeof props !== 'object') return out
  for (const [key, val] of Object.entries(props)) {
    if (!val || typeof val !== 'object') continue
    const path = prefix ? `${prefix}.${key}` : key
    if (val.properties) {
      extractFields(val, path, out)
    } else {
      out.push(path)
    }
  }
  return out
}

async function refreshIndices() {
  if (!store.isConfigured) return
  loadingIndices.value = true
  try {
    indices.value = await getIndices()
  } catch (e) {
    message.error('获取索引失败: ' + e.message)
    indices.value = []
  } finally {
    loadingIndices.value = false
  }
}

async function loadFields(indexName) {
  fieldNames.value = []
  visibleFields.value = []
  try {
    const m = await getMapping(indexName)
    const root = m[indexName]?.mappings || m[indexName] || m
    const fields = extractFields(root)
    // 去重并排序
    fieldNames.value = [...new Set(fields)].sort()
    // 默认显示前 8 个字段
    visibleFields.value = fieldNames.value.slice(0, 8)
  } catch (e) {
    message.warning('获取 Mapping 失败，将仅显示 _id: ' + e.message)
    fieldNames.value = []
    visibleFields.value = []
  }
}

function onIndexChange(val) {
  page.value = 1
  total.value = 0
  rows.value = []
  queried.value = false
  filters.value = [{ field: undefined, op: 'match', value: '' }]
  if (val) {
    loadFields(val).then(() => runQuery(1))
  } else {
    fieldNames.value = []
    visibleFields.value = []
  }
}

function addFilter() {
  filters.value.push({ field: undefined, op: 'match', value: '' })
}

function removeFilter(idx) {
  if (filters.value.length > 1) filters.value.splice(idx, 1)
}

function resetFilters() {
  filters.value = [{ field: undefined, op: 'match', value: '' }]
  runQuery(1)
}

function buildQuery() {
  const must = []
  for (const f of filters.value) {
    const field = (f.field || '').trim()
    const value = (f.value ?? '').toString().trim()
    if (!field || value === '') continue

    if (f.op === 'term') {
      must.push({ term: { [field]: value } })
    } else if (f.op === 'wildcard') {
      const v = value.includes('*') ? value : `*${value}*`
      must.push({ wildcard: { [field]: v } })
    } else {
      // match 模糊
      must.push({ match: { [field]: value } })
    }
  }

  if (must.length === 0) {
    return { match_all: {} }
  }
  return { bool: { must } }
}

async function runQuery(toPage = 1) {
  if (!selectedIndex.value) {
    message.warning('请先选择索引')
    return
  }

  page.value = toPage
  loading.value = true
  queried.value = true
  try {
    const from = (page.value - 1) * pageSize.value
    const dsl = {
      from,
      size: pageSize.value,
      query: buildQuery(),
      track_total_hits: true
    }
    const res = await search(selectedIndex.value, dsl)
    const hits = res.hits?.hits || []
    const t = res.hits?.total
    total.value = typeof t === 'number' ? t : t?.value ?? hits.length

    rows.value = hits.map((h, i) => ({
      _rowKey: `${h._id}-${i}`,
      _id: h._id,
      _source: h._source || {}
    }))

    // 若 mapping 没有字段，从首条数据推断
    if (fieldNames.value.length === 0 && rows.value.length > 0) {
      const src = rows.value[0]._source || {}
      fieldNames.value = Object.keys(src).sort()
      visibleFields.value = fieldNames.value.slice(0, 8)
    }
  } catch (e) {
    message.error('查询失败: ' + e.message)
    rows.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

function onPageChange(p) {
  runQuery(p)
}

function onPageSizeChange() {
  runQuery(1)
}

onMounted(() => {
  if (store.isConfigured) refreshIndices()
})

watch(
  () => store.isConfigured,
  (val) => {
    if (val) refreshIndices()
  }
)
</script>

<style scoped>
.query-bar {
  row-gap: 8px;
}
.filter-area {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
}
.filter-title {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}
.filter-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
  font-weight: 600;
}
.result-meta {
  margin-left: 8px;
  font-weight: normal;
  font-size: 13px;
  color: var(--text-secondary);
}
.result-header .label {
  font-weight: normal;
  color: var(--text-secondary);
  font-size: 13px;
}
.cell-text {
  font-size: 12px;
  word-break: break-all;
}
</style>

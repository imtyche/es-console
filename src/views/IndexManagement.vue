<template>
  <div>
    <div class="page-card">
      <a-space style="margin-bottom: 16px" wrap>
        <a-button type="primary" :disabled="!store.isConfigured" @click="showCreate = true">
          <template #icon><PlusOutlined /></template>
          创建索引
        </a-button>
        <a-button :disabled="!store.isConfigured" :loading="loading" @click="loadIndices">
          <template #icon><ReloadOutlined /></template>
          刷新列表
        </a-button>
        <a-button
          type="default"
          :disabled="!store.isConfigured || selectedRowKeys.length === 0"
          :loading="exporting"
          @click="handleExport"
        >
          <template #icon><ExportOutlined /></template>
          导出选中 ({{ selectedRowKeys.length }})
        </a-button>
        <a-upload
          :show-upload-list="false"
          :before-upload="handleImport"
          accept=".zip"
          :disabled="!store.isConfigured || importing"
        >
          <a-button :disabled="!store.isConfigured" :loading="importing">
            <template #icon><ImportOutlined /></template>
            导入 ZIP
          </a-button>
        </a-upload>
        <a-input-search
          v-model:value="searchKeyword"
          placeholder="按索引名称模糊搜索"
          allow-clear
          style="width: 240px"
          :disabled="!store.isConfigured"
        />
      </a-space>

      <a-alert
        v-if="store.isConfigured"
        type="info"
        show-icon
        style="margin-bottom: 12px"
        message="勾选一个或多个索引后可导出为 ZIP（含 mapping、settings、文档）。导入时上传此前导出的 ZIP 即可恢复。"
      />

      <a-empty
        v-if="!store.isConfigured"
        description="请先在右上角配置 Elasticsearch 连接"
      />

      <a-table
        v-else
        :columns="columns"
        :data-source="filteredIndices"
        :loading="loading"
        row-key="index"
        size="middle"
        :row-selection="rowSelection"
        :pagination="{ pageSize: 15, showSizeChanger: true, showTotal: (t) => `共 ${t} 个索引` }"
      >
        <template #bodyCell="{ column, record }">
          <template v-if="column.key === 'health'">
            <a-tag :color="healthColor(record.health)">{{ record.health || '-' }}</a-tag>
          </template>
          <template v-else-if="column.key === 'docs'">
            {{ record['docs.count'] ?? '-' }}
          </template>
          <template v-else-if="column.key === 'size'">
            {{ record['store.size'] ?? '-' }}
          </template>
          <template v-else-if="column.key === 'action'">
            <a-space :size="0">
              <a-button type="link" size="small" @click="handleViewMapping(record.index)">
                查看
              </a-button>
              <a-popconfirm
                title="确定删除该索引？此操作不可恢复！"
                ok-text="删除"
                cancel-text="取消"
                ok-type="danger"
                @confirm="handleDelete(record.index)"
              >
                <a-button type="link" danger size="small">删除</a-button>
              </a-popconfirm>
            </a-space>
          </template>
        </template>
      </a-table>
    </div>

    <!-- 查看 Mapping 弹窗 -->
    <a-modal
      v-model:open="showMapping"
      :title="`索引 Mapping - ${mappingIndexName}`"
      :footer="null"
      width="720px"
      destroy-on-close
    >
      <a-spin :spinning="mappingLoading">
        <a-empty v-if="!mappingLoading && !mappingContent" description="暂无 Mapping 数据" />
        <pre v-else class="result-box">{{ mappingContent }}</pre>
      </a-spin>
    </a-modal>

    <!-- 创建索引弹窗 -->
    <a-modal
      v-model:open="showCreate"
      title="创建索引"
      ok-text="创建"
      cancel-text="取消"
      :confirm-loading="creating"
      width="640px"
      destroy-on-close
      @ok="handleCreate"
    >
      <a-form layout="vertical">
        <a-form-item label="索引名称" required>
          <a-input
            v-model:value="createForm.name"
            placeholder="仅允许小写字母、数字、下划线、连字符"
            allow-clear
          />
        </a-form-item>
        <a-row :gutter="16">
          <a-col :span="12">
            <a-form-item label="主分片数">
              <a-input-number
                v-model:value="createForm.shards"
                :min="1"
                :max="100"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
          <a-col :span="12">
            <a-form-item label="副本数">
              <a-input-number
                v-model:value="createForm.replicas"
                :min="0"
                :max="10"
                style="width: 100%"
              />
            </a-form-item>
          </a-col>
        </a-row>

        <a-collapse ghost>
          <a-collapse-panel key="1" header="高级选项 - Mapping (JSON)">
            <a-textarea
              v-model:value="createForm.mapping"
              :rows="10"
              class="json-editor"
              placeholder='粘贴 Mapping JSON，例如：
{
  "mappings": {
    "properties": {
      "title": { "type": "text" },
      "created_at": { "type": "date" }
    }
  }
}'
            />
            <a-button type="link" size="small" style="padding-left: 0" @click="fillExample">
              填充示例 Mapping
            </a-button>
          </a-collapse-panel>
        </a-collapse>
      </a-form>
    </a-modal>

    <!-- 导出进度 -->
    <a-modal
      :open="exporting"
      title="正在导出"
      :footer="null"
      :closable="false"
      :maskClosable="false"
    >
      <p>{{ exportProgress }}</p>
      <a-progress :percent="exportPercent" status="active" />
    </a-modal>

    <!-- 导入结果 -->
    <a-modal
      v-model:open="showImportResult"
      title="导入结果"
      ok-text="知道了"
      :cancel-button-props="{ style: { display: 'none' } }"
      @ok="showImportResult = false"
    >
      <a-list size="small" bordered :data-source="importLogs">
        <template #renderItem="{ item }">
          <a-list-item>
            <a-tag :color="item.ok ? 'success' : 'error'">{{ item.ok ? '成功' : '失败' }}</a-tag>
            {{ item.text }}
          </a-list-item>
        </template>
      </a-list>
    </a-modal>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { message, Modal } from 'ant-design-vue'
import {
  PlusOutlined,
  ReloadOutlined,
  ExportOutlined,
  ImportOutlined
} from '@ant-design/icons-vue'
import JSZip from 'jszip'
import { useConfigStore } from '../stores/config'
import {
  getIndices,
  createIndex,
  deleteIndex,
  getMapping,
  getSettings,
  scrollAllDocs,
  bulkIndex,
  sanitizeSettingsForCreate
} from '../api/es'

const store = useConfigStore()
const loading = ref(false)
const creating = ref(false)
const showCreate = ref(false)
const showMapping = ref(false)
const mappingLoading = ref(false)
const mappingIndexName = ref('')
const mappingContent = ref('')
const indices = ref([])
const selectedRowKeys = ref([])
const searchKeyword = ref('')

const filteredIndices = computed(() => {
  const kw = (searchKeyword.value || '').trim().toLowerCase()
  if (!kw) return indices.value
  return indices.value.filter((item) =>
    String(item.index || '').toLowerCase().includes(kw)
  )
})

const exporting = ref(false)
const exportProgress = ref('')
const exportPercent = ref(0)

const importing = ref(false)
const showImportResult = ref(false)
const importLogs = ref([])

const columns = [
  { title: '索引名称', dataIndex: 'index', key: 'index', ellipsis: true },
  { title: '健康状态', key: 'health', width: 100 },
  { title: '状态', dataIndex: 'status', key: 'status', width: 90 },
  { title: '文档数', key: 'docs', width: 100 },
  { title: '存储大小', key: 'size', width: 110 },
  { title: '主分片', dataIndex: 'pri', key: 'pri', width: 80 },
  { title: '副本', dataIndex: 'rep', key: 'rep', width: 70 },
  { title: '操作', key: 'action', width: 130, fixed: 'right' }
]

const createForm = reactive({
  name: '',
  shards: 1,
  replicas: 1,
  mapping: ''
})

const rowSelection = computed(() => ({
  selectedRowKeys: selectedRowKeys.value,
  onChange: (keys) => {
    selectedRowKeys.value = keys
  },
  getCheckboxProps: () => ({
    disabled: !store.isConfigured
  })
}))

function healthColor(h) {
  if (h === 'green') return 'success'
  if (h === 'yellow') return 'warning'
  if (h === 'red') return 'error'
  return 'default'
}

async function loadIndices() {
  if (!store.isConfigured) return
  loading.value = true
  try {
    indices.value = await getIndices()
    const names = new Set(indices.value.map((i) => i.index))
    selectedRowKeys.value = selectedRowKeys.value.filter((k) => names.has(k))
  } catch (e) {
    message.error('获取索引列表失败: ' + e.message)
    indices.value = []
  } finally {
    loading.value = false
  }
}

function fillExample() {
  createForm.mapping = JSON.stringify(
    {
      mappings: {
        properties: {
          title: { type: 'text' },
          content: { type: 'text' },
          status: { type: 'keyword' },
          created_at: { type: 'date' },
          count: { type: 'integer' }
        }
      }
    },
    null,
    2
  )
}

async function handleCreate() {
  const name = (createForm.name || '').trim().toLowerCase()
  if (!name) {
    message.warning('请输入索引名称')
    return Promise.reject()
  }
  if (!/^[a-z0-9][a-z0-9_\-]*$/.test(name)) {
    message.warning('索引名称须以小写字母或数字开头，只能包含小写字母、数字、下划线、连字符')
    return Promise.reject()
  }

  let body = {
    settings: {
      number_of_shards: createForm.shards || 1,
      number_of_replicas: createForm.replicas ?? 1
    }
  }

  if (createForm.mapping.trim()) {
    try {
      const mappingObj = JSON.parse(createForm.mapping)
      body = { ...body, ...mappingObj }
    } catch {
      message.error('Mapping JSON 格式不正确')
      return Promise.reject()
    }
  }

  creating.value = true
  try {
    await createIndex(name, body)
    message.success(`索引 "${name}" 创建成功`)
    showCreate.value = false
    createForm.name = ''
    createForm.mapping = ''
    createForm.shards = 1
    createForm.replicas = 1
    await loadIndices()
  } catch (e) {
    message.error('创建失败: ' + e.message)
    return Promise.reject()
  } finally {
    creating.value = false
  }
}

async function handleDelete(name) {
  try {
    await deleteIndex(name)
    message.success(`索引 "${name}" 已删除`)
    await loadIndices()
  } catch (e) {
    message.error('删除失败: ' + e.message)
  }
}

async function handleViewMapping(name) {
  mappingIndexName.value = name
  mappingContent.value = ''
  showMapping.value = true
  mappingLoading.value = true
  try {
    const data = await getMapping(name)
    // 通常返回 { [indexName]: { mappings: {...} } }
    const raw = data?.[name]?.mappings ?? data?.[name] ?? data
    mappingContent.value = JSON.stringify(raw, null, 2)
  } catch (e) {
    message.error('获取 Mapping 失败: ' + e.message)
    mappingContent.value = ''
  } finally {
    mappingLoading.value = false
  }
}

// ==================== 导出 ====================
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

async function handleExport() {
  const names = [...selectedRowKeys.value]
  if (names.length === 0) {
    message.warning('请先勾选要导出的索引')
    return
  }

  exporting.value = true
  exportPercent.value = 0
  exportProgress.value = '准备导出...'

  try {
    const zip = new JSZip()
    const manifest = {
      version: 1,
      exportedAt: new Date().toISOString(),
      indices: []
    }

    for (let i = 0; i < names.length; i++) {
      const name = names[i]
      exportProgress.value = `正在导出索引：${name} (${i + 1}/${names.length})`
      exportPercent.value = Math.round((i / names.length) * 90)

      const folder = zip.folder(name)

      // settings
      let settingsRaw = {}
      try {
        const s = await getSettings(name)
        settingsRaw = s[name]?.settings || s[name] || s
      } catch (e) {
        throw new Error(`获取 ${name} settings 失败: ${e.message}`)
      }
      folder.file('settings.json', JSON.stringify(settingsRaw, null, 2))

      // mappings
      let mappingsRaw = {}
      try {
        const m = await getMapping(name)
        mappingsRaw = m[name]?.mappings || m[name] || m
      } catch (e) {
        throw new Error(`获取 ${name} mapping 失败: ${e.message}`)
      }
      folder.file('mappings.json', JSON.stringify(mappingsRaw, null, 2))

      // documents —— 完整滚动导出，不再限制 5 万条
      exportProgress.value = `正在拉取 ${name} 的全部文档...`
      const basePercent = Math.round((i / names.length) * 85)
      const { docs, total, truncated } = await scrollAllDocs(name, {
        pageSize: 2000,
        // 不设上限，滚到取完为止
        maxDocs: Infinity,
        onProgress: ({ fetched, total: t }) => {
          const tShow = t || '?'
          exportProgress.value = `正在导出 ${name}：已拉取 ${fetched} / ${tShow} 条`
          if (t > 0) {
            const ratio = Math.min(fetched / t, 1)
            exportPercent.value = basePercent + Math.round(ratio * (85 / names.length))
          }
        }
      })
      exportProgress.value = `正在写入 ${name} 文档到压缩包（${docs.length} 条）...`
      const ndjson = docs.map((d) => JSON.stringify(d)).join('\n') + (docs.length ? '\n' : '')
      folder.file('docs.ndjson', ndjson)

      if (truncated) {
        message.warning(`索引 ${name} 可能未完整导出（${docs.length}/${total}）`)
      }

      manifest.indices.push({
        name,
        docCount: docs.length,
        totalReported: total,
        truncated: !!truncated
      })
    }

    zip.file('manifest.json', JSON.stringify(manifest, null, 2))

    exportProgress.value = '正在打包 ZIP（大索引可能较慢，请稍候）...'
    exportPercent.value = 95
    const blob = await zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    })
    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    downloadBlob(blob, `es-indices-export-${ts}.zip`)

    exportPercent.value = 100
    exportProgress.value = '导出完成'
    const totalDocs = manifest.indices.reduce((s, x) => s + (x.docCount || 0), 0)
    message.success(`已导出 ${names.length} 个索引，共 ${totalDocs} 条文档`)
    selectedRowKeys.value = []
  } catch (e) {
    message.error('导出失败: ' + e.message)
  } finally {
    exporting.value = false
  }
}

// ==================== 导入 ====================
function handleImport(file) {
  if (!file || !String(file.name || '').toLowerCase().endsWith('.zip')) {
    message.warning('请上传 .zip 格式的导出文件')
    return false
  }

  Modal.confirm({
    title: '确认导入？',
    content:
      '将根据 ZIP 内容创建索引并写入文档。若同名索引已存在会跳过创建（仅尝试写入文档）。是否继续？',
    okText: '开始导入',
    cancelText: '取消',
    onOk: () => doImport(file)
  })
  return false
}

async function doImport(file) {
  importing.value = true
  importLogs.value = []
  showImportResult.value = false

  try {
    const buf = await file.arrayBuffer()
    const zip = await JSZip.loadAsync(buf)

    const indexNames = new Set()
    zip.forEach((relativePath, entry) => {
      if (entry.dir) return
      const parts = relativePath.split('/')
      if (parts.length >= 2) {
        const base = parts[0]
        const fileName = parts[parts.length - 1]
        if (['mappings.json', 'settings.json', 'docs.ndjson'].includes(fileName)) {
          indexNames.add(base)
        }
      }
    })

    if (indexNames.size === 0) {
      message.error('ZIP 中未找到有效的索引数据（需要 */mappings.json 等）')
      return
    }

    const existing = new Set((await getIndices()).map((i) => i.index))

    for (const name of indexNames) {
      try {
        let settings = {}
        let mappings = {}
        const sf = zip.file(`${name}/settings.json`)
        const mf = zip.file(`${name}/mappings.json`)
        if (sf) {
          try {
            settings = JSON.parse(await sf.async('string'))
          } catch {
            settings = {}
          }
        }
        if (mf) {
          try {
            mappings = JSON.parse(await mf.async('string'))
          } catch {
            mappings = {}
          }
        }

        if (!existing.has(name)) {
          const cleanSettings = sanitizeSettingsForCreate(settings)
          const createBody = {
            settings: cleanSettings.index ? cleanSettings : { index: cleanSettings },
            mappings: mappings.mappings || mappings
          }
          await createIndex(name, createBody)
          importLogs.value.push({ ok: true, text: `索引 ${name} 已创建` })
          existing.add(name)
        } else {
          importLogs.value.push({ ok: true, text: `索引 ${name} 已存在，跳过创建` })
        }

        const df = zip.file(`${name}/docs.ndjson`)
        if (df) {
          const text = await df.async('string')
          const lines = text
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
          const docs = []
          for (const line of lines) {
            try {
              const obj = JSON.parse(line)
              if (obj._source) docs.push(obj._source)
              else if (!obj._index) docs.push(obj)
            } catch {
              // skip
            }
          }
          if (docs.length > 0) {
            const batchSize = 500
            let written = 0
            for (let i = 0; i < docs.length; i += batchSize) {
              const batch = docs.slice(i, i + batchSize)
              const res = await bulkIndex(name, batch)
              if (res.errors) {
                importLogs.value.push({
                  ok: false,
                  text: `索引 ${name} 部分文档写入失败（批次 ${Math.floor(i / batchSize) + 1}）`
                })
              }
              written += batch.length
            }
            importLogs.value.push({
              ok: true,
              text: `索引 ${name} 写入文档 ${written} 条`
            })
          } else {
            importLogs.value.push({ ok: true, text: `索引 ${name} 无文档可导入` })
          }
        }
      } catch (e) {
        importLogs.value.push({ ok: false, text: `索引 ${name} 失败: ${e.message}` })
      }
    }

    showImportResult.value = true
    // 立即刷新索引列表
    await loadIndices()
    // 批量写入后 ES 统计可能有短暂延迟，1.5s 后再刷一次
    setTimeout(() => {
      loadIndices()
    }, 1500)
    message.success('导入流程结束，索引列表已刷新')
  } catch (e) {
    message.error('导入失败: ' + e.message)
  } finally {
    importing.value = false
  }
}

onMounted(() => {
  if (store.isConfigured) loadIndices()
})

watch(
  () => store.isConfigured,
  (val) => {
    if (val) loadIndices()
  }
)

defineExpose({ loadIndices })
</script>

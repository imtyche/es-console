<template>
  <div>
    <div class="page-card">
      <a-alert
        v-if="!store.isConfigured"
        type="warning"
        show-icon
        message="请先在右上角配置 Elasticsearch 连接"
        style="margin-bottom: 16px"
      />

      <a-form layout="vertical">
        <a-row :gutter="12" align="bottom">
          <a-col :xs="24" :sm="6" :md="4">
            <a-form-item label="请求方法">
              <a-select v-model:value="method" :options="methodOptions" style="width: 100%" />
            </a-form-item>
          </a-col>
          <a-col :xs="24" :sm="18" :md="14">
            <a-form-item label="请求路径">
              <a-input
                v-model:value="path"
                placeholder="/_cluster/health 或 /my-index/_doc/1"
                allow-clear
                @pressEnter="send"
              >
                <template #addonBefore>
                  <span class="path-prefix" :title="baseUrl">{{ baseUrlShort }}</span>
                </template>
              </a-input>
            </a-form-item>
          </a-col>
          <a-col :xs="24" :sm="24" :md="6">
            <a-form-item label=" ">
              <a-space wrap>
                <a-button type="primary" :loading="loading" :disabled="!store.isConfigured" @click="send">
                  <template #icon><SendOutlined /></template>
                  发送
                </a-button>
                <a-button :disabled="loading" @click="reset">重置</a-button>
              </a-space>
            </a-form-item>
          </a-col>
        </a-row>

        <a-form-item v-if="needsBody" label="请求体 (JSON)">
          <a-textarea
            v-model:value="bodyText"
            :rows="12"
            class="json-editor"
            placeholder='例如：
{
  "query": { "match_all": {} },
  "size": 10
}'
            spellcheck="false"
          />
          <div class="body-actions">
            <a-button type="link" size="small" style="padding-left: 0" @click="formatBody">
              格式化 JSON
            </a-button>
            <a-button type="link" size="small" @click="clearBody">清空</a-button>
          </div>
        </a-form-item>
      </a-form>

      <div class="presets">
        <div class="presets-title">常用 ES API 快捷请求</div>
        <div v-for="group in presetGroups" :key="group.name" class="preset-group">
          <span class="presets-label">{{ group.name }}：</span>
          <a-space wrap :size="[4, 8]">
            <a-tag
              v-for="p in group.items"
              :key="group.name + '-' + p.label"
              class="preset-tag"
              :color="methodColor(p.method)"
              @click="applyPreset(p)"
            >
              <span class="preset-method">{{ p.method }}</span>
              {{ p.label }}
            </a-tag>
          </a-space>
        </div>
      </div>
    </div>

    <!-- 响应区 -->
    <div v-if="result || errorMsg" class="page-card" style="margin-top: 16px">
      <div class="result-header">
        <h3 class="section-title" style="margin-bottom: 0">响应结果</h3>
        <a-space wrap>
          <template v-if="result">
            <a-tag :color="statusColor">{{ result.status }} {{ result.statusText }}</a-tag>
            <a-tag>{{ result.durationMs }} ms</a-tag>
          </template>
          <a-tag v-if="errorMsg" color="error">请求异常</a-tag>
          <a-button v-if="resultText" type="link" size="small" @click="copyResult">复制</a-button>
        </a-space>
      </div>

      <a-alert
        v-if="errorMsg"
        type="error"
        show-icon
        :message="errorMsg"
        style="margin-top: 12px"
      />

      <pre v-if="resultText" class="result-box" style="margin-top: 12px">{{ resultText }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { message } from 'ant-design-vue'
import { SendOutlined } from '@ant-design/icons-vue'
import { useConfigStore } from '../stores/config'
import { rawRequest } from '../api/es'

const store = useConfigStore()

const method = ref('GET')
const path = ref('/_cluster/health')
const bodyText = ref('')
const loading = ref(false)
const result = ref(null)
const errorMsg = ref('')

const methodOptions = [
  { value: 'GET', label: 'GET' },
  { value: 'POST', label: 'POST' },
  { value: 'PUT', label: 'PUT' },
  { value: 'DELETE', label: 'DELETE' },
  { value: 'HEAD', label: 'HEAD' },
  { value: 'PATCH', label: 'PATCH' }
]

// GET/HEAD 一般无 body；其余方法允许填写请求体（DELETE 部分 ES API 也支持 body）
const needsBody = computed(() => !['GET', 'HEAD'].includes(method.value))

const baseUrl = computed(() => {
  const u = store.esConfig?.url || ''
  return String(u).replace(/\/+$/, '')
})

const baseUrlShort = computed(() => {
  const u = baseUrl.value
  if (!u) return '(未连接)'
  if (u.length <= 28) return u
  return u.slice(0, 12) + '…' + u.slice(-10)
})

const resultText = computed(() => {
  if (!result.value) return ''
  const d = result.value.data
  if (d == null || d === '') return '(空响应)'
  if (typeof d === 'string') return d
  try {
    return JSON.stringify(d, null, 2)
  } catch {
    return String(d)
  }
})

const statusColor = computed(() => {
  const s = result.value?.status
  if (s == null) return 'default'
  if (s >= 200 && s < 300) return 'success'
  if (s >= 300 && s < 400) return 'processing'
  if (s >= 400 && s < 500) return 'warning'
  return 'error'
})

function j(obj) {
  return JSON.stringify(obj, null, 2)
}

const presetGroups = [
  {
    name: '集群',
    items: [
      { label: '根信息', method: 'GET', path: '/', body: '' },
      { label: '集群健康', method: 'GET', path: '/_cluster/health', body: '' },
      { label: '健康详情', method: 'GET', path: '/_cluster/health?level=indices', body: '' },
      { label: '集群统计', method: 'GET', path: '/_cluster/stats', body: '' },
      { label: '集群状态', method: 'GET', path: '/_cluster/state', body: '' },
      { label: '集群设置', method: 'GET', path: '/_cluster/settings?include_defaults=true&flat_settings=true', body: '' },
      { label: '待处理任务', method: 'GET', path: '/_cluster/pending_tasks', body: '' },
      { label: '分配解释', method: 'GET', path: '/_cluster/allocation/explain?pretty', body: '' }
    ]
  },
  {
    name: '节点',
    items: [
      { label: '全部节点', method: 'GET', path: '/_nodes', body: '' },
      { label: '节点统计', method: 'GET', path: '/_nodes/stats', body: '' },
      { label: '节点用量', method: 'GET', path: '/_nodes/stats/os,jvm,fs,process', body: '' },
      { label: '节点热线程', method: 'GET', path: '/_nodes/hot_threads', body: '' },
      { label: '节点信息', method: 'GET', path: '/_nodes/_all/http,jvm,os,plugins', body: '' },
      { label: 'CAT 节点', method: 'GET', path: '/_cat/nodes?v=true&format=json&h=name,ip,node.role,master,heap.percent,ram.percent,cpu,load_1m,disk.used_percent', body: '' },
      { label: 'CAT 分配', method: 'GET', path: '/_cat/allocation?v=true&format=json', body: '' }
    ]
  },
  {
    name: '索引',
    items: [
      { label: 'CAT 索引', method: 'GET', path: '/_cat/indices?v=true&format=json&s=index:asc', body: '' },
      { label: '全部 Mapping', method: 'GET', path: '/_mapping', body: '' },
      { label: '全部 Settings', method: 'GET', path: '/_settings', body: '' },
      { label: '索引统计', method: 'GET', path: '/_stats', body: '' },
      { label: '索引段信息', method: 'GET', path: '/_segments', body: '' },
      { label: '索引别名', method: 'GET', path: '/_alias', body: '' },
      { label: '索引模板', method: 'GET', path: '/_index_template', body: '' },
      { label: '组件模板', method: 'GET', path: '/_component_template', body: '' },
      {
        label: '创建索引',
        method: 'PUT',
        path: '/my-index',
        body: j({
          settings: { number_of_shards: 1, number_of_replicas: 0 },
          mappings: {
            properties: {
              title: { type: 'text' },
              status: { type: 'keyword' },
              created_at: { type: 'date' }
            }
          }
        })
      },
      {
        label: '更新 Settings',
        method: 'PUT',
        path: '/my-index/_settings',
        body: j({ index: { number_of_replicas: 1, refresh_interval: '1s' } })
      },
      {
        label: '更新 Mapping',
        method: 'PUT',
        path: '/my-index/_mapping',
        body: j({ properties: { tags: { type: 'keyword' } } })
      },
      {
        label: '刷新索引',
        method: 'POST',
        path: '/my-index/_refresh',
        body: ''
      },
      {
        label: 'Force Merge',
        method: 'POST',
        path: '/my-index/_forcemerge?max_num_segments=1',
        body: ''
      },
      {
        label: '打开索引',
        method: 'POST',
        path: '/my-index/_open',
        body: ''
      },
      {
        label: '关闭索引',
        method: 'POST',
        path: '/my-index/_close',
        body: ''
      },
      {
        label: '删除索引',
        method: 'DELETE',
        path: '/my-index',
        body: ''
      },
      {
        label: '删除模板',
        method: 'DELETE',
        path: '/_index_template/my-template',
        body: ''
      },
      {
        label: 'Clone 索引',
        method: 'PUT',
        path: '/my-index/_clone/my-index-clone',
        body: j({ settings: { index: { number_of_replicas: 0 } } })
      },
      {
        label: 'Rollover',
        method: 'POST',
        path: '/my-alias/_rollover',
        body: j({ conditions: { max_age: '7d', max_docs: 1000000 } })
      }
    ]
  },
  {
    name: '文档 / 搜索',
    items: [
      {
        label: 'Match All',
        method: 'POST',
        path: '/_search',
        body: j({ query: { match_all: {} }, size: 10 })
      },
      {
        label: '按索引搜索',
        method: 'POST',
        path: '/my-index/_search',
        body: j({
          query: {
            bool: {
              must: [{ match: { title: 'hello' } }],
              filter: [{ term: { status: 'published' } }]
            }
          },
          from: 0,
          size: 10,
          sort: [{ created_at: 'desc' }]
        })
      },
      {
        label: '聚合统计',
        method: 'POST',
        path: '/my-index/_search',
        body: j({
          size: 0,
          aggs: {
            by_status: { terms: { field: 'status', size: 20 } },
            avg_count: { avg: { field: 'count' } }
          }
        })
      },
      {
        label: 'Count',
        method: 'POST',
        path: '/my-index/_count',
        body: j({ query: { match_all: {} } })
      },
      {
        label: '写入文档',
        method: 'POST',
        path: '/my-index/_doc',
        body: j({
          title: 'hello es',
          status: 'published',
          created_at: '2026-01-01T00:00:00Z',
          count: 1
        })
      },
      {
        label: '指定 ID 写入',
        method: 'PUT',
        path: '/my-index/_doc/1',
        body: j({ title: 'doc-1', status: 'draft', created_at: '2026-01-01T00:00:00Z' })
      },
      {
        label: '按 ID 读取',
        method: 'GET',
        path: '/my-index/_doc/1',
        body: ''
      },
      {
        label: '按 ID 删除',
        method: 'DELETE',
        path: '/my-index/_doc/1',
        body: ''
      },
      {
        label: '文档是否存在',
        method: 'HEAD',
        path: '/my-index/_doc/1',
        body: ''
      },
      {
        label: 'Bulk 批量',
        method: 'POST',
        path: '/_bulk',
        body: '{"index":{"_index":"my-index","_id":"b1"}}\n{"title":"bulk-1","status":"published"}\n{"index":{"_index":"my-index","_id":"b2"}}\n{"title":"bulk-2","status":"draft"}\n'
      },
      {
        label: 'Update By Query',
        method: 'POST',
        path: '/my-index/_update_by_query',
        body: j({
          query: { term: { status: 'draft' } },
          script: { source: "ctx._source.status = 'published'", lang: 'painless' }
        })
      },
      {
        label: 'Delete By Query',
        method: 'POST',
        path: '/my-index/_delete_by_query',
        body: j({ query: { term: { status: 'deleted' } } })
      },
      {
        label: 'Reindex',
        method: 'POST',
        path: '/_reindex',
        body: j({
          source: { index: 'my-index' },
          dest: { index: 'my-index-v2' }
        })
      },
      {
        label: 'Mget 多取',
        method: 'POST',
        path: '/_mget',
        body: j({ docs: [{ _index: 'my-index', _id: '1' }, { _index: 'my-index', _id: '2' }] })
      },
      {
        label: 'Explain',
        method: 'POST',
        path: '/my-index/_explain/1',
        body: j({ query: { match: { title: 'hello' } } })
      },
      {
        label: 'Validate Query',
        method: 'POST',
        path: '/my-index/_validate/query?explain=true',
        body: j({ query: { match: { title: 'hello' } } })
      },
      {
        label: 'Field Caps',
        method: 'GET',
        path: '/my-index/_field_caps?fields=*',
        body: ''
      }
    ]
  },
  {
    name: '分析 / 分词',
    items: [
      {
        label: 'Analyze 默认',
        method: 'POST',
        path: '/_analyze',
        body: j({ analyzer: 'standard', text: 'The quick brown fox' })
      },
      {
        label: 'Analyze 索引',
        method: 'POST',
        path: '/my-index/_analyze',
        body: j({ field: 'title', text: 'Elasticsearch 分词测试' })
      },
      {
        label: 'IK 分词(若已装)',
        method: 'POST',
        path: '/_analyze',
        body: j({ analyzer: 'ik_max_word', text: '中华人民共和国国歌' })
      }
    ]
  },
  {
    name: '别名 / 模板',
    items: [
      { label: '全部别名', method: 'GET', path: '/_cat/aliases?v=true&format=json', body: '' },
      {
        label: '创建别名',
        method: 'POST',
        path: '/_aliases',
        body: j({
          actions: [{ add: { index: 'my-index', alias: 'my-alias', is_write_index: true } }]
        })
      },
      {
        label: '删除别名',
        method: 'POST',
        path: '/_aliases',
        body: j({ actions: [{ remove: { index: 'my-index', alias: 'my-alias' } }] })
      },
      {
        label: 'DELETE 别名',
        method: 'DELETE',
        path: '/my-index/_alias/my-alias',
        body: ''
      },
      {
        label: '创建索引模板',
        method: 'PUT',
        path: '/_index_template/my-template',
        body: j({
          index_patterns: ['logs-*'],
          template: {
            settings: { number_of_shards: 1, number_of_replicas: 1 },
            mappings: {
              properties: {
                '@timestamp': { type: 'date' },
                message: { type: 'text' },
                level: { type: 'keyword' }
              }
            }
          },
          priority: 100
        })
      },
      { label: '查看模板', method: 'GET', path: '/_index_template/my-template', body: '' }
    ]
  },
  {
    name: '任务 / 脚本',
    items: [
      { label: '任务列表', method: 'GET', path: '/_tasks?detailed=true&actions=*', body: '' },
      { label: '集群任务', method: 'GET', path: '/_cat/tasks?v=true&format=json', body: '' },
      {
        label: '取消任务',
        method: 'POST',
        path: '/_tasks/nodeId:taskId/_cancel',
        body: ''
      },
      {
        label: '删除脚本',
        method: 'DELETE',
        path: '/_scripts/my-script',
        body: ''
      },
      {
        label: 'Painless 执行',
        method: 'POST',
        path: '/_scripts/painless/_execute',
        body: j({ script: { source: 'params.a + params.b', params: { a: 1, b: 2 } } })
      },
      { label: '已存脚本', method: 'GET', path: '/_scripts', body: '' }
    ]
  },
  {
    name: 'Ingest / ILM',
    items: [
      { label: 'Pipeline 列表', method: 'GET', path: '/_ingest/pipeline', body: '' },
      {
        label: '创建 Pipeline',
        method: 'PUT',
        path: '/_ingest/pipeline/my-pipeline',
        body: j({
          description: 'demo pipeline',
          processors: [
            { set: { field: 'processed', value: true } },
            { lowercase: { field: 'status', ignore_missing: true } }
          ]
        })
      },
      {
        label: 'Simulate Pipeline',
        method: 'POST',
        path: '/_ingest/pipeline/my-pipeline/_simulate',
        body: j({ docs: [{ _source: { status: 'PUBLISHED', title: 'Hi' } }] })
      },
      {
        label: '删除 Pipeline',
        method: 'DELETE',
        path: '/_ingest/pipeline/my-pipeline',
        body: ''
      },
      { label: 'ILM 策略', method: 'GET', path: '/_ilm/policy', body: '' },
      { label: 'ILM 状态', method: 'GET', path: '/_ilm/status', body: '' },
      { label: 'ILM 说明', method: 'GET', path: '/my-index/_ilm/explain', body: '' },
      {
        label: '删除 ILM 策略',
        method: 'DELETE',
        path: '/_ilm/policy/my-policy',
        body: ''
      }
    ]
  },
  {
    name: '快照 / 仓库',
    items: [
      { label: '快照仓库', method: 'GET', path: '/_snapshot', body: '' },
      { label: '全部快照', method: 'GET', path: '/_snapshot/_all/_all', body: '' },
      {
        label: '创建仓库(示例)',
        method: 'PUT',
        path: '/_snapshot/my_backup',
        body: j({
          type: 'fs',
          settings: { location: '/mount/backups/my_backup', compress: true }
        })
      },
      {
        label: '创建快照',
        method: 'PUT',
        path: '/_snapshot/my_backup/snapshot_1?wait_for_completion=false',
        body: j({ indices: 'my-index', ignore_unavailable: true, include_global_state: false })
      },
      {
        label: '删除快照',
        method: 'DELETE',
        path: '/_snapshot/my_backup/snapshot_1',
        body: ''
      },
      {
        label: '删除仓库',
        method: 'DELETE',
        path: '/_snapshot/my_backup',
        body: ''
      },,
      {
        label: '设置副本',
        method: 'PUT',
        path: '/_all/_settings',
        body: j({"number_of_replicas": 0})
      }
    ]
  },
  {
    name: 'CAT 速查',
    items: [
      { label: 'CAT Health', method: 'GET', path: '/_cat/health?v=true&format=json', body: '' },
      { label: 'CAT Shards', method: 'GET', path: '/_cat/shards?v=true&format=json', body: '' },
      { label: 'CAT Recovery', method: 'GET', path: '/_cat/recovery?v=true&format=json', body: '' },
      { label: 'CAT Plugins', method: 'GET', path: '/_cat/plugins?v=true&format=json', body: '' },
      { label: 'CAT Thread Pool', method: 'GET', path: '/_cat/thread_pool?v=true&format=json', body: '' },
      { label: 'CAT Count', method: 'GET', path: '/_cat/count?v=true&format=json', body: '' },
      { label: 'CAT Master', method: 'GET', path: '/_cat/master?v=true&format=json', body: '' }
    ]
  },
]

function methodColor(m) {
  if (m === 'GET') return 'blue'
  if (m === 'POST') return 'green'
  if (m === 'PUT') return 'orange'
  if (m === 'DELETE') return 'red'
  if (m === 'HEAD') return 'purple'
  if (m === 'PATCH') return 'cyan'
  return 'default'
}

function applyPreset(p) {
  method.value = p.method
  path.value = p.path
  bodyText.value = p.body || ''
  result.value = null
  errorMsg.value = ''
}

function formatBody() {
  const t = (bodyText.value || '').trim()
  if (!t) return
  try {
    bodyText.value = JSON.stringify(JSON.parse(t), null, 2)
    message.success('已格式化')
  } catch {
    message.warning('JSON 格式不正确，无法格式化')
  }
}

function clearBody() {
  bodyText.value = ''
}

function reset() {
  method.value = 'GET'
  path.value = '/_cluster/health'
  bodyText.value = ''
  result.value = null
  errorMsg.value = ''
}

async function send() {
  if (!store.isConfigured) {
    message.warning('请先配置 Elasticsearch 连接')
    return
  }
  const p = (path.value || '').trim()
  if (!p) {
    message.warning('请填写请求路径')
    return
  }

  let body = null
  if (needsBody.value) {
    const raw = (bodyText.value || '').trim()
    if (raw) {
      try {
        JSON.parse(raw)
      } catch {
        message.error('请求体不是合法 JSON')
        return
      }
      body = raw
    }
  }

  loading.value = true
  result.value = null
  errorMsg.value = ''
  try {
    const res = await rawRequest(method.value, p, body)
    result.value = res
    if (res.status >= 400) {
      message.warning(`请求返回 ${res.status}`)
    } else {
      message.success(`请求成功 ${res.status}`)
    }
  } catch (e) {
    errorMsg.value = e.message || '请求失败'
    message.error(errorMsg.value)
  } finally {
    loading.value = false
  }
}

async function copyResult() {
  const text = resultText.value
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    message.success('已复制到剪贴板')
  } catch {
    message.error('复制失败，请手动选择文本')
  }
}
</script>

<style scoped>
.path-prefix {
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  display: inline-block;
  vertical-align: bottom;
  font-size: 12px;
  opacity: 0.85;
}

.body-actions {
  margin-top: 4px;
}

.presets {
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
}

.presets-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.preset-group {
  margin-bottom: 10px;
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6px 0;
}

.presets-label {
  font-size: 13px;
  color: var(--text-secondary);
  margin-right: 8px;
  flex-shrink: 0;
  line-height: 24px;
  min-width: 72px;
}

.preset-tag {
  cursor: pointer;
  user-select: none;
}

.preset-tag:hover {
  opacity: 0.85;
}

.preset-method {
  font-size: 11px;
  font-weight: 600;
  margin-right: 2px;
  opacity: 0.9;
}

.result-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.section-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}
</style>

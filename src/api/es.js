import axios from 'axios'
import { useConfigStore } from '../stores/config'
import { isDemoMode, mockAdapter } from './mock'

function createClient() {
  const store = useConfigStore()
  const config = store.esConfig

  if (!config || !config.url) {
    throw new Error('请先配置 Elasticsearch 连接地址')
  }

  const instance = axios.create({
    baseURL: config.url,
    timeout: 30000,
    headers: {
      'Content-Type': 'application/json'
    },
    // Demo mode is fully in-memory — no real ES and no credentials involved.
    ...(isDemoMode() ? { adapter: mockAdapter } : {})
  })

  if (config.username || config.password) {
    instance.defaults.auth = {
      username: config.username || '',
      password: config.password || ''
    }
  }

  instance.interceptors.response.use(
    (res) => res,
    (err) => {
      // 网络错误 / 超时
      if (!err.response) {
        const msg = err.code === 'ECONNABORTED'
          ? '请求超时，请检查 ES 地址或网络'
          : (err.message || '网络错误，请检查 ES 地址与 CORS 配置')
        return Promise.reject(new Error(msg))
      }

      const data = err.response.data
      let msg =
        data?.error?.reason ||
        data?.error?.root_cause?.[0]?.reason ||
        (typeof data?.error === 'string' ? data.error : null) ||
        data?.message ||
        err.message ||
        `请求失败 (${err.response.status})`

      if (typeof msg !== 'string') {
        try {
          msg = JSON.stringify(msg)
        } catch {
          msg = '请求失败'
        }
      }
      return Promise.reject(new Error(msg))
    }
  )

  return instance
}

/** 测试连接 GET / */
export async function testConnection() {
  const client = createClient()
  const res = await client.get('/')
  return res.data
}

/** 获取所有索引（含更多列） */
export async function getIndices() {
  const client = createClient()
  const res = await client.get(
    '/_cat/indices?format=json&h=index,health,status,docs.count,docs.deleted,store.size,pri.store.size,pri,rep,creation.date.string&s=index:asc'
  )
  return Array.isArray(res.data) ? res.data : []
}

/** 集群基本信息 GET / */
export async function getClusterInfo() {
  const client = createClient()
  const res = await client.get('/')
  return res.data
}

/** 集群健康 */
export async function getClusterHealth() {
  const client = createClient()
  const res = await client.get('/_cluster/health')
  return res.data
}

/** 集群统计 */
export async function getClusterStats() {
  const client = createClient()
  const res = await client.get('/_cluster/stats')
  return res.data
}

/** 节点列表 */
export async function getCatNodes() {
  const client = createClient()
  const res = await client.get(
    '/_cat/nodes?format=json&h=name,ip,node.role,master,heap.percent,ram.percent,cpu,load_1m,disk.used_percent,disk.total,node.id'
  )
  return Array.isArray(res.data) ? res.data : []
}

/** 分片分配概览 */
export async function getCatAllocation() {
  const client = createClient()
  const res = await client.get(
    '/_cat/allocation?format=json&h=node,shards,disk.indices,disk.used,disk.avail,disk.total,disk.percent'
  )
  return Array.isArray(res.data) ? res.data : []
}

/** 一次拉齐概览所需数据 */
export async function getOverviewData() {
  const [info, health, stats, indices, nodes, allocation] = await Promise.all([
    getClusterInfo().catch((e) => ({ __error: e.message })),
    getClusterHealth().catch((e) => ({ __error: e.message })),
    getClusterStats().catch((e) => ({ __error: e.message })),
    getIndices().catch(() => []),
    getCatNodes().catch(() => []),
    getCatAllocation().catch(() => [])
  ])
  return { info, health, stats, indices, nodes, allocation }
}

/** 创建索引 */
export async function createIndex(name, body = {}) {
  const client = createClient()
  const res = await client.put(`/${encodeURIComponent(name)}`, body)
  return res.data
}

/** 删除索引 */
export async function deleteIndex(name) {
  const client = createClient()
  const res = await client.delete(`/${encodeURIComponent(name)}`)
  return res.data
}

/** 插入单条文档 */
export async function indexDoc(index, doc, id = null) {
  const client = createClient()
  const idx = encodeURIComponent(index)
  if (id) {
    const res = await client.put(`/${idx}/_doc/${encodeURIComponent(id)}`, doc)
    return res.data
  }
  const res = await client.post(`/${idx}/_doc`, doc)
  return res.data
}

/** 批量插入 */
export async function bulkIndex(index, docs) {
  const client = createClient()
  const lines = []
  for (const doc of docs) {
    lines.push(JSON.stringify({ index: { _index: index } }))
    lines.push(JSON.stringify(doc))
  }
  // bulk 必须以换行结尾
  const body = lines.join('\n') + '\n'
  const res = await client.post('/_bulk', body, {
    headers: { 'Content-Type': 'application/x-ndjson' },
    // 防止 axios 再做 JSON 序列化
    transformRequest: [(data) => data]
  })
  return res.data
}

/** 按 ID 查询 */
export async function getDocById(index, id) {
  const client = createClient()
  const res = await client.get(
    `/${encodeURIComponent(index)}/_doc/${encodeURIComponent(id)}`
  )
  return res.data
}

/** DSL 查询 */
export async function search(index, dsl) {
  const client = createClient()
  const res = await client.post(`/${encodeURIComponent(index)}/_search`, dsl)
  return res.data
}

/** 获取索引 Mapping */
export async function getMapping(index) {
  const client = createClient()
  const res = await client.get(`/${encodeURIComponent(index)}/_mapping`)
  return res.data
}

/** 获取索引 Settings（原始） */
export async function getSettings(index) {
  const client = createClient()
  const res = await client.get(`/${encodeURIComponent(index)}/_settings`)
  return res.data
}

/**
 * 滚动拉取索引全部文档（用于导出）
 * @param {string} index
 * @param {object} options
 * @param {number} [options.pageSize=2000] 每批条数
 * @param {number} [options.maxDocs=Infinity] 最大条数，默认不限制（完整导出）
 * @param {(info:{fetched:number,total:number})=>void} [options.onProgress]
 * @returns {Promise<{docs: Array<{_id, _source}>, total: number, truncated: boolean}>}
 */
export async function scrollAllDocs(
  index,
  { pageSize = 2000, maxDocs = Infinity, onProgress } = {}
) {
  const client = createClient()
  const docs = []
  const idx = encodeURIComponent(index)

  // scroll 窗口稍长，大索引导出更稳
  let res = await client.post(`/${idx}/_search?scroll=5m`, {
    size: pageSize,
    query: { match_all: {} },
    // 只要 _id + _source，减少传输
    _source: true
  })

  let scrollId = res.data._scroll_id
  let hits = res.data.hits?.hits || []
  const totalRaw = res.data.hits?.total
  const total = typeof totalRaw === 'number' ? totalRaw : totalRaw?.value ?? 0

  const report = () => {
    if (typeof onProgress === 'function') {
      onProgress({ fetched: docs.length, total })
    }
  }
  report()

  while (hits.length > 0) {
    for (const h of hits) {
      docs.push({ _id: h._id, _source: h._source })
      if (docs.length >= maxDocs) break
    }
    report()

    if (docs.length >= maxDocs) break
    // 本批不足 pageSize，说明已经滚完
    if (hits.length < pageSize) break

    res = await client.post('/_search/scroll', {
      scroll: '5m',
      scroll_id: scrollId
    })
    scrollId = res.data._scroll_id
    hits = res.data.hits?.hits || []
  }

  // 清理 scroll 上下文
  if (scrollId) {
    try {
      await client.delete('/_search/scroll', { data: { scroll_id: scrollId } })
    } catch {
      // ignore
    }
  }

  return {
    docs,
    total,
    truncated: Number.isFinite(maxDocs) ? docs.length < total && docs.length >= maxDocs : docs.length < total
  }
}

/**
 * 清洗 settings，去掉创建索引时不允许的只读字段
 */
export function sanitizeSettingsForCreate(settingsObj) {
  if (!settingsObj || typeof settingsObj !== 'object') return {}
  const s = JSON.parse(JSON.stringify(settingsObj))
  // settings 结构通常是 { index: { ... } }
  const indexSettings = s.index || s
  const removeKeys = [
    'uuid',
    'version',
    'provided_name',
    'creation_date',
    'routing',
    'history',
    'resize',
    'blocks'
  ]
  for (const k of removeKeys) {
    delete indexSettings[k]
  }
  // 嵌套 creation_date 等
  if (indexSettings.version) delete indexSettings.version
  return { index: indexSettings }
}


/**
 * 高级请求：向当前 ES 连接发送原始 HTTP 请求
 * @param {'GET'|'POST'|'PUT'|'DELETE'|'HEAD'|'PATCH'} method
 * @param {string} path  相对路径，如 /_cluster/health 或 /my-index/_search
 * @param {string|object|null} body  请求体（GET/HEAD 可为空）
 * @returns {Promise<{ status: number, statusText: string, headers: object, data: any, durationMs: number }>}
 */
export async function rawRequest(method, path, body = null) {
  const store = useConfigStore()
  const config = store.esConfig
  if (!config || !config.url) {
    throw new Error('请先配置 Elasticsearch 连接地址')
  }

  let urlPath = (path || '/').trim()
  if (!urlPath.startsWith('/')) urlPath = '/' + urlPath

  const base = String(config.url).replace(/\/+$/, '')
  const fullUrl = base + urlPath

  const m = String(method || 'GET').toUpperCase()
  // bulk / msearch 使用 ndjson
  const isNdjson =
    /_bulk(?:\?|$)/.test(urlPath) ||
    /_msearch(?:\?|$)/.test(urlPath) ||
    /_mtermvectors(?:\?|$)/.test(urlPath)
  const headers = {
    'Content-Type': isNdjson ? 'application/x-ndjson' : 'application/json'
  }

  const axiosConfig = {
    method: m,
    url: fullUrl,
    timeout: 60000,
    headers,
    // 始终拿到完整响应（含 4xx/5xx body）
    validateStatus: () => true,
    transformResponse: [(data) => data],
    ...(isDemoMode() ? { adapter: mockAdapter } : {})
  }

  if (config.username || config.password) {
    axiosConfig.auth = {
      username: config.username || '',
      password: config.password || ''
    }
  }

  if (body != null && body !== '' && m !== 'GET' && m !== 'HEAD') {
    if (typeof body === 'string') {
      axiosConfig.data = body
      // 保持用户原始文本，不二次序列化
      axiosConfig.transformRequest = [(d) => d]
    } else {
      axiosConfig.data = body
    }
  }

  const t0 = performance.now()
  const res = await axios(axiosConfig)
  const durationMs = Math.round(performance.now() - t0)

  let data = res.data
  // 尝试把字符串响应解析为 JSON，失败则原样返回
  if (typeof data === 'string') {
    const trimmed = data.trim()
    if (trimmed) {
      try {
        data = JSON.parse(trimmed)
      } catch {
        // keep string
      }
    }
  }

  return {
    status: res.status,
    statusText: res.statusText || '',
    headers: res.headers || {},
    data,
    durationMs
  }
}

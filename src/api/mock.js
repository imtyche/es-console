/**
 * Demo mode — an in-memory Elasticsearch mock.
 *
 * Enabled when the URL contains ?demo=1 or when the app is built with
 * VITE_DEMO_MODE=true. Every API call is served from this module, so the
 * public demo never needs a real cluster and never handles real credentials.
 */

export const DEMO_CONNECTION = {
  name: 'Demo Cluster',
  url: 'http://demo.local:9200',
  username: '',
  password: ''
}

export function isDemoMode() {
  if (typeof window === 'undefined') return false
  const params = new URLSearchParams(window.location.search)
  if (params.get('demo') === '1') return true
  return String(import.meta.env.VITE_DEMO_MODE || '').toLowerCase() === 'true'
}

const now = Date.now()
const iso = (offset = 0) => new Date(now - offset).toISOString()

let seq = 100
const nextId = () => String(++seq)

function makeDocs(rows) {
  return rows.map((r, i) => ({
    _id: String(i + 1).padStart(3, '0'),
    _source: r
  }))
}

const state = {
  indices: {
    'demo-articles': {
      settings: {
        index: {
          number_of_shards: '1',
          number_of_replicas: '1',
          'creation.date': String(now - 86400000 * 12),
          uuid: 'demo-articles-uuid',
          provided_name: 'demo-articles'
        }
      },
      mappings: {
        properties: {
          title: { type: 'text' },
          content: { type: 'text' },
          status: { type: 'keyword' },
          views: { type: 'integer' },
          created_at: { type: 'date' }
        }
      },
      docs: makeDocs([
        { title: 'Getting started with Elasticsearch', content: 'A gentle introduction to inverted indices and analyzers.', status: 'published', views: 1280, created_at: iso(86400000 * 1) },
        { title: 'Index mapping best practices', content: 'Choose field types carefully to keep your mappings lean.', status: 'published', views: 942, created_at: iso(86400000 * 2) },
        { title: 'Query DSL cheat sheet', content: 'bool, term, match, wildcard and range queries explained.', status: 'draft', views: 756, created_at: iso(86400000 * 3) },
        { title: 'Bulk indexing in practice', content: 'Use the _bulk API with NDJSON for fast writes.', status: 'published', views: 2104, created_at: iso(86400000 * 4) },
        { title: 'Cluster health explained', content: 'Green, yellow and red: what they really mean.', status: 'published', views: 631, created_at: iso(86400000 * 5) }
      ])
    },
    'demo-products': {
      settings: {
        index: {
          number_of_shards: '1',
          number_of_replicas: '0',
          'creation.date': String(now - 86400000 * 30),
          uuid: 'demo-products-uuid',
          provided_name: 'demo-products'
        }
      },
      mappings: {
        properties: {
          name: { type: 'keyword' },
          category: { type: 'keyword' },
          price: { type: 'double' },
          in_stock: { type: 'boolean' }
        }
      },
      docs: makeDocs([
        { name: 'Wireless Keyboard', category: 'accessories', price: 59.9, in_stock: true },
        { name: 'Mechanical Keyboard', category: 'accessories', price: 129.0, in_stock: true },
        { name: '27-inch Monitor', category: 'displays', price: 299.0, in_stock: false },
        { name: 'USB-C Hub', category: 'accessories', price: 35.5, in_stock: true }
      ])
    },
    'demo-logs': {
      settings: {
        index: {
          number_of_shards: '1',
          number_of_replicas: '1',
          'creation.date': String(now - 3600000 * 6),
          uuid: 'demo-logs-uuid',
          provided_name: 'demo-logs'
        }
      },
      mappings: {
        properties: {
          level: { type: 'keyword' },
          message: { type: 'text' },
          service: { type: 'keyword' },
          '@timestamp': { type: 'date' }
        }
      },
      docs: makeDocs([
        { level: 'INFO', message: 'Service started', service: 'api-gateway', '@timestamp': iso(3600000 * 5) },
        { level: 'WARN', message: 'Slow query detected', service: 'search-api', '@timestamp': iso(3600000 * 4) },
        { level: 'ERROR', message: 'Connection reset by peer', service: 'worker', '@timestamp': iso(3600000 * 3) },
        { level: 'INFO', message: 'Cache warmed', service: 'search-api', '@timestamp': iso(3600000 * 2) },
        { level: 'INFO', message: 'Health check passed', service: 'api-gateway', '@timestamp': iso(3600000 * 1) }
      ])
    }
  }
}

const scrollStore = {}

function response(data, status = 200, statusText = 'OK') {
  return Promise.resolve({
    data,
    status,
    statusText,
    headers: { 'content-type': 'application/json', 'x-es-console-demo': 'true' },
    config: {},
    request: {}
  })
}

function clusterInfo() {
  return {
    name: 'demo-node-1',
    cluster_name: 'es-console-demo',
    cluster_uuid: 'demo-cluster-uuid',
    version: {
      number: '8.13.0',
      build_flavor: 'default',
      build_hash: 'demo-build',
      lucene_version: '9.10.0'
    },
    tagline: 'You Know, for Demo'
  }
}

function clusterHealth() {
  return {
    cluster_name: 'es-console-demo',
    status: 'yellow',
    timed_out: false,
    number_of_nodes: 2,
    number_of_data_nodes: 2,
    active_primary_shards: 3,
    active_shards: 5,
    relocating_shards: 0,
    initializing_shards: 0,
    unassigned_shards: 1,
    delayed_unassigned_shards: 0,
    number_of_pending_tasks: 0,
    active_shards_percent_as_number: 83.33
  }
}

function clusterStats() {
  return {
    cluster_name: 'es-console-demo',
    indices: {
      docs: { count: 14, deleted: 0 },
      store: { size_in_bytes: 4_612_096 }
    },
    nodes: {
      jvm: { mem: { heap_used_in_bytes: 1_073_741_824, heap_max_in_bytes: 2_147_483_648 } }
    }
  }
}

function catIndices() {
  return Object.entries(state.indices).map(([name, idx]) => ({
    index: name,
    health: name === 'demo-logs' ? 'yellow' : 'green',
    status: 'open',
    'docs.count': String(idx.docs.length),
    'docs.deleted': '0',
    'store.size': `${(0.8 + idx.docs.length * 0.2).toFixed(1)}mb`,
    'pri.store.size': `${(0.4 + idx.docs.length * 0.1).toFixed(1)}mb`,
    pri: idx.settings.index.number_of_shards,
    rep: idx.settings.index.number_of_replicas,
    'creation.date.string': new Date(Number(idx.settings.index['creation.date'])).toISOString()
  }))
}

function catNodes() {
  return [
    { name: 'demo-node-1', ip: '127.0.0.1', 'node.role': 'cdhilmrstw', master: '*', 'heap.percent': '42', 'ram.percent': '61', cpu: '7', 'load_1m': '0.38', 'disk.used_percent': '24', 'disk.total': '100gb', 'node.id': 'demo-node-1-id' },
    { name: 'demo-node-2', ip: '127.0.0.2', 'node.role': 'cdhilmrstw', master: '-', 'heap.percent': '38', 'ram.percent': '57', cpu: '5', 'load_1m': '0.21', 'disk.used_percent': '19', 'disk.total': '100gb', 'node.id': 'demo-node-2-id' }
  ]
}

function catAllocation() {
  return [
    { node: 'demo-node-1', shards: '3', 'disk.indices': '2.1mb', 'disk.used': '24.1gb', 'disk.avail': '75.9gb', 'disk.total': '100gb', 'disk.percent': '24' },
    { node: 'demo-node-2', shards: '2', 'disk.indices': '1.7mb', 'disk.used': '19.4gb', 'disk.avail': '80.6gb', 'disk.total': '100gb', 'disk.percent': '19' }
  ]
}

function getField(source, path) {
  return path.split('.').reduce((obj, key) => (obj == null ? undefined : obj[key]), source)
}

function matchesQuery(source, query) {
  if (!query || query.match_all) return true
  if (query.bool) {
    const must = query.bool.must || []
    return must.every((q) => matchesQuery(source, q))
  }
  for (const [type, clause] of Object.entries(query)) {
    if (type === 'term') {
      const [field, value] = Object.entries(clause)[0]
      return String(getField(source, field)) === String(value)
    }
    if (type === 'match') {
      const [field, value] = Object.entries(clause)[0]
      return String(getField(source, field) ?? '').toLowerCase().includes(String(value).toLowerCase())
    }
    if (type === 'wildcard') {
      const [field, pattern] = Object.entries(clause)[0]
      const regex = new RegExp('^' + String(pattern).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i')
      return regex.test(String(getField(source, field) ?? ''))
    }
    if (type === 'range') {
      const [field, range] = Object.entries(clause)[0]
      const v = getField(source, field)
      for (const [op, bound] of Object.entries(range)) {
        if (op === 'gte' && !(v >= bound)) return false
        if (op === 'gt' && !(v > bound)) return false
        if (op === 'lte' && !(v <= bound)) return false
        if (op === 'lt' && !(v < bound)) return false
      }
      return true
    }
  }
  return true
}

function parseBody(data) {
  if (data == null || data === '') return null
  if (typeof data === 'object') return data
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

function searchDocs(indexName, body) {
  const index = state.indices[indexName]
  const all = index ? index.docs : []
  const q = body?.query || { match_all: {} }
  const filtered = all.filter((doc) => matchesQuery(doc._source, q))
  const from = Number(body?.from) || 0
  const size = Number(body?.size) || 10
  const hits = filtered.slice(from, from + size).map((doc) => ({
    _index: indexName,
    _id: doc._id,
    _score: 1,
    _source: doc._source
  }))
  return {
    took: 2,
    timed_out: false,
    _shards: { total: 1, successful: 1, skipped: 0, failed: 0 },
    hits: {
      total: { value: filtered.length, relation: 'eq' },
      max_score: 1,
      hits
    }
  }
}

function bulkWrite(body) {
  const lines = String(body || '').split('\n').map((l) => l.trim()).filter(Boolean)
  const items = []
  for (let i = 0; i < lines.length; i += 2) {
    let action
    try {
      action = JSON.parse(lines[i])
    } catch {
      continue
    }
    const meta = action.index || action.create || action.update || {}
    const indexName = meta._index || 'demo-articles'
    const doc = (() => { try { return JSON.parse(lines[i + 1] || '{}') } catch { return {} } })()
    if (!state.indices[indexName]) {
      state.indices[indexName] = {
        settings: { index: { number_of_shards: '1', number_of_replicas: '1', 'creation.date': String(now), uuid: `${indexName}-uuid`, provided_name: indexName } },
        mappings: { properties: {} },
        docs: []
      }
    }
    const id = meta._id || nextId()
    const existing = state.indices[indexName].docs.find((d) => d._id === String(id))
    if (existing) existing._source = doc
    else state.indices[indexName].docs.push({ _id: String(id), _source: doc })
    items.push({ index: { _index: indexName, _id: String(id), status: 201, result: 'created' } })
  }
  return { took: 3, errors: false, items }
}

/** Axios adapter that serves every request from the in-memory mock. */
export function mockAdapter(config) {
  const rawUrl = config.url || ''
  const base = config.baseURL || (typeof window !== 'undefined' ? window.location.origin : 'http://demo.local')
  let path = rawUrl
  try {
    const u = new URL(rawUrl, base)
    path = u.pathname + u.search
  } catch {
    // keep raw path
  }
  const method = String(config.method || 'GET').toUpperCase()
  const body = parseBody(config.data)

  // Strip query string for routing
  const pathname = path.split('?')[0]
  const parts = pathname.split('/').filter(Boolean)

  // GET / — cluster info (also used by testConnection)
  if (parts.length === 0) return response(clusterInfo())

  // cat APIs
  if (parts[0] === '_cat') {
    const what = parts[1]
    if (what === 'indices') return response(catIndices())
    if (what === 'nodes') return response(catNodes())
    if (what === 'allocation') return response(catAllocation())
    return response([])
  }

  // Cluster APIs
  if (parts[0] === '_cluster') {
    const what = parts[1]
    if (what === 'health') return response(clusterHealth())
    if (what === 'stats') return response(clusterStats())
    if (what === 'state') return response({ cluster_name: 'es-console-demo', nodes: {}, routing_nodes: [] })
    if (what === 'settings') return response({ persistent: {}, transient: {}, defaults: {} })
    if (what === 'pending_tasks') return response({ tasks: [] })
    if (what === 'allocation') return response({ acknowledged: true })
    return response({ acknowledged: true })
  }

  // Node APIs
  if (parts[0] === '_nodes') {
    return response({
      _nodes: { total: 2, successful: 2, failed: 0 },
      cluster_name: 'es-console-demo',
      nodes: {
        'demo-node-1-id': { name: 'demo-node-1', roles: ['master', 'data', 'ingest'] },
        'demo-node-2-id': { name: 'demo-node-2', roles: ['master', 'data', 'ingest'] }
      }
    })
  }

  // Scroll APIs
  if (parts[0] === '_search' && parts[1] === 'scroll') {
    if (method === 'DELETE') return response({ succeeded: true, num_freed: 1 })
    const id = body?.scroll_id
    const docs = scrollStore[id] || []
    delete scrollStore[id]
    return response({
      took: 1,
      hits: { total: { value: docs.length, relation: 'eq' }, hits: docs }
    })
  }

  // Bulk API
  if (parts[0] === '_bulk') return response(bulkWrite(config.data))
  if (parts[0] === '_msearch' || parts[0] === '_mtermvectors') {
    return response({ responses: [] })
  }

  const indexName = decodeURIComponent(parts[0])
  const action = parts[1]

  if (!action) {
    // Index-level root: PUT creates an index, DELETE removes it
    if (method === 'PUT') {
      const existing = state.indices[indexName]
      if (existing) return response({ error: { reason: `index [${indexName}] already exists` } }, 400, 'Bad Request')
      state.indices[indexName] = {
        settings: { index: { number_of_shards: String(body?.settings?.number_of_shards || 1), number_of_replicas: String(body?.settings?.number_of_replicas ?? 1), 'creation.date': String(now), uuid: `${indexName}-uuid`, provided_name: indexName } },
        mappings: body?.mappings || { properties: {} },
        docs: []
      }
      return response({ acknowledged: true, shards_acknowledged: true, index: indexName })
    }
    if (method === 'DELETE') {
      const existed = !!state.indices[indexName]
      delete state.indices[indexName]
      return response({ acknowledged: existed })
    }
    if (method === 'GET' || method === 'HEAD') {
      return response(existedInfo(indexName))
    }
  }

  if (action === '_mapping') {
    const idx = state.indices[indexName]
    return response(idx ? { [indexName]: { mappings: idx.mappings } } : {})
  }

  if (action === '_settings') {
    const idx = state.indices[indexName]
    return response(idx ? { [indexName]: { settings: idx.settings } } : {})
  }

  if (action === '_search') {
    const result = searchDocs(indexName, body)
    if (path.includes('scroll=')) {
      const id = `demo-scroll-${++seq}`
      scrollStore[id] = result.hits.hits
      result._scroll_id = id
    }
    return response(result)
  }

  if (action === '_doc') {
    const id = parts[2] ? decodeURIComponent(parts[2]) : null
    if (method === 'GET') {
      const doc = state.indices[indexName]?.docs.find((d) => d._id === String(id))
      if (!doc) return response({ error: { reason: 'document not found' } }, 404, 'Not Found')
      return response({ _index: indexName, _id: String(id), found: true, _source: doc._source })
    }
    const docId = id || nextId()
    if (state.indices[indexName]) {
      const existing = state.indices[indexName].docs.find((d) => d._id === docId)
      if (existing) existing._source = body
      else state.indices[indexName].docs.push({ _id: docId, _source: body })
    }
    return response({ _index: indexName, _id: docId, result: id ? 'updated' : 'created' })
  }

  if (action === '_bulk') return response(bulkWrite(config.data))

  return response({
    acknowledged: true,
    demo: true,
    method,
    path: pathname,
    note: 'This endpoint is simulated by es-console demo mode.'
  })
}

function existedInfo(indexName) {
  const idx = state.indices[indexName]
  if (!idx) return { error: { reason: 'index_not_found_exception' } }
  return {
    [indexName]: {
      aliases: {},
      mappings: idx.mappings,
      settings: idx.settings
    }
  }
}

/** Reset the in-memory store (useful for screenshots / repeatable demos). */
export function resetDemoState() {
  Object.keys(state.indices).forEach((key) => {
    if (!key.startsWith('demo-')) delete state.indices[key]
  })
  Object.keys(scrollStore).forEach((key) => delete scrollStore[key])
}

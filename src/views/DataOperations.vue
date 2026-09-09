<template>
  <div>
    <a-empty
      v-if="!store.isConfigured"
      description="请先在右上角配置 Elasticsearch 连接"
      style="margin-top: 80px"
    />

    <template v-else>
      <!-- 顶部：选择索引 -->
      <div class="page-card index-bar">
        <a-space wrap :size="12">
          <span class="label">目标索引</span>
          <a-select
            v-model:value="currentIndex"
            placeholder="请选择要写入/修改的索引"
            :options="indexOptions"
            show-search
            allow-clear
            style="width: 280px"
            :loading="loadingIndices"
            :filter-option="filterOption"
          />
          <a-button :loading="loadingIndices" @click="refreshIndices">
            <template #icon><ReloadOutlined /></template>
            刷新
          </a-button>
          <a-tag v-if="currentIndex" color="blue">已选中</a-tag>
          <a-tag v-else color="default">未选择索引</a-tag>
        </a-space>
      </div>

      <a-tabs v-model:activeKey="activeTab" type="card">
        <!-- ========== 新增 ========== -->
        <a-tab-pane key="create" tab="新增数据">
          <div class="page-card">
            <a-alert
              type="info"
              show-icon
              message="向索引写入新文档。推荐用「表单模式」填字段；需要批量写入时用 JSON 模式（支持数组）。"
              style="margin-bottom: 16px"
            />

            <a-radio-group v-model:value="createMode" button-style="solid" style="margin-bottom: 16px">
              <a-radio-button value="form">表单模式（推荐）</a-radio-button>
              <a-radio-button value="json">JSON 模式</a-radio-button>
            </a-radio-group>

            <template v-if="createMode === 'form'">
              <div v-for="(row, idx) in formFields" :key="idx" class="field-row">
                <a-input
                  v-model:value="row.key"
                  placeholder="字段名，如 title"
                  style="width: 160px"
                  allow-clear
                />
                <a-select v-model:value="row.type" style="width: 110px">
                  <a-select-option value="string">文本</a-select-option>
                  <a-select-option value="number">数字</a-select-option>
                  <a-select-option value="boolean">布尔</a-select-option>
                </a-select>
                <a-input
                  v-if="row.type !== 'boolean'"
                  v-model:value="row.value"
                  placeholder="字段值"
                  style="flex: 1; min-width: 120px"
                  allow-clear
                />
                <a-select v-else v-model:value="row.value" style="flex: 1; min-width: 120px">
                  <a-select-option value="true">true</a-select-option>
                  <a-select-option value="false">false</a-select-option>
                </a-select>
                <a-button
                  type="text"
                  danger
                  :disabled="formFields.length <= 1"
                  @click="removeField(idx)"
                >
                  删除
                </a-button>
              </div>
              <a-space style="margin: 8px 0 16px">
                <a-button @click="addField">
                  <template #icon><PlusOutlined /></template>
                  添加字段
                </a-button>
                <a-button type="link" @click="fillFormExample">填充示例</a-button>
              </a-space>
            </template>

            <template v-else>
              <a-textarea
                v-model:value="createJson"
                :rows="10"
                class="json-editor"
                placeholder='单条：
{ "title": "hello", "count": 1 }

批量：
[
  { "title": "a" },
  { "title": "b" }
]'
              />
              <a-button type="link" size="small" style="padding-left: 0; margin-bottom: 12px" @click="fillCreateJson">
                填充示例 JSON
              </a-button>
            </template>

            <a-button
              type="primary"
              size="large"
              :loading="creating"
              :disabled="!currentIndex"
              @click="handleCreate"
            >
              提交新增
            </a-button>

            <div v-if="createResult" class="result-section">
              <a-divider orientation="left">新增结果</a-divider>
              <a-result
                v-if="createResult.ok"
                status="success"
                :title="createResult.title"
                :sub-title="createResult.subTitle"
              >
                <template #extra>
                  <a-button v-if="createResult.id" @click="copyText(createResult.id)">复制 _id</a-button>
                  <a-button type="link" @click="createResult = null">关闭</a-button>
                </template>
              </a-result>
              <a-alert
                v-else
                type="error"
                show-icon
                :message="createResult.title"
                :description="createResult.detail"
              />
              <a-collapse v-if="createResult.raw" ghost style="margin-top: 8px">
                <a-collapse-panel key="raw" header="查看原始响应">
                  <div class="result-box">{{ formatJson(createResult.raw) }}</div>
                </a-collapse-panel>
              </a-collapse>
            </div>
          </div>
        </a-tab-pane>

        <!-- ========== 修改 ========== -->
        <a-tab-pane key="update" tab="修改数据">
          <div class="page-card">
            <a-alert
              type="info"
              show-icon
              message="根据文档 _id 修改内容。可先「加载文档」查看现有数据，改完后提交。提交会整份覆盖该文档。"
              style="margin-bottom: 16px"
            />

            <a-form layout="vertical" style="max-width: 640px">
              <a-form-item label="文档 _id" required>
                <a-input
                  v-model:value="updateId"
                  placeholder="输入要修改的文档 ID"
                  allow-clear
                  @pressEnter="loadDocForUpdate"
                />
              </a-form-item>
              <a-form-item>
                <a-button :disabled="!currentIndex || !updateId" :loading="loadingDoc" @click="loadDocForUpdate">
                  加载文档
                </a-button>
              </a-form-item>
            </a-form>

            <a-radio-group v-model:value="updateMode" button-style="solid" style="margin-bottom: 16px">
              <a-radio-button value="form">表单模式</a-radio-button>
              <a-radio-button value="json">JSON 模式</a-radio-button>
            </a-radio-group>

            <template v-if="updateMode === 'form'">
              <div v-for="(row, idx) in updateFields" :key="idx" class="field-row">
                <a-input v-model:value="row.key" placeholder="字段名" style="width: 160px" allow-clear />
                <a-select v-model:value="row.type" style="width: 110px">
                  <a-select-option value="string">文本</a-select-option>
                  <a-select-option value="number">数字</a-select-option>
                  <a-select-option value="boolean">布尔</a-select-option>
                </a-select>
                <a-input
                  v-if="row.type !== 'boolean'"
                  v-model:value="row.value"
                  placeholder="字段值"
                  style="flex: 1; min-width: 120px"
                  allow-clear
                />
                <a-select v-else v-model:value="row.value" style="flex: 1; min-width: 120px">
                  <a-select-option value="true">true</a-select-option>
                  <a-select-option value="false">false</a-select-option>
                </a-select>
                <a-button
                  type="text"
                  danger
                  :disabled="updateFields.length <= 1"
                  @click="updateFields.splice(idx, 1)"
                >
                  删除
                </a-button>
              </div>
              <a-button
                style="margin-bottom: 16px"
                @click="updateFields.push({ key: '', type: 'string', value: '' })"
              >
                <template #icon><PlusOutlined /></template>
                添加字段
              </a-button>
            </template>

            <template v-else>
              <a-textarea
                v-model:value="updateJson"
                :rows="10"
                class="json-editor"
                placeholder='修改后的完整文档 JSON，例如：
{ "title": "新标题", "status": "active" }'
              />
            </template>

            <div style="margin-top: 8px">
              <a-button
                type="primary"
                size="large"
                :loading="updating"
                :disabled="!currentIndex || !updateId"
                @click="handleUpdate"
              >
                提交修改
              </a-button>
            </div>

            <div v-if="updateResult" class="result-section">
              <a-divider orientation="left">修改结果</a-divider>
              <a-result
                v-if="updateResult.ok"
                status="success"
                :title="updateResult.title"
                :sub-title="updateResult.subTitle"
              >
                <template #extra>
                  <a-button type="link" @click="updateResult = null">关闭</a-button>
                </template>
              </a-result>
              <a-alert
                v-else
                type="error"
                show-icon
                :message="updateResult.title"
                :description="updateResult.detail"
              />
              <a-collapse v-if="updateResult.raw" ghost style="margin-top: 8px">
                <a-collapse-panel key="raw" header="查看原始响应">
                  <div class="result-box">{{ formatJson(updateResult.raw) }}</div>
                </a-collapse-panel>
              </a-collapse>
            </div>
          </div>
        </a-tab-pane>
      </a-tabs>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { message } from 'ant-design-vue'
import { PlusOutlined, ReloadOutlined } from '@ant-design/icons-vue'
import { useConfigStore } from '../stores/config'
import { getIndices, indexDoc, bulkIndex, getDocById } from '../api/es'

const store = useConfigStore()

const loadingIndices = ref(false)
const indices = ref([])
const currentIndex = ref(undefined)
const activeTab = ref('create')

const createMode = ref('form')
const formFields = ref([
  { key: '', type: 'string', value: '' },
  { key: '', type: 'string', value: '' }
])
const createJson = ref('')
const creating = ref(false)
const createResult = ref(null)

const updateId = ref('')
const updateMode = ref('form')
const updateFields = ref([{ key: '', type: 'string', value: '' }])
const updateJson = ref('')
const loadingDoc = ref(false)
const updating = ref(false)
const updateResult = ref(null)

const indexOptions = computed(() =>
  indices.value.map((i) => ({ label: i.index, value: i.index }))
)

function filterOption(input, option) {
  return (option?.label ?? '').toLowerCase().includes((input || '').toLowerCase())
}

function formatJson(obj) {
  try {
    return JSON.stringify(obj, null, 2)
  } catch {
    return String(obj)
  }
}

function copyText(text) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(String(text)).then(
      () => message.success('已复制'),
      () => message.info(String(text))
    )
  } else {
    message.info(String(text))
  }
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

function addField() {
  formFields.value.push({ key: '', type: 'string', value: '' })
}

function removeField(idx) {
  if (formFields.value.length > 1) formFields.value.splice(idx, 1)
}

function fillFormExample() {
  formFields.value = [
    { key: 'title', type: 'string', value: '示例标题' },
    { key: 'content', type: 'string', value: '这是一段测试内容' },
    { key: 'status', type: 'string', value: 'active' },
    { key: 'count', type: 'number', value: '1' },
    { key: 'published', type: 'boolean', value: 'true' }
  ]
}

function fillCreateJson() {
  createJson.value = JSON.stringify(
    {
      title: '示例文档',
      content: '这是一条测试数据',
      status: 'active',
      count: 1,
      created_at: new Date().toISOString()
    },
    null,
    2
  )
}

function buildDocFromFields(fields) {
  const doc = {}
  for (const row of fields) {
    const k = (row.key || '').trim()
    if (!k) continue
    if (row.type === 'number') {
      const n = Number(row.value)
      if (row.value === '' || Number.isNaN(n)) {
        throw new Error(`字段「${k}」不是有效数字`)
      }
      doc[k] = n
    } else if (row.type === 'boolean') {
      doc[k] = row.value === 'true' || row.value === true
    } else {
      doc[k] = row.value ?? ''
    }
  }
  if (Object.keys(doc).length === 0) {
    throw new Error('请至少填写一个字段')
  }
  return doc
}

function docToFields(doc) {
  if (!doc || typeof doc !== 'object') return [{ key: '', type: 'string', value: '' }]
  return Object.entries(doc).map(([key, val]) => {
    if (typeof val === 'number') return { key, type: 'number', value: String(val) }
    if (typeof val === 'boolean') return { key, type: 'boolean', value: val ? 'true' : 'false' }
    if (val !== null && typeof val === 'object') {
      return { key, type: 'string', value: JSON.stringify(val) }
    }
    return { key, type: 'string', value: val == null ? '' : String(val) }
  })
}

async function handleCreate() {
  if (!currentIndex.value) {
    message.warning('请先选择索引')
    return
  }

  creating.value = true
  createResult.value = null
  try {
    let data
    if (createMode.value === 'form') {
      data = buildDocFromFields(formFields.value)
    } else {
      if (!createJson.value.trim()) throw new Error('请输入 JSON 数据')
      try {
        data = JSON.parse(createJson.value)
      } catch {
        throw new Error('JSON 格式不正确，请检查括号与引号')
      }
    }

    let raw
    if (Array.isArray(data)) {
      if (data.length === 0) throw new Error('数组不能为空')
      raw = await bulkIndex(currentIndex.value, data)
      const hasError = !!raw.errors
      createResult.value = {
        ok: !hasError,
        title: hasError ? '批量新增完成（部分失败）' : `成功新增 ${data.length} 条`,
        subTitle: hasError ? '请展开原始响应查看失败项' : `索引：${currentIndex.value}`,
        raw
      }
      if (!hasError) message.success(`成功新增 ${data.length} 条`)
      else message.warning('部分文档写入失败')
    } else {
      raw = await indexDoc(currentIndex.value, data)
      createResult.value = {
        ok: true,
        title: '新增成功',
        subTitle: `索引：${currentIndex.value}`,
        id: raw._id,
        raw
      }
      message.success(`新增成功，_id: ${raw._id}`)
    }
  } catch (e) {
    createResult.value = { ok: false, title: '新增失败', detail: e.message }
    message.error(e.message)
  } finally {
    creating.value = false
  }
}

async function loadDocForUpdate() {
  if (!currentIndex.value) {
    message.warning('请先选择索引')
    return
  }
  if (!updateId.value.trim()) {
    message.warning('请输入文档 _id')
    return
  }

  loadingDoc.value = true
  updateResult.value = null
  try {
    const res = await getDocById(currentIndex.value, updateId.value.trim())
    const src = res._source || {}
    updateJson.value = JSON.stringify(src, null, 2)
    updateFields.value = docToFields(src)
    message.success('文档已加载，可直接修改后提交')
  } catch (e) {
    message.error('加载失败: ' + e.message)
  } finally {
    loadingDoc.value = false
  }
}

async function handleUpdate() {
  if (!currentIndex.value) {
    message.warning('请先选择索引')
    return
  }
  if (!updateId.value.trim()) {
    message.warning('请输入文档 _id')
    return
  }

  updating.value = true
  updateResult.value = null
  try {
    let data
    if (updateMode.value === 'form') {
      data = buildDocFromFields(updateFields.value)
    } else {
      if (!updateJson.value.trim()) throw new Error('请输入 JSON 数据')
      try {
        data = JSON.parse(updateJson.value)
      } catch {
        throw new Error('JSON 格式不正确')
      }
      if (Array.isArray(data) || typeof data !== 'object' || data === null) {
        throw new Error('修改内容必须是一个 JSON 对象')
      }
    }

    const raw = await indexDoc(currentIndex.value, data, updateId.value.trim())
    updateResult.value = {
      ok: true,
      title: '修改成功',
      subTitle: `索引：${currentIndex.value}，_id：${raw._id}，结果：${raw.result || 'updated'}`,
      raw
    }
    message.success('修改成功')
  } catch (e) {
    updateResult.value = { ok: false, title: '修改失败', detail: e.message }
    message.error(e.message)
  } finally {
    updating.value = false
  }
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
.index-bar .label {
  font-weight: 500;
  color: var(--text-primary);
}
.field-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.result-section {
  margin-top: 24px;
}
</style>

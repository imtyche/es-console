<template>
  <a-modal
    :open="open"
    title="连接管理"
    width="720px"
    :closable="canClose"
    :maskClosable="canClose"
    :keyboard="canClose"
    :footer="null"
    @cancel="handleCancel"
  >
    <!-- 连接列表 -->
    <div v-if="!editing" class="conn-list-wrap">
      <a-alert
        v-if="!canClose"
        type="info"
        show-icon
        message="首次使用请至少添加一个 Elasticsearch 连接"
        style="margin-bottom: 12px"
      />

      <a-empty v-if="store.connections.length === 0" description="暂无连接">
        <a-button type="primary" @click="startAdd">添加连接</a-button>
      </a-empty>

      <template v-else>
        <a-list item-layout="horizontal" :data-source="store.connections" bordered>
          <template #renderItem="{ item }">
            <a-list-item>
              <template #actions>
                <a-button
                  type="link"
                  size="small"
                  :disabled="item.id === store.activeId"
                  @click="switchTo(item.id)"
                >
                  {{ item.id === store.activeId ? '当前使用' : '切换' }}
                </a-button>
                <a-button type="link" size="small" @click="startEdit(item)">编辑</a-button>
                <a-popconfirm
                  title="确定删除此连接？"
                  ok-text="删除"
                  cancel-text="取消"
                  @confirm="remove(item.id)"
                >
                  <a-button type="link" size="small" danger>删除</a-button>
                </a-popconfirm>
              </template>
              <a-list-item-meta>
                <template #title>
                  <a-space>
                    <span>{{ item.name }}</span>
                    <a-tag v-if="item.id === store.activeId" color="blue">当前</a-tag>
                  </a-space>
                </template>
                <template #description>
                  <span class="conn-url">{{ item.url }}</span>
                  <span v-if="item.username" class="conn-user"> · 用户: {{ item.username }}</span>
                </template>
              </a-list-item-meta>
            </a-list-item>
          </template>
        </a-list>

        <div style="margin-top: 16px; text-align: right">
          <a-space>
            <a-button type="primary" @click="startAdd">添加连接</a-button>
            <a-button v-if="canClose" @click="emit('update:open', false)">关闭</a-button>
          </a-space>
        </div>
      </template>
    </div>

    <!-- 新增 / 编辑表单 -->
    <div v-else>
      <a-form layout="vertical" :model="form">
        <a-form-item label="连接名称" required>
          <a-input
            v-model:value="form.name"
            placeholder="例如：本地开发 / 测试集群"
            allow-clear
          />
        </a-form-item>
        <a-form-item label="ES 地址" required>
          <a-input
            v-model:value="form.url"
            placeholder="例如: http://localhost:9200"
            allow-clear
            @pressEnter="handleSave"
          />
        </a-form-item>
        <a-form-item label="用户名（可选）">
          <a-input v-model:value="form.username" placeholder="elastic" allow-clear />
        </a-form-item>
        <a-form-item label="密码（可选）">
          <a-input-password
            v-model:value="form.password"
            placeholder="密码"
            allow-clear
            @pressEnter="handleSave"
          />
        </a-form-item>
      </a-form>

      <a-alert
        v-if="errorMsg"
        type="error"
        :message="errorMsg"
        show-icon
        style="margin-bottom: 12px"
      />

      <a-space>
        <a-button type="primary" :loading="loading" @click="handleSave">
          保存并测试连接
        </a-button>
        <a-button :disabled="loading" @click="cancelEdit">返回列表</a-button>
      </a-space>
    </div>
  </a-modal>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { message } from 'ant-design-vue'
import { useConfigStore } from '../stores/config'
import { testConnection } from '../api/es'

const props = defineProps({
  open: Boolean
})
const emit = defineEmits(['update:open', 'success'])

const store = useConfigStore()
const loading = ref(false)
const errorMsg = ref('')
const editing = ref(false)
const editId = ref(null)

const form = reactive({
  name: '',
  url: '',
  username: '',
  password: ''
})

const canClose = computed(() => store.isConfigured)

watch(
  () => props.open,
  (val) => {
    if (val) {
      errorMsg.value = ''
      if (store.connections.length === 0) {
        startAdd()
      } else {
        editing.value = false
        editId.value = null
      }
    }
  }
)

function startAdd() {
  editing.value = true
  editId.value = null
  form.name = ''
  form.url = ''
  form.username = ''
  form.password = ''
  errorMsg.value = ''
}

function startEdit(item) {
  editing.value = true
  editId.value = item.id
  form.name = item.name || ''
  form.url = item.url || ''
  form.username = item.username || ''
  form.password = item.password || ''
  errorMsg.value = ''
}

function cancelEdit() {
  if (store.connections.length === 0) {
    message.warning('请至少添加一个连接')
    return
  }
  editing.value = false
  editId.value = null
  errorMsg.value = ''
}

function switchTo(id) {
  store.setActive(id)
  message.success('已切换连接')
  emit('success')
}

function remove(id) {
  const wasActive = store.activeId === id
  store.removeConnection(id)
  message.success('已删除')
  if (wasActive) emit('success')
  if (store.connections.length === 0) {
    startAdd()
  }
}

async function handleSave() {
  const name = (form.name || '').trim()
  const url = (form.url || '').trim()
  if (!url) {
    errorMsg.value = '请填写 ES 地址'
    return
  }
  if (!/^https?:\/\//i.test(url)) {
    errorMsg.value = '地址需以 http:// 或 https:// 开头'
    return
  }

  loading.value = true
  errorMsg.value = ''
  try {
    const payload = {
      name: name || url.replace(/^https?:\/\//, ''),
      url,
      username: (form.username || '').trim(),
      password: form.password || ''
    }

    if (editId.value) {
      store.updateConnection(editId.value, payload)
      store.setActive(editId.value)
    } else {
      store.addConnection(payload)
    }

    const info = await testConnection()
    message.success(
      `连接成功！集群: ${info.cluster_name || 'unknown'}（版本 ${info.version?.number || '-'}）`
    )
    editing.value = false
    editId.value = null
    emit('success')
  } catch (e) {
    errorMsg.value = e.message || '连接失败，请检查地址、鉴权与 CORS'
  } finally {
    loading.value = false
  }
}

function handleCancel() {
  if (!canClose.value) {
    message.warning('请先添加至少一个 Elasticsearch 连接')
    return
  }
  emit('update:open', false)
}
</script>

<style scoped>
.conn-url {
  word-break: break-all;
}
.conn-user {
  color: var(--text-secondary);
}
</style>

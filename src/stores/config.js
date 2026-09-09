import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

function genId() {
  return 'conn_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8)
}

export const useConfigStore = defineStore(
  'config',
  () => {
    // 多连接列表
    const connections = ref([])
    // 当前激活的连接 id
    const activeId = ref(null)
    const theme = ref('light')

    // 当前激活连接（API 层读 esConfig）
    const esConfig = computed(() => {
      if (!activeId.value || !connections.value.length) return null
      return connections.value.find((c) => c.id === activeId.value) || null
    })

    const isConfigured = computed(() => !!(esConfig.value && esConfig.value.url))

    const activeConnection = computed(() => esConfig.value)

    const connectionOptions = computed(() =>
      connections.value.map((c) => ({
        label: `${c.name || '未命名'} (${c.url})`,
        value: c.id
      }))
    )

    function addConnection(payload) {
      const item = {
        id: genId(),
        name: (payload.name || '').trim() || (payload.url || '').replace(/^https?:\/\//, '') || '未命名',
        url: (payload.url || '').replace(/\/$/, ''),
        username: payload.username || '',
        password: payload.password || ''
      }
      connections.value.push(item)
      activeId.value = item.id
      return item
    }

    function updateConnection(id, payload) {
      const idx = connections.value.findIndex((c) => c.id === id)
      if (idx < 0) return null
      const prev = connections.value[idx]
      connections.value[idx] = {
        ...prev,
        name: (payload.name || '').trim() || prev.name,
        url: (payload.url || '').replace(/\/$/, ''),
        username: payload.username || '',
        password: payload.password !== undefined ? payload.password : prev.password
      }
      return connections.value[idx]
    }

    function removeConnection(id) {
      const idx = connections.value.findIndex((c) => c.id === id)
      if (idx < 0) return
      connections.value.splice(idx, 1)
      if (activeId.value === id) {
        activeId.value = connections.value[0]?.id || null
      }
    }

    function setActive(id) {
      if (connections.value.some((c) => c.id === id)) {
        activeId.value = id
      }
    }

    // 兼容旧调用：更新当前或新增
    function setConfig(config) {
      if (activeId.value && connections.value.some((c) => c.id === activeId.value)) {
        updateConnection(activeId.value, config)
      } else {
        addConnection(config)
      }
    }

    function clearConfig() {
      connections.value = []
      activeId.value = null
    }

    function toggleTheme() {
      theme.value = theme.value === 'light' ? 'dark' : 'light'
      document.documentElement.setAttribute('data-theme', theme.value)
    }

    function applyTheme() {
      document.documentElement.setAttribute('data-theme', theme.value || 'light')
    }

    return {
      connections,
      activeId,
      theme,
      esConfig,
      activeConnection,
      isConfigured,
      connectionOptions,
      addConnection,
      updateConnection,
      removeConnection,
      setActive,
      setConfig,
      clearConfig,
      toggleTheme,
      applyTheme
    }
  },
  {
    persist: {
      key: 'es-console-config',
      pick: ['connections', 'activeId', 'theme']
    }
  }
)

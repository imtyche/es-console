import { createApp } from 'vue'
import { createPinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import Antd from 'ant-design-vue'
import 'ant-design-vue/dist/reset.css'
import App from './App.vue'
import './styles/theme.css'
import { useConfigStore } from './stores/config'
import { isDemoMode, DEMO_CONNECTION } from './api/mock'

const app = createApp(App)
const pinia = createPinia()
pinia.use(piniaPluginPersistedstate)

app.use(pinia)
app.use(Antd)

// The public demo starts with a ready-made mock connection, so visitors never
// need to enter (or expose) real Elasticsearch credentials.
const configStore = useConfigStore(pinia)
if (isDemoMode() && configStore.connections.length === 0) {
  configStore.addConnection(DEMO_CONNECTION)
}

app.mount('#app')

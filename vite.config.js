import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  // 如遇 CORS 问题，可取消下方注释并修改 target 为实际 ES 地址，
  // 然后把前端配置的 ES 地址改为 http://localhost:5173（同源代理）
  // server: {
  //   proxy: {
  //     '/es': {
  //       target: 'http://localhost:9200',
  //       changeOrigin: true,
  //       rewrite: (path) => path.replace(/^\/es/, '')
  //     }
  //   }
  // }
})

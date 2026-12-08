import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url))
      }
    },
    server: {
      host: true,
      port: 5173,
      // Windows 下编辑器/脚本的原子写入会生成 .xxx.tmpdir 临时文件，
      // 监听它们会导致 EBUSY 并让 dev server 直接退出，这里统一忽略
      watch: {
        ignored: [
          '**/.*.tmpdir/**',
          '**/*.tmp',
          '**/*.tmpdir/**',
          '**/node_modules/**',
          '**/dist/**'
        ]
      },
      // 开发环境把 /api 代理到后端，避免跨域
      proxy: {
        '/api': {
          target: env.VITE_PROXY_TARGET || 'http://localhost:8080',
          changeOrigin: true
        }
      }
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 1500
    }
  }
})

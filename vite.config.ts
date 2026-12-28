import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'

// 手动多入口：sidepanel + options 两个 HTML 面外加提醒小窗 panel；manifest 由 public/ 原样拷贝。
// base 必须是 './'：扩展页走 chrome-extension:// 协议，绝对路径资源会 404。
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        sidepanel: resolve(__dirname, 'sidepanel.html'),
        options: resolve(__dirname, 'options.html'),
        panel: resolve(__dirname, 'panel.html'),
        background: resolve(__dirname, 'src/background/index.ts'),
      },
      output: {
        // background 必须落在 dist 根目录的 background.js（manifest 引用），其余进 assets
        entryFileNames: chunk =>
          chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js',
      },
    },
  },
})

import { defineConfig, loadEnv, type PluginOption } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyTarget = env.VITE_BACKEND_URL || 'http://localhost:8000'

  const plugins: PluginOption[] = [react()]

  // Bundle analyzer — enabled with ANALYZE=true npm run build
  if (env.ANALYZE === 'true' || process.env.ANALYZE === 'true') {
    plugins.push(
      visualizer({
        filename: 'dist/bundle-report.html',
        template: 'treemap',
        gzipSize: true,
        brotliSize: true,
        open: false,
      }) as unknown as PluginOption,
    )
  }

  return {
    plugins,
    css: {
      postcss: './postcss.config.js',
    },
    server: {
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
          secure: true,
        },
      },
    },
    build: {
      sourcemap: mode !== 'production',
      chunkSizeWarningLimit: 1500,
      rollupOptions: {
        output: {
          manualChunks(moduleId) {
            if (!moduleId.includes('node_modules')) return undefined
            if (/node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/.test(moduleId)) return 'react'
            if (moduleId.includes('@monaco-editor') || moduleId.includes('monaco-editor')) return 'monaco'
            if (moduleId.includes('framer-motion')) return 'motion'
            if (moduleId.includes('@supabase')) return 'supabase'
            if (moduleId.includes('jspdf') || moduleId.includes('jszip')) return 'pdf'
            return undefined
          },
        },
      },
    },
  }
})

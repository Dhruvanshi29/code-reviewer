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
      rolldownOptions: {
        output: {
          codeSplitting: {
            // A group also takes in what its modules import, so React must win
            // over the 4.5 MB editor or every page has to download the editor.
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]|vite[\\/]preload-helper/, priority: 30 },
              { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
              { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/, priority: 20 },
              { name: 'monaco', test: /node_modules[\\/](@monaco-editor|monaco-editor)[\\/]/, priority: 10 },
              { name: 'pdf', test: /node_modules[\\/](jspdf|jszip)[\\/]/, priority: 10 },
            ],
          },
        },
      },
    },
  }
})

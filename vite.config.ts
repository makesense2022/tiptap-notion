import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import { resolve } from 'node:path'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const isDemo = mode === 'demo'

  return {
    plugins: [react()],
    publicDir: isDemo ? 'public' : false,
    build: isDemo
      ? {
        outDir: 'dist-demo',
        emptyOutDir: true,
      }
      : {
        lib: {
          entry: resolve(__dirname, 'src/Editor/index.tsx'),
          name: 'TiptapEditor',
          fileName: 'tiptap-editor',
          formats: ['es', 'umd'],
        },
        rollupOptions: {
          external: ['react', 'react-dom', 'react/jsx-runtime'],
          output: {
            exports: 'named',
            globals: {
              react: 'React',
              'react-dom': 'ReactDOM',
              'react/jsx-runtime': 'jsxRuntime',
            },
          },
        },
      },
    server: {
      port: 5173,
      open: false,
    },
  }
})

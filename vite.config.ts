import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createMemoryStore, handleUsage } from './api/_usage-core'

/**
 * Serves /api/usage while developing, against an in-memory counter.
 *
 * The deployed app answers this route with a Vercel function, so without this
 * the studio would have nothing to talk to locally. The responses are
 * identical, which means the local run exercises the same client code.
 */
function usageLimitDevServer(): Plugin {
  const store = createMemoryStore()
  let env: Record<string, string | undefined> = {}

  return {
    name: 'doodlevelse:usage-limit',
    configResolved(config) {
      // Read .env as well, so DAILY_GENERATION_LIMIT can be set the same way
      // as everything else.
      env = { ...loadEnv(config.mode, config.envDir, ''), ...process.env }
    },
    configureServer(server) {
      server.middlewares.use('/api/usage', async (req, res) => {
        const { status, body } = await handleUsage(
          { method: req.method ?? 'GET', headers: req.headers },
          env,
          store,
        )
        res.statusCode = status
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(JSON.stringify(body))
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), usageLimitDevServer()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
  },
})

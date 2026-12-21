import { defineConfig, loadEnv, type Plugin } from 'vite'
import path from 'path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'

/** Plain `vite` doesn't run the api folder, so serve the sign-up code endpoint in development. */
const otpInDev = (): Plugin => ({
  name: 'msika-otp-dev',
  apply: 'serve',
  configureServer(server) {
    const env = loadEnv(server.config.mode, process.cwd(), '')
    server.middlewares.use('/api/otp', async (req, res) => {
      for (const [k, v] of Object.entries(env)) process.env[k] ??= v
      const chunks: Buffer[] = []
      for await (const c of req) chunks.push(c as Buffer)
      const reply = {
        status(code: number) { res.statusCode = code; return reply },
        json(data: unknown) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(data)) },
      }
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString() || '{}')
        const mod = await server.ssrLoadModule('/api/otp.ts')
        await mod.default(Object.assign(req, { body }), reply)
      } catch (err) {
        console.error('[otp dev]', err)
        reply.status(500).json({ error: 'Something went wrong. Please try again.' })
      }
    })
  },
})

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    otpInDev(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  assetsInclude: ['**/*.svg', '**/*.csv'],
  server: {
    port: 5175,  // Change this to 5174, 5175, etc. for other projects
  },
  build: {
    chunkSizeWarningLimit: 1600,
  },
})

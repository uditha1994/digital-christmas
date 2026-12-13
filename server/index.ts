import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import { adminKey } from './admin.ts'
import { config, lanAddresses, uploadsDir } from './config.ts'
import { api, apiErrors } from './routes.ts'
import { attachRealtime } from './realtime.ts'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 'loopback')

app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff')
  res.set('Referrer-Policy', 'same-origin')
  next()
})

app.use('/api', api, apiErrors)

// uploaded selfies are content-addressed (uuid names) → cache forever
fs.mkdirSync(uploadsDir(), { recursive: true })
app.use('/uploads', express.static(uploadsDir(), { immutable: true, maxAge: '365d', index: false }), (_req, res) => {
  res.status(404).end()
})

if (config.isProd) {
  // hashed build assets never change → cache forever; everything else briefly
  app.use('/assets', express.static(path.join(config.distDir, 'assets'), { immutable: true, maxAge: '365d' }))
  app.use(express.static(config.distDir, { index: false, maxAge: '1h' }))
  // SPA fallback for /tree, /control, …
  app.get(/^\/(?!api|uploads|socket\.io).*/, (_req, res) => res.sendFile(path.join(config.distDir, 'index.html')))
}

const server = http.createServer(app)
attachRealtime(server)

server.listen(config.port, '0.0.0.0', () => {
  const webPort = config.isProd ? config.port : 5173
  const lan = lanAddresses()
  console.log(`\n  ✦ Wish Tree server on :${config.port}${config.isProd ? '' : ' (API — open the Vite URL below)'}`)
  console.log(`    Tree display  → http://localhost:${webPort}/tree?qr=1`)
  if (config.publicUrl) console.log(`    Guests (web)  → ${config.publicUrl}/control   ← in the QR code`)
  for (const ip of lan) console.log(`    Guests (LAN)  → http://${ip}:${webPort}/control`)
  console.log(`    Admin         → http://localhost:${webPort}/admin  (key: ${adminKey})`)
  console.log('')
})

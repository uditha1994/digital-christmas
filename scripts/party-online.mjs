#!/usr/bin/env node
/**
 * npm run party:online
 *
 * Runs the party from this laptop and puts it on the internet for free:
 *   1. builds the app
 *   2. opens a Cloudflare quick tunnel (https://<random>.trycloudflare.com → this laptop)
 *   3. starts the server with that address, so the join QR on the tree points to it
 *   4. keeps the Mac awake until you press Ctrl+C
 * Guests can then join from mobile data as well as the party Wi-Fi, over https
 * (so the live selfie camera works on every phone). Wishes and photos stay in
 * ./data on this laptop. The address changes every time you start it.
 */
import { spawn, spawnSync } from 'node:child_process'

const PORT = Number(process.env.PORT ?? 3000)
const children = []
const say = (msg = '') => console.log(msg)

function run(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { stdio: 'inherit', ...opts })
  children.push(child)
  return child
}

function shutdown(code = 0) {
  for (const c of children) if (c.exitCode === null) c.kill('SIGTERM')
  setTimeout(() => process.exit(code), 300)
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

// ── 0. cloudflared present? ──
if (spawnSync('cloudflared', ['--version'], { stdio: 'ignore' }).status !== 0) {
  say('\n  cloudflared is not installed. Install it once with:\n\n    brew install cloudflared\n')
  say('  (Windows: winget install --id Cloudflare.cloudflared)\n')
  process.exit(1)
}

// ── 1. build ──
say('\n  ✦ Building the Wish Tree…\n')
if (spawnSync('npm', ['run', 'build'], { stdio: 'inherit' }).status !== 0) process.exit(1)

// ── 2. tunnel ──
say('\n  ✦ Opening a Cloudflare tunnel…')
const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], {
  stdio: ['ignore', 'pipe', 'pipe'],
})
children.push(tunnel)

const publicUrl = await new Promise((resolve) => {
  const timer = setTimeout(() => resolve(null), 45_000)
  const scan = (buf) => {
    const m = String(buf).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)
    if (m) {
      clearTimeout(timer)
      resolve(m[0])
    }
  }
  tunnel.stdout.on('data', scan)
  tunnel.stderr.on('data', scan)
  tunnel.on('exit', () => {
    clearTimeout(timer)
    resolve(null)
  })
})

if (!publicUrl) {
  say('\n  ⚠ Could not open the Cloudflare tunnel (no internet, or Cloudflare is busy).')
  say('    Starting on the local Wi-Fi only — guests must join the same network.\n')
} else {
  // keep reading the tunnel's logs so its pipe never fills up; only surface real errors
  const quiet = (buf) => {
    for (const line of String(buf).split('\n')) if (/\bERR\b/.test(line) && !/context canceled|origin certificate path/.test(line)) console.error('  [tunnel]', line.trim())
  }
  tunnel.stdout.on('data', quiet)
  tunnel.stderr.on('data', quiet)
  tunnel.on('exit', (code) => {
    if (code !== null) say(`\n  ⚠ The Cloudflare tunnel stopped (code ${code}). Restart with npm run party:online.\n`)
  })
}

// ── 3. server ──
const server = run('npm', ['start'], { env: { ...process.env, PORT: String(PORT), ...(publicUrl ? { PUBLIC_URL: publicUrl } : {}) } })
server.on('exit', (code) => shutdown(code ?? 0))

// ── 4. keep the Mac awake (display + system) while the party runs ──
if (process.platform === 'darwin') {
  const awake = spawn('caffeinate', ['-dis', '-w', String(process.pid)], { stdio: 'ignore' })
  children.push(awake)
}

if (publicUrl) {
  setTimeout(() => {
    say('  ┌──────────────────────────────────────────────────────────────')
    say(`  │  🎄 Online!  Guests: ${publicUrl}/control`)
    say(`  │  Tree screen: http://localhost:${PORT}/tree?qr=1  (QR shows the link above)`)
    say('  │  Keep this window open. Ctrl+C ends the party.')
    say('  └──────────────────────────────────────────────────────────────\n')
  }, 2500)
}

#!/usr/bin/env node
/**
 * npm run party:online
 *
 * Runs the party from this laptop and puts it on the internet for free:
 *   1. builds the app
 *   2. opens a Cloudflare tunnel to this laptop:
 *        • your own domain, if party.config.json names one and the tunnel is set
 *          up (see README → "Use your own domain") — the link never changes
 *        • otherwise a quick tunnel, https://<random>.trycloudflare.com (new each run)
 *   3. starts the server with that address, so the join QR on the tree points to it
 *   4. keeps the Mac awake until you press Ctrl+C
 * Guests can then join from mobile data as well as the party Wi-Fi, over https
 * (so the live selfie camera works on every phone). Wishes and photos stay in
 * ./data on this laptop.
 *
 * Flags: --quick  ignore the custom domain this time · --skip-build  reuse dist/
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const PORT = Number(process.env.PORT ?? 3000)
const args = new Set(process.argv.slice(2))
const CF_DIR = path.join(os.homedir(), '.cloudflared')
const children = []
const say = (msg = '') => console.log(msg)

function run(cmd, args, opts = {}) {
  const child = spawn(cmd, args, { stdio: 'inherit', ...opts })
  children.push(child)
  return child
}

let stopping = false
function shutdown(code = 0) {
  stopping = true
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

// ── custom domain settings: party.config.json, overridable with PARTY_DOMAIN / PARTY_TUNNEL ──
function readConfig() {
  let file = {}
  try {
    file = JSON.parse(readFileSync(new URL('../party.config.json', import.meta.url), 'utf8'))
  } catch {
    /* no config file → quick tunnel */
  }
  const domain = String(process.env.PARTY_DOMAIN ?? file.domain ?? '')
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .toLowerCase()
  const tunnel = String(process.env.PARTY_TUNNEL ?? file.tunnel ?? 'wish-tree').trim()
  return { domain, tunnel }
}
const cfg = readConfig()
const wantDomain = cfg.domain && !args.has('--quick')

const cfJson = (cmdArgs) => {
  const r = spawnSync('cloudflared', cmdArgs, { encoding: 'utf8' })
  if (r.status !== 0) return { ok: false, err: (r.stderr || r.stdout || '').trim() }
  try {
    return { ok: true, value: JSON.parse(r.stdout) }
  } catch {
    return { ok: false, err: r.stdout.trim() }
  }
}

function domainHelp(reason) {
  say(`\n  ⚠ ${reason}`)
  say(`    To use https://${cfg.domain} (free), do this once — see README → "Use your own domain":`)
  say(`      1. add ${cfg.domain} to a free Cloudflare account and switch its nameservers to Cloudflare`)
  say('      2. cloudflared tunnel login        (opens the browser; pick the domain)')
  say('      3. npm run party:online            (creates the tunnel and the DNS record by itself)')
  say('    Using a temporary trycloudflare.com link for now.\n')
}

/**
 * Finds (or creates, the first time) the named tunnel and points the domain at it.
 * Returns the tunnel id, or null when the domain isn't set up yet.
 */
function prepareNamedTunnel() {
  const cert = process.env.TUNNEL_ORIGIN_CERT ?? path.join(CF_DIR, 'cert.pem')
  if (!existsSync(cert)) {
    domainHelp('This Mac is not logged in to Cloudflare yet.')
    return null
  }
  const list = cfJson(['tunnel', 'list', '--output', 'json', '--name', cfg.tunnel])
  if (!list.ok) {
    domainHelp(`Could not reach Cloudflare to look up the "${cfg.tunnel}" tunnel: ${list.err.split('\n').pop()}`)
    return null
  }
  let id = list.value.find((t) => t.name === cfg.tunnel)?.id
  if (!id) {
    say(`\n  ✦ First time: creating the "${cfg.tunnel}" tunnel for ${cfg.domain}…`)
    const made = spawnSync('cloudflared', ['tunnel', 'create', cfg.tunnel], { stdio: 'inherit' })
    const again = cfJson(['tunnel', 'list', '--output', 'json', '--name', cfg.tunnel])
    id = again.ok ? again.value.find((t) => t.name === cfg.tunnel)?.id : undefined
    if (made.status !== 0 || !id) {
      domainHelp(`Could not create the "${cfg.tunnel}" tunnel.`)
      return null
    }
    say(`  ✦ Pointing ${cfg.domain} at the tunnel…`)
    const route = spawnSync('cloudflared', ['tunnel', 'route', 'dns', cfg.tunnel, cfg.domain], { stdio: 'inherit' })
    if (route.status !== 0) {
      say(`\n  ⚠ Could not add the DNS record. In the Cloudflare dashboard, delete any existing record for`)
      say(`    ${cfg.domain}, then run:  cloudflared tunnel route dns ${cfg.tunnel} ${cfg.domain}\n`)
      return null
    }
  }
  if (!existsSync(path.join(CF_DIR, `${id}.json`))) {
    domainHelp(`The "${cfg.tunnel}" tunnel exists, but its key file (~/.cloudflared/${id}.json) is not on this Mac — it was created on another computer. Copy that file here, or delete the tunnel in Cloudflare and run again.`)
    return null
  }
  return id
}

/** Starts cloudflared; resolves with the public URL once it's reachable, or null. */
function openTunnel(tunnelArgs, isReady) {
  const tunnel = spawn('cloudflared', ['tunnel', '--no-autoupdate', ...tunnelArgs], { stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(tunnel)
  return new Promise((resolve) => {
    const done = (url) => {
      clearTimeout(timer)
      tunnel.stdout.off('data', scan)
      tunnel.stderr.off('data', scan)
      if (!url && tunnel.exitCode === null) tunnel.kill('SIGTERM')
      resolve(url ? { tunnel, url } : null)
    }
    const timer = setTimeout(() => done(null), 45_000)
    const scan = (buf) => {
      const url = isReady(String(buf))
      if (url) done(url)
    }
    tunnel.stdout.on('data', scan)
    tunnel.stderr.on('data', scan)
    tunnel.on('exit', () => done(null))
  })
}

// ── 1. build ──
if (!args.has('--skip-build')) {
  say('\n  ✦ Building the Wish Tree…\n')
  if (spawnSync('npm', ['run', 'build'], { stdio: 'inherit' }).status !== 0) process.exit(1)
}

// ── 2. tunnel ──
let opened = null
if (wantDomain) {
  const id = prepareNamedTunnel()
  if (id) {
    say(`\n  ✦ Connecting https://${cfg.domain}…`)
    opened = await openTunnel(['run', '--url', `http://localhost:${PORT}`, id], (text) =>
      /Registered tunnel connection/.test(text) ? `https://${cfg.domain}` : null,
    )
    if (!opened) domainHelp(`The "${cfg.tunnel}" tunnel did not connect within 45 s.`)
  }
}
if (!opened) {
  say('\n  ✦ Opening a Cloudflare tunnel…')
  opened = await openTunnel(['--url', `http://localhost:${PORT}`], (text) => text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)?.[0])
}
const publicUrl = opened?.url ?? null
const tunnel = opened?.tunnel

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
    if (code !== null && !stopping) say(`\n  ⚠ The Cloudflare tunnel stopped (code ${code}). Restart with npm run party:online.\n`)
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

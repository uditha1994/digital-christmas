import os from 'node:os'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')

export const config = {
  isProd: process.env.NODE_ENV === 'production',
  // In dev the API sits behind Vite (which owns PORT), so it uses API_PORT.
  port: Number(
    process.env.NODE_ENV === 'production' ? (process.env.PORT ?? 3000) : (process.env.API_PORT ?? 3001),
  ),
  dataDir: path.resolve(process.env.DATA_DIR ?? path.join(root, 'data')),
  distDir: path.join(root, 'dist'),
  /** Admin page key. If unset, one is generated and saved to data/admin.key. */
  adminKey: process.env.ADMIN_KEY ?? '',
  /** Public https address (e.g. a Cloudflare tunnel) — shown in the join QR instead of the LAN address. */
  publicUrl: parsePublicUrl(process.env.PUBLIC_URL),
  /** Max wishes per client IP per minute (protects against button mashing / abuse). */
  rateLimitPerMinute: Number(process.env.RATE_LIMIT_PER_MINUTE ?? 8),
}

function parsePublicUrl(raw: string | undefined): string | null {
  if (!raw) return null
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    return url.origin
  } catch {
    return null
  }
}

export const uploadsDir = () => path.join(config.dataDir, 'uploads')

/** Non-internal IPv4 addresses so the tree can show a QR code guests can actually reach. */
export function lanAddresses(): string[] {
  const out: string[] = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list ?? []) {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address)
    }
  }
  // prefer typical home/office ranges first
  return out.sort((a, b) => score(b) - score(a))
}
const score = (ip: string) => (ip.startsWith('192.168.') ? 3 : ip.startsWith('10.') ? 2 : ip.startsWith('172.') ? 1 : 0)

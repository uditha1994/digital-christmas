import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { starShape } from '../scene/textures.ts'

/**
 * Shared geometries & materials for every decoration on the tree.
 * Built lazily once and reused by ambient decorations and wish ornaments,
 * so 300 ornaments still mean a handful of GPU buffers.
 */
const cache = new Map<string, unknown>()
function once<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make())
  return cache.get(key) as T
}

// ───────────── Geometries ─────────────
export const geo = {
  sphere: () => once('g:sphere', () => new THREE.SphereGeometry(1, 40, 28)),
  cap: () => once('g:cap', () => new THREE.CylinderGeometry(0.22, 0.26, 0.22, 20)),
  loop: () => once('g:loop', () => new THREE.TorusGeometry(0.12, 0.035, 8, 20)),
  box: () => once('g:box', () => new THREE.BoxGeometry(1, 1, 1)),
  star: () =>
    once('g:star', () => {
      const g = new THREE.ExtrudeGeometry(starShape(1, 0.46), {
        depth: 0.28,
        bevelEnabled: true,
        bevelThickness: 0.12,
        bevelSize: 0.08,
        bevelSegments: 3,
      })
      g.center()
      return g
    }),
  bell: () =>
    once('g:bell', () => {
      const pts = [
        [0.0, 1.0], [0.12, 0.98], [0.22, 0.9], [0.3, 0.72], [0.34, 0.5], [0.4, 0.28],
        [0.52, 0.12], [0.62, 0.02], [0.6, -0.04], [0.0, -0.02],
      ].map(([x, y]) => new THREE.Vector2(x, y))
      const g = new THREE.LatheGeometry(pts, 40)
      g.translate(0, -0.5, 0)
      return g
    }),
  finial: () =>
    once('g:finial', () => {
      // teardrop "aurora" ornament with a pointed tail
      const pts: THREE.Vector2[] = []
      for (let i = 0; i <= 32; i++) {
        const t = i / 32
        const y = 1 - t * 2.4
        const r = t < 0.55 ? Math.sin((t / 0.55) * Math.PI * 0.5) * 0.62 : Math.pow(1 - (t - 0.55) / 0.45, 1.6) * 0.62
        pts.push(new THREE.Vector2(Math.max(r, 0.001), y))
      }
      const g = new THREE.LatheGeometry(pts, 40)
      g.translate(0, 0.2, 0)
      return g
    }),
  candy: () =>
    once('g:candy', () => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0.2, 0),
        new THREE.Vector3(0, 0.7, 0),
        new THREE.Vector3(0.12, 0.98, 0),
        new THREE.Vector3(0.36, 1.02, 0),
        new THREE.Vector3(0.5, 0.82, 0),
        new THREE.Vector3(0.5, 0.62, 0),
      ])
      return new THREE.TubeGeometry(curve, 64, 0.085, 12, false)
    }),
  snowflake: () =>
    once('g:snowflake', () => {
      const parts: THREE.BufferGeometry[] = []
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const arm = new THREE.BoxGeometry(0.07, 1, 0.05)
        arm.translate(0, 0.5, 0)
        arm.rotateZ(a)
        parts.push(arm)
        for (const [d, len] of [[0.45, 0.3], [0.72, 0.2]] as const) {
          for (const side of [-1, 1]) {
            const b = new THREE.BoxGeometry(0.05, len, 0.04)
            b.translate(0, len / 2, 0)
            b.rotateZ(side * 0.75)
            b.translate(0, d, 0)
            b.rotateZ(a)
            parts.push(b)
          }
        }
      }
      const hub = new THREE.CylinderGeometry(0.16, 0.16, 0.07, 6)
      hub.rotateX(Math.PI / 2)
      parts.push(hub)
      return mergeGeometries(parts.map((p) => p.toNonIndexed()))!
    }),
}

// ───────────── Materials ─────────────
// Jewel tones that stand out against the green foliage (no greens here on purpose)
export const PALETTE = {
  gold: '#d9a648',
  champagne: '#e9d4a6',
  silver: '#d6dde0',
  ruby: '#d4203f',
  sapphire: '#2563eb',
  violet: '#8b3fe0',
  fuchsia: '#e8368f',
  tangerine: '#f2781c',
  sky: '#22b8e6',
  midnight: '#1e3a8a',
} as const
export type Finish = keyof typeof PALETTE

export function baubleMaterial(finish: Finish) {
  return once(`m:bauble:${finish}`, () => {
    const metal = finish === 'gold' || finish === 'champagne' || finish === 'silver'
    return new THREE.MeshPhysicalMaterial({
      color: PALETTE[finish],
      metalness: metal ? 1 : 0.35,
      roughness: metal ? 0.18 : 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      emissive: PALETTE[finish],
      emissiveIntensity: metal ? 0.06 : 0.22,
      envMapIntensity: 1.4,
    })
  })
}

export const mat = {
  gold: () =>
    once('m:gold', () =>
      new THREE.MeshStandardMaterial({ color: '#e2b456', metalness: 1, roughness: 0.22, emissive: '#7a5414', emissiveIntensity: 0.25 }),
    ),
  starGold: () =>
    once('m:starGold', () =>
      new THREE.MeshStandardMaterial({ color: '#f3c66b', metalness: 0.9, roughness: 0.25, emissive: '#e0a840', emissiveIntensity: 0.9 }),
    ),
  ice: () =>
    once('m:ice', () =>
      new THREE.MeshStandardMaterial({ color: '#e9f8ff', metalness: 0.3, roughness: 0.15, emissive: '#bfe9ff', emissiveIntensity: 0.9 }),
    ),
  aurora: () =>
    once('m:aurora', () =>
      new THREE.MeshPhysicalMaterial({
        color: '#a855f7',
        metalness: 0.5,
        roughness: 0.1,
        clearcoat: 1,
        iridescence: 1,
        iridescenceIOR: 1.6,
        emissive: '#6d28d9',
        emissiveIntensity: 0.35,
      }),
    ),
  candy: () =>
    once('m:candy', () => {
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 64
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#f4efe6'
      ctx.fillRect(0, 0, 64, 64)
      ctx.fillStyle = '#a31d2d'
      for (let i = -64; i < 128; i += 22) {
        ctx.beginPath()
        ctx.moveTo(i, 0)
        ctx.lineTo(i + 10, 0)
        ctx.lineTo(i + 10 + 32, 64)
        ctx.lineTo(i + 32, 64)
        ctx.fill()
      }
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping
      tex.repeat.set(10, 1)
      return new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.25, clearcoat: 1, emissive: '#3a0a10', emissiveIntensity: 0.15 })
    }),
  giftBox: (finish: 'ruby' | 'sapphire' | 'violet' | 'champagne' | 'fuchsia') =>
    once(`m:gift:${finish}`, () =>
      new THREE.MeshPhysicalMaterial({
        color: PALETTE[finish],
        roughness: 0.4,
        metalness: 0.15,
        sheen: 1,
        sheenColor: new THREE.Color('#ffffff'),
        emissive: PALETTE[finish],
        emissiveIntensity: 0.16,
      }),
    ),
}

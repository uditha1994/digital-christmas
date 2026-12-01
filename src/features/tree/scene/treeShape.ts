import * as THREE from 'three'

/**
 * The tree silhouette. Everything (foliage, light trail, decoration slots)
 * derives from this single profile so it all lines up.
 *
 * The tree is built from TIERS — overlapping layered skirts. Each skirt
 * starts narrow at its top and flares outward at its bottom edge,
 * which gives the classic "layered branches" read in silhouette.
 */
export const TREE_HEIGHT = 6.2
export const TREE_BASE_Y = 0.35
export const TREE_BASE_RADIUS = 2.35
export const TIERS = 7

/** Smooth cone envelope: radius of the overall tree at height y (0 = trunk base). */
export function envelopeRadius(y: number) {
  const t = THREE.MathUtils.clamp((y - TREE_BASE_Y) / (TREE_HEIGHT - TREE_BASE_Y), 0, 1)
  return TREE_BASE_RADIUS * Math.pow(1 - t, 0.92)
}

/** Layered radius: each tier flares out below the smooth envelope at its lower edge. */
export function tierRadius(y: number) {
  const t = THREE.MathUtils.clamp((y - TREE_BASE_Y) / (TREE_HEIGHT - TREE_BASE_Y), 0, 1)
  const tierPos = t * TIERS
  const local = tierPos - Math.floor(tierPos) // 0 at tier bottom, 1 at tier top
  const flare = 0.78 + 0.22 * Math.pow(1 - local, 1.6)
  return envelopeRadius(y) * flare
}

/** Deterministic PRNG so every display renders the exact same tree. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Point on the outer surface of the tree at height y and angle theta. */
export function surfacePoint(y: number, theta: number, inset = 0, out = new THREE.Vector3()) {
  const r = Math.max(0.05, tierRadius(y) - inset)
  return out.set(Math.cos(theta) * r, y, Math.sin(theta) * r)
}

/**
 * Decoration slots: well-spread positions on the tree surface.
 * Farthest-point sampling over many candidates gives an ORDERED list whose
 * every prefix is evenly distributed — so the tree looks balanced whether it
 * carries 5 wishes or 300, and slot N is always the same place on every screen.
 */
export const AMBIENT_SLOT_COUNT = 64
const MAX_SLOTS = 420

function buildSlots(): THREE.Vector3[] {
  const rand = mulberry32(1225)
  const candidates: THREE.Vector3[] = []
  const yMin = TREE_BASE_Y + 0.45
  const yMax = TREE_HEIGHT - 0.85
  for (let i = 0; i < 2600; i++) {
    // area-weighted height sampling: wider rows get more candidates
    let y = yMin
    for (let tries = 0; tries < 8; tries++) {
      y = yMin + rand() * (yMax - yMin)
      if (rand() < envelopeRadius(y) / TREE_BASE_RADIUS) break
    }
    const theta = rand() * Math.PI * 2
    // hang just inside the branch tips
    candidates.push(surfacePoint(y, theta, -0.02 + rand() * 0.1))
  }
  const ordered: THREE.Vector3[] = []
  const minDist = new Float32Array(candidates.length).fill(Infinity)
  let current = 0
  for (let k = 0; k < MAX_SLOTS; k++) {
    const chosen = candidates[current]
    ordered.push(chosen)
    let best = -1
    let bestD = -1
    for (let i = 0; i < candidates.length; i++) {
      const d = candidates[i].distanceToSquared(chosen)
      if (d < minDist[i]) minDist[i] = d
      if (minDist[i] > bestD) {
        bestD = minDist[i]
        best = i
      }
    }
    current = best
  }
  return ordered
}

export const SLOTS = buildSlots()

/** Slot for an ambient (built-in) decoration. */
export function ambientSlot(i: number) {
  return SLOTS[i % AMBIENT_SLOT_COUNT]
}

/** Slot for a guest wish. Wish slots fill the gaps between ambient decorations. */
export function wishSlot(slot: number) {
  const usable = SLOTS.length - AMBIENT_SLOT_COUNT
  const base = SLOTS[AMBIENT_SLOT_COUNT + (slot % usable)]
  const lap = Math.floor(slot / usable)
  if (lap === 0) return base.clone()
  // Very large parties: rotate subsequent laps so they never sit on top of earlier ones.
  const v = base.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), lap * 0.37)
  v.multiplyScalar(1 + 0.04 * lap).setY(base.y + ((lap % 2) - 0.5) * 0.12)
  return v
}

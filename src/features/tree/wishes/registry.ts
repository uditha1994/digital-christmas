import * as THREE from 'three'

/**
 * Bridge between the 3D scene and the HTML overlays: lets a card find where
 * its ornament is on screen (to collapse into it) and ask it to pulse.
 */
interface Entry {
  object: THREE.Object3D
  pulse: () => void
}

const entries = new Map<string, Entry>()
let camera: THREE.Camera | null = null
let canvasEl: HTMLCanvasElement | null = null

export const ornamentRegistry = {
  set: (id: string, entry: Entry) => entries.set(id, entry),
  delete: (id: string) => entries.delete(id),
  get: (id: string) => entries.get(id),
}

export function setSceneBridge(cam: THREE.Camera, canvas: HTMLCanvasElement) {
  camera = cam
  canvasEl = canvas
}

const tmp = new THREE.Vector3()

/** Viewport pixel position of a wish's ornament, or null if unknown. */
export function ornamentScreenPosition(id: string): { x: number; y: number } | null {
  const e = entries.get(id)
  if (!e || !camera || !canvasEl) return null
  e.object.getWorldPosition(tmp)
  tmp.project(camera)
  const rect = canvasEl.getBoundingClientRect()
  return { x: rect.left + ((tmp.x + 1) / 2) * rect.width, y: rect.top + ((1 - tmp.y) / 2) * rect.height }
}

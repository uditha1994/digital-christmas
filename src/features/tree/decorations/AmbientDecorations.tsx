import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { AMBIENT_SLOT_COUNT, ambientSlot, mulberry32, TREE_BASE_Y, TREE_HEIGHT } from '../scene/treeShape.ts'
import { Decoration, type DecorationModel } from './Decoration.tsx'

const MIX: [DecorationModel, number, number][] = [
  // model, count, base size
  ['ball', 24, 0.17],
  ['gift', 7, 0.14],
  ['star', 8, 0.13],
  ['bell', 7, 0.14],
  ['candy', 8, 0.15],
  ['snowflake', 10, 0.16],
]

interface Placed {
  model: DecorationModel
  position: THREE.Vector3
  quaternion: THREE.Quaternion
  size: number
  variant: number
  phase: number
  rise: number
}

/** The tree's built-in decorations — always present, even before any wish arrives. */
export function AmbientDecorations({ progress }: { progress: React.RefObject<number> }) {
  const items = useMemo<Placed[]>(() => {
    const rand = mulberry32(31)
    const models: [DecorationModel, number][] = MIX.flatMap(([m, n, s]) => Array.from({ length: n }, () => [m, s] as [DecorationModel, number]))
    // deterministic shuffle so kinds are spread over the whole tree
    for (let i = models.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[models[i], models[j]] = [models[j], models[i]]
    }
    const span = TREE_HEIGHT - TREE_BASE_Y
    return models.slice(0, AMBIENT_SLOT_COUNT).map(([model, size], i) => {
      const position = ambientSlot(i).clone()
      const outward = new THREE.Vector3(position.x, 0, position.z).normalize()
      const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), outward)
      // decorations near the crown are a little smaller
      const scale = size * (1.05 - ((position.y - TREE_BASE_Y) / span) * 0.35)
      return { model, position, quaternion, size: scale, variant: Math.floor(rand() * 7), phase: rand(), rise: (position.y - TREE_BASE_Y) / span }
    })
  }, [])

  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    const p = progress.current ?? 1
    items.forEach((it, i) => {
      const g = refs.current[i]
      if (!g) return
      // pop in from the bottom up after the foliage has formed
      const local = THREE.MathUtils.clamp((p - 0.6 - it.rise * 0.3) / 0.12, 0, 1)
      const s = it.size * easeOutBack(local)
      g.scale.setScalar(Math.max(s, 1e-4))
      g.visible = local > 0
    })
  })

  return (
    <group>
      {items.map((it, i) => (
        <group key={i} ref={(el) => void (refs.current[i] = el)} position={it.position} quaternion={it.quaternion}>
          <Decoration model={it.model} variant={it.variant} phase={it.phase} />
        </group>
      ))}
    </group>
  )
}

function easeOutBack(x: number) {
  const c1 = 1.70158
  const c3 = c1 + 1
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2)
}

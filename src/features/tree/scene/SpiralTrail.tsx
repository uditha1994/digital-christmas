import { pointScale } from './pointScale.ts'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { trailFragment, trailVertex } from './shaders/trail.ts'
import { envelopeRadius, mulberry32, TREE_BASE_Y, TREE_HEIGHT } from './treeShape.ts'
import { useQuality } from './quality.ts'

interface StrandSpec {
  offset: number
  turns: number
  head: string
  tail: string
  speed: number
  base: number
  lift: number
}

/** Two interleaved helices — gold and cranberry — like an endless candy-cane ribbon of light. */
const STRANDS: StrandSpec[] = [
  { offset: 0, turns: 5.5, head: '#fff4d8', tail: '#e7b85c', speed: 0.045, base: 0.32, lift: 0.16 },
  { offset: Math.PI, turns: 5.5, head: '#fff2f0', tail: '#e0304a', speed: 0.045, base: 0.24, lift: 0.22 },
]

/** Point on the spiral at parameter t ∈ [0, 1]. */
export function spiralPoint(t: number, spec: Pick<StrandSpec, 'offset' | 'turns' | 'lift'>, out = new THREE.Vector3()) {
  const y0 = TREE_BASE_Y + 0.35
  const y1 = TREE_HEIGHT - 0.25
  const y = THREE.MathUtils.lerp(y0, y1, t)
  const theta = t * spec.turns * Math.PI * 2 + spec.offset
  const r = envelopeRadius(y) * 0.98 + spec.lift
  return out.set(Math.cos(theta) * r, y, Math.sin(theta) * r)
}

function Strand({ spec, seed, progress }: { spec: StrandSpec; seed: number; progress: React.RefObject<number> }) {
  const { trailDust } = useQuality()
  const gl = useThree((s) => s.gl)

  const geometry = useMemo(() => {
    const rand = mulberry32(seed)
    const core = 2200
    const total = core + trailDust
    const pos = new Float32Array(total * 3)
    const t = new Float32Array(total)
    const dust = new Float32Array(total)
    const phase = new Float32Array(total)
    const size = new Float32Array(total)
    const v = new THREE.Vector3()
    for (let i = 0; i < total; i++) {
      const isDust = i >= core
      const ti = isDust ? rand() : i / (core - 1)
      spiralPoint(ti, spec, v)
      if (isDust) {
        const spread = 0.04 + Math.pow(rand(), 2) * 0.22
        v.x += (rand() - 0.5) * spread * 2
        v.y += (rand() - 0.5) * spread * 1.4
        v.z += (rand() - 0.5) * spread * 2
      }
      pos.set([v.x, v.y, v.z], i * 3)
      t[i] = ti
      dust[i] = isDust ? 1 : 0
      phase[i] = rand()
      size[i] = isDust ? 0.3 + rand() * 0.6 : 0.95
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aT', new THREE.BufferAttribute(t, 1))
    g.setAttribute('aDust', new THREE.BufferAttribute(dust, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return g
  }, [spec, seed, trailDust])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: trailVertex,
        fragmentShader: trailFragment,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: spec.speed },
          uPixelRatio: { value: 1 },
          uReveal: { value: 0 },
          uHead: { value: new THREE.Color(spec.head).convertLinearToSRGB() },
          uTail: { value: new THREE.Color(spec.tail).convertLinearToSRGB() },
          uBase: { value: spec.base },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [spec],
  )

  useFrame((state) => {
    const u = material.uniforms
    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = pointScale(gl)
    // draw the ribbon on once the tree has mostly assembled
    const p = THREE.MathUtils.clamp(((progress.current ?? 1) - 0.55) / 0.45, 0, 1)
    u.uReveal.value = p * 1.05
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

export function SpiralTrail({ progress }: { progress: React.RefObject<number> }) {
  return (
    <group>
      {STRANDS.map((s, i) => (
        <Strand key={i} spec={s} seed={900 + i} progress={progress} />
      ))}
    </group>
  )
}

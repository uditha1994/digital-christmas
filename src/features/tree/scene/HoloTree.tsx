import { pointScale } from './pointScale.ts'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { foliageFragment, foliageVertex } from './shaders/foliage.ts'
import { mulberry32, TIERS, TREE_BASE_Y, TREE_HEIGHT, tierRadius } from './treeShape.ts'
import { useQuality } from './quality.ts'

/** natural fir greens with snow-dusted tips, warm fairy lights and a few holly berries */
const PALETTE = {
  deep: new THREE.Color('#0b3d1f'),
  fir: new THREE.Color('#1c6b36'),
  needle: new THREE.Color('#4c9a4a'),
  snow: new THREE.Color('#fff6ea'),
  sprout: new THREE.Color('#a8d86a'),
  gold: new THREE.Color('#ffc46b'),
  berry: new THREE.Color('#ff3348'),
  white: new THREE.Color('#ffffff'),
}

interface Buffers {
  position: Float32Array
  scatter: Float32Array
  color: Float32Array
  size: Float32Array
  phase: Float32Array
  rise: Float32Array
  count: number
}

/** Builds layered branch strands + tier shells + a faint trunk as one particle cloud. */
function buildFoliage(density: number): Buffers {
  const rand = mulberry32(2026)
  const pts: number[] = []
  const scatter: number[] = []
  const cols: number[] = []
  const sizes: number[] = []
  const phases: number[] = []
  const rises: number[] = []
  const tmp = new THREE.Color()

  const span = TREE_HEIGHT - TREE_BASE_Y
  const push = (x: number, y: number, z: number, color: THREE.Color, size: number) => {
    pts.push(x, y, z)
    const r = 6 + rand() * 6
    const a = rand() * Math.PI * 2
    scatter.push(Math.cos(a) * r, -1.5 + rand() * 11, Math.sin(a) * r)
    // shader output is not colour-managed, so store display (sRGB) values
    const c = color.clone().convertLinearToSRGB()
    cols.push(c.r, c.g, c.b)
    sizes.push(size)
    phases.push(rand())
    rises.push((y - TREE_BASE_Y) / span)
  }

  const pickGreen = (tipness: number) => {
    const roll = rand()
    if (roll < 0.018) return tmp.copy(PALETTE.gold).multiplyScalar(0.95)
    if (roll < 0.026) return tmp.copy(PALETTE.berry).multiplyScalar(0.85)
    if (roll < 0.032) return tmp.copy(PALETTE.white).multiplyScalar(0.8)
    tmp.copy(PALETTE.deep).lerp(PALETTE.fir, rand())
    tmp.lerp(PALETTE.needle, tipness * rand() * 0.7)
    if (tipness > 0.8 && rand() < 0.22) tmp.lerp(PALETTE.sprout, 0.45) // fresh growth catching the light
    if (rand() < 0.07 * tipness) tmp.lerp(PALETTE.snow, 0.55)
    return tmp.multiplyScalar(0.36 + 0.2 * rand())
  }

  // ── Branch strands per tier ──
  for (let tier = 0; tier < TIERS; tier++) {
    const tTop = (tier + 1) / TIERS
    const tBot = tier / TIERS
    const yTop = TREE_BASE_Y + span * tTop
    const yBot = TREE_BASE_Y + span * tBot
    const outerR = tierRadius(yBot + 0.001)
    const branches = Math.round((19 + (TIERS - tier) * 6) * Math.sqrt(density))
    for (let b = 0; b < branches; b++) {
      const theta = (b / branches) * Math.PI * 2 + rand() * 0.35 + tier * 0.9
      const startY = yTop - (yTop - yBot) * (0.15 + rand() * 0.25)
      const endY = yBot + (yTop - yBot) * (rand() * 0.18)
      const len = outerR * (0.82 + rand() * 0.22)
      const steps = Math.round(len * 56 * density)
      for (let s = 0; s < steps; s++) {
        const u = s / steps
        const r = 0.08 + u * len
        // droop: a soft curve that dips toward the tip
        const y = THREE.MathUtils.lerp(startY, endY, Math.pow(u, 1.35)) + Math.sin(u * Math.PI) * 0.08
        const spread = 0.03 + u * 0.16
        const ang = theta + (rand() - 0.5) * spread / Math.max(r, 0.2)
        const x = Math.cos(ang) * r + (rand() - 0.5) * spread
        const z = Math.sin(ang) * r + (rand() - 0.5) * spread
        push(x, y + (rand() - 0.5) * spread * 0.7, z, pickGreen(u), 0.7 + rand() * 0.9 + u * 0.5)
        // side needles fanning off the branch, so each bough reads as a full spray
        if (u > 0.25 && rand() < 0.45) {
          const side = (rand() < 0.5 ? -1 : 1) * (0.05 + rand() * 0.09) * (0.6 + u)
          push(x - Math.sin(ang) * side, y - 0.03 - rand() * 0.05, z + Math.cos(ang) * side, pickGreen(u * 0.9), 0.55 + rand() * 0.6)
        }
      }
    }
  }

  // ── Volume fill on each tier skirt (gives the silhouette depth) ──
  const shell = Math.round(9500 * density)
  for (let i = 0; i < shell; i++) {
    const y = TREE_BASE_Y + rand() * span
    const R = tierRadius(y)
    const depth = Math.pow(rand(), 0.45) // bias toward the surface
    const r = R * depth
    const a = rand() * Math.PI * 2
    push(Math.cos(a) * r, y, Math.sin(a) * r, pickGreen(depth), 0.5 + rand() * 0.8)
  }

  // ── Soft inner body: large, dim points that give the tree a solid green mass ──
  const body = Math.round(2600 * density)
  for (let i = 0; i < body; i++) {
    const y = TREE_BASE_Y + 0.1 + rand() * (span - 0.3)
    const R = tierRadius(y) * 0.86
    const r = R * Math.pow(rand(), 0.7)
    const a = rand() * Math.PI * 2
    tmp.copy(PALETTE.deep).lerp(PALETTE.fir, rand() * 0.6).multiplyScalar(0.13 + rand() * 0.07)
    push(Math.cos(a) * r, y, Math.sin(a) * r, tmp, 2.6 + rand() * 2.2)
  }

  // ── Faint trunk core ──
  for (let i = 0; i < 380 * density; i++) {
    const y = rand() * (TREE_HEIGHT * 0.85)
    const a = rand() * Math.PI * 2
    const r = rand() * 0.09
    push(Math.cos(a) * r, y, Math.sin(a) * r, tmp.set('#3b5a40').multiplyScalar(0.5), 0.6)
  }

  return {
    position: new Float32Array(pts),
    scatter: new Float32Array(scatter),
    color: new Float32Array(cols),
    size: new Float32Array(sizes),
    phase: new Float32Array(phases),
    rise: new Float32Array(rises),
    count: pts.length / 3,
  }
}

export function HoloTree({ progress }: { progress: React.RefObject<number> }) {
  const quality = useQuality()
  const gl = useThree((s) => s.gl)

  const geometry = useMemo(() => {
    const b = buildFoliage(quality.foliageDensity)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(b.position, 3))
    g.setAttribute('aScatter', new THREE.BufferAttribute(b.scatter, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(b.color, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(b.size, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(b.phase, 1))
    g.setAttribute('aRise', new THREE.BufferAttribute(b.rise, 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, TREE_HEIGHT / 2, 0), 12)
    return g
  }, [quality.foliageDensity])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: foliageVertex,
        fragmentShader: foliageFragment,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uPixelRatio: { value: 1 },
          uSize: { value: 40 },
          uHeight: { value: TREE_HEIGHT },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  useFrame((state) => {
    const uniforms = material.uniforms
    uniforms.uTime.value = state.clock.elapsedTime
    uniforms.uProgress.value = progress.current ?? 1
    uniforms.uPixelRatio.value = pointScale(gl)
  })

  return (
    <points geometry={geometry} material={material} frustumCulled={false} />
  )
}

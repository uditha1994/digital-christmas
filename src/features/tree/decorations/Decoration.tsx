import { memo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { baubleMaterial, geo, mat, type Finish } from './assets.ts'

export type DecorationModel = 'ball' | 'gift' | 'star' | 'snowflake' | 'bell' | 'ornament' | 'candy'

const BAUBLE_FINISHES: Finish[] = ['ruby', 'gold', 'sapphire', 'fuchsia', 'silver', 'violet', 'tangerine', 'sky', 'champagne', 'midnight']
const GIFT_FINISHES = ['ruby', 'sapphire', 'champagne', 'violet', 'fuchsia'] as const

interface Props {
  model: DecorationModel
  variant?: number
  phase?: number
  /** Multiplier on idle animation strength (0 freezes, used when a wish is selected). */
  motion?: number
}

function Bauble({ variant }: { variant: number }) {
  const finish = BAUBLE_FINISHES[variant % BAUBLE_FINISHES.length]
  return (
    <group>
      <mesh geometry={geo.sphere()} material={baubleMaterial(finish)} />
      <mesh geometry={geo.cap()} material={mat.gold()} position-y={1.02} />
      <mesh geometry={geo.loop()} material={mat.gold()} position-y={1.2} />
    </group>
  )
}

function Gift({ variant }: { variant: number }) {
  const finish = GIFT_FINISHES[variant % GIFT_FINISHES.length]
  const ribbon = finish === 'champagne' ? mat.aurora() : mat.gold()
  return (
    <group>
      <mesh geometry={geo.box()} material={mat.giftBox(finish)} scale={[1.5, 1.3, 1.5]} />
      <mesh geometry={geo.box()} material={ribbon} scale={[1.53, 1.33, 0.26]} />
      <mesh geometry={geo.box()} material={ribbon} scale={[0.26, 1.33, 1.53]} />
      <mesh geometry={geo.loop()} material={ribbon} position={[-0.2, 0.78, 0]} rotation={[0, 0, 0.6]} scale={2.2} />
      <mesh geometry={geo.loop()} material={ribbon} position={[0.2, 0.78, 0]} rotation={[0, 0, -0.6]} scale={2.2} />
    </group>
  )
}

function Bell() {
  return (
    <group>
      <mesh geometry={geo.bell()} material={mat.gold()} scale={1.6} />
      <mesh geometry={geo.sphere()} material={mat.gold()} position-y={-0.82} scale={0.2} />
      <mesh geometry={geo.loop()} material={mat.gold()} position-y={1.0} />
    </group>
  )
}

function Ornament() {
  return (
    <group>
      <mesh geometry={geo.finial()} material={mat.aurora()} scale={1.2} />
      <mesh geometry={geo.cap()} material={mat.gold()} position-y={1.42} />
      <mesh geometry={geo.loop()} material={mat.gold()} position-y={1.6} />
    </group>
  )
}

function Model({ model, variant }: { model: DecorationModel; variant: number }) {
  switch (model) {
    case 'ball':
      return <Bauble variant={variant} />
    case 'gift':
      return <Gift variant={variant} />
    case 'star':
      return <mesh geometry={geo.star()} material={mat.starGold()} />
    case 'snowflake':
      return <mesh geometry={geo.snowflake()} material={mat.ice()} scale={1.1} />
    case 'bell':
      return <Bell />
    case 'ornament':
      return <Ornament />
    case 'candy':
      return <mesh geometry={geo.candy()} material={mat.candy()} rotation-z={0.25} />
  }
}

/** One decoration with its own characteristic idle animation. Local +Z faces the viewer. */
export const Decoration = memo(function Decoration({ model, variant = 0, phase = 0, motion = 1 }: Props) {
  const inner = useRef<THREE.Group>(null)
  const motionRef = useRef(motion)
  motionRef.current = motion

  useFrame((state) => {
    const g = inner.current
    if (!g) return
    const m = motionRef.current
    const t = state.clock.elapsedTime + phase * 20
    switch (model) {
      case 'ball':
        g.rotation.y = t * 0.6 * m
        g.position.y = Math.sin(t * 1.3) * 0.12 * m
        break
      case 'gift':
        g.position.y = Math.abs(Math.sin(t * 1.6)) * 0.18 * m
        g.rotation.y = Math.sin(t * 0.7) * 0.35 * m
        g.rotation.z = Math.sin(t * 1.6) * 0.05 * m
        break
      case 'star': {
        g.rotation.y = t * 1.1 * m
        const tw = 1 + Math.pow(Math.max(0, Math.sin(t * 2.3)), 8) * 0.25 * m
        g.scale.setScalar(tw)
        break
      }
      case 'snowflake':
        g.rotation.z = t * 0.45 * m
        g.rotation.y = Math.sin(t * 0.8) * 0.6 * m
        break
      case 'bell':
        g.rotation.z = Math.sin(t * 2.1) * 0.28 * m
        break
      case 'ornament':
        g.rotation.y = t * 0.9 * m
        g.position.y = Math.sin(t * 1.1) * 0.1 * m
        break
      case 'candy':
        g.rotation.y = Math.sin(t * 0.9) * 0.5 * m
        break
    }
  })

  return (
    <group ref={inner}>
      <Model model={model} variant={variant} />
    </group>
  )
})

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { Billboard, Trail } from '@react-three/drei'
import * as THREE from 'three'
import type { Wish } from '@shared/types.ts'
import { Decoration } from '../decorations/Decoration.tsx'
import { glowTexture } from '../scene/textures.ts'
import { TREE_BASE_Y, wishSlot } from '../scene/treeShape.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { ornamentRegistry } from './registry.ts'
import { loadPhotoTexture } from './photoTexture.ts'

const SIZE = 0.19
const FLIGHT_SECONDS = 2.6

const ringGeometry = new THREE.RingGeometry(1, 1.14, 64)
const discGeometry = new THREE.CircleGeometry(1, 48)
const ringMaterial = new THREE.MeshBasicMaterial({ color: '#f3cf86', toneMapped: false })
const burstMaterialBase = new THREE.MeshBasicMaterial({
  color: '#ffe2a0',
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  side: THREE.DoubleSide,
  toneMapped: false,
})

const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2)
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

interface Props {
  wish: Wish
  /** arrived live → wait for its spotlight, then fly in from the emitter */
  fresh: boolean
  /** stagger index for the initial pop-in of already-saved wishes */
  order: number
}

/** A guest's wish on the tree: their decoration with a holographic selfie medallion. */
export const WishOrnament = memo(function WishOrnament({ wish, fresh, order }: Props) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const head = useRef<THREE.Mesh>(null)
  const glow = useRef<THREE.Sprite>(null)
  const burst = useRef<THREE.Mesh>(null)
  const medal = useRef<THREE.Group>(null)
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  const [hovered, setHovered] = useState(false)
  const [flying, setFlying] = useState(false)

  const isSelected = useWishStore((s) => s.selected === wish.id)
  const isSpotlit = useWishStore((s) => s.spotlight === wish.id)

  const target = useMemo(() => wishSlot(wish.slot), [wish.slot])
  const outward = useMemo(() => {
    const dir = new THREE.Vector3(target.x, 0, target.z).normalize()
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)
  }, [target])
  const burstMaterial = useMemo(() => burstMaterialBase.clone(), [])
  const glowMaterial = useMemo(
    () =>
      new THREE.SpriteMaterial({
        map: glowTexture(),
        color: '#ffd98a',
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [],
  )

  // animation state lives in refs: no React re-render per frame
  const anim = useRef({
    launchedAt: fresh ? -1 : -2, // -1 waiting for spotlight, -2 = static (already on tree)
    appearAt: 0,
    landedAt: -1,
    pulseAt: -10,
    scale: 0,
  })

  useEffect(() => {
    let alive = true
    loadPhotoTexture(wish.thumbUrl)
      .then((t) => alive && setTexture(t))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [wish.thumbUrl])

  useEffect(() => {
    if (!root.current) return
    ornamentRegistry.set(wish.id, { object: root.current, pulse: () => (anim.current.pulseAt = performance.now() / 1000) })
    return () => void ornamentRegistry.delete(wish.id)
  }, [wish.id])

  useEffect(() => {
    if (!hovered) return
    document.body.style.cursor = 'pointer'
    return () => void (document.body.style.cursor = '')
  }, [hovered])

  // launch the flight when this wish's spotlight starts
  useEffect(() => {
    if (isSpotlit && anim.current.launchedAt === -1) {
      anim.current.launchedAt = performance.now() / 1000
      setFlying(true)
    }
  }, [isSpotlit])

  const flightPoint = useMemo(() => {
    const r1 = Math.hypot(target.x, target.z)
    const a1 = Math.atan2(target.z, target.x)
    const out = new THREE.Vector3()
    return (u: number) => {
      // spiral up out of the hologram emitter, following the tree like the light ribbon
      const e = easeInOut(u)
      const a = a1 - (1 - e) * Math.PI * 2.2
      const r = THREE.MathUtils.lerp(0.15, r1 + 0.35 * Math.sin(e * Math.PI), e)
      const y = THREE.MathUtils.lerp(TREE_BASE_Y + 0.05, target.y, Math.pow(e, 0.85))
      return out.set(Math.cos(a) * r, y, Math.sin(a) * r)
    }
  }, [target])

  useFrame((state, dt) => {
    const g = root.current
    const b = body.current
    if (!g || !b) return
    const now = performance.now() / 1000
    const a = anim.current
    let targetScale = 1

    if (a.launchedAt === -1) {
      g.visible = false
      return
    }
    g.visible = true

    if (a.launchedAt === -2) {
      // already-saved wish: pop in after the tree entrance, staggered
      if (a.appearAt === 0) a.appearAt = state.clock.elapsedTime + 4.4 + Math.min(order, 60) * 0.05
      const k = THREE.MathUtils.clamp((state.clock.elapsedTime - a.appearAt) / 0.6, 0, 1)
      targetScale = easeOutBack(k)
      g.position.copy(target)
      a.scale = targetScale
    } else {
      const u = (now - a.launchedAt) / FLIGHT_SECONDS
      if (u < 1) {
        g.position.copy(flightPoint(Math.max(u, 0)))
        a.scale = 0.35 + 0.25 * Math.sin(u * Math.PI)
        if (head.current) head.current.scale.setScalar(1)
      } else {
        if (a.landedAt < 0) {
          a.landedAt = now
          setFlying(false)
        }
        g.position.copy(target)
        const k = THREE.MathUtils.clamp((now - a.landedAt) / 0.7, 0, 1)
        a.scale = easeOutBack(k)
      }
      targetScale = a.scale
    }

    // hover / selection / pulse emphasis
    const pulse = Math.exp(-(now - a.pulseAt) * 3) * 0.6
    const emphasis = isSelected ? 1.65 : isSpotlit ? 1.35 : hovered ? 1.18 : 1
    const s = b.scale.x / SIZE
    const next = THREE.MathUtils.damp(s, targetScale * emphasis + pulse, 8, dt)
    b.scale.setScalar(Math.max(next * SIZE, 1e-4))
    if (medal.current) {
      medal.current.scale.setScalar(Math.max(next * SIZE * 0.62, 1e-4))
      medal.current.position.z = next * SIZE * 1.15
    }

    if (glow.current) {
      const t = state.clock.elapsedTime
      const base = isSelected || isSpotlit ? 1.6 : 0.9 + Math.sin(t * 1.7 + wish.seq) * 0.12
      glow.current.scale.setScalar((base + pulse) * SIZE * 4.2 * Math.min(targetScale, 1.2))
      glowMaterial.opacity = isSelected || isSpotlit ? 0.7 : 0.24
    }

    // landing shockwave
    if (burst.current) {
      const k = a.landedAt > 0 ? (now - a.landedAt) / 1.1 : 2
      burst.current.visible = k < 1
      if (k < 1) {
        burst.current.scale.setScalar(SIZE * (1 + k * 7))
        burstMaterial.opacity = (1 - k) * 0.8
      }
    }
  })

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setHovered(true)
  }
  const onOut = () => setHovered(false)
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    const store = useWishStore.getState()
    store.select(store.selected === wish.id ? null : wish.id)
  }

  return (
    <group ref={root}>
      {flying && (
        <Trail width={1.4} length={7} color="#ffd98a" attenuation={(w) => w * w} decay={1.2}>
          <mesh ref={head}>
            <sphereGeometry args={[0.035, 12, 12]} />
            <meshBasicMaterial color="#fff3d6" toneMapped={false} />
          </mesh>
        </Trail>
      )}
      <group quaternion={outward}>
        <group ref={body} scale={1e-4} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
          <Decoration model={wish.decoration} variant={wish.seq} phase={(wish.seq * 0.37) % 1} motion={isSelected ? 0.15 : 1} />
          {/* invisible, generous hit area — easy to tap on touch screens */}
          <mesh visible={false}>
            <sphereGeometry args={[1.6, 8, 8]} />
          </mesh>
        </group>
      </group>
      <Billboard>
        <sprite ref={glow} material={glowMaterial} position-z={-0.05} />
        {texture && (
          <group ref={medal} scale={1e-4}>
            <mesh geometry={discGeometry} renderOrder={2}>
              <meshBasicMaterial map={texture} toneMapped={false} />
            </mesh>
            <mesh geometry={ringGeometry} material={ringMaterial} renderOrder={3} />
          </group>
        )}
        <mesh ref={burst} geometry={ringGeometry} material={burstMaterial} visible={false} />
      </Billboard>
    </group>
  )
})

import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { AdaptiveDpr, Environment, Lightformer, OrbitControls, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, Noise, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { HoloTree } from './HoloTree.tsx'
import { TreeStar } from './TreeStar.tsx'
import { HoloBase } from './HoloBase.tsx'
import { Snowfall } from './Snowfall.tsx'
import { SpiralTrail } from './SpiralTrail.tsx'
import { TwinkleLights } from './TwinkleLights.tsx'
import { AmbientDecorations } from '../decorations/AmbientDecorations.tsx'
import { CAMERA_TARGET, CameraRig } from './CameraRig.tsx'
import { useQuality, useQualityStore } from './quality.ts'

const ENTRANCE_DELAY = 0.4
const ENTRANCE_DURATION = 4.2

/** Drives the 0→1 entrance progress that every tree layer reads from. */
function EntranceClock({ progress }: { progress: React.RefObject<number> }) {
  const start = useRef<number | null>(null)
  useFrame((state) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = state.clock.elapsedTime - start.current - ENTRANCE_DELAY
    progress.current = THREE.MathUtils.clamp(t / ENTRANCE_DURATION, 0, 1)
  })
  return null
}

function Effects() {
  const { bloom } = useQuality()
  if (!bloom) return null
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.22} luminanceSmoothing={0.4} radius={0.7} />
      <Noise opacity={0.025} premultiply />
      <Vignette offset={0.28} darkness={0.82} />
    </EffectComposer>
  )
}

function Lighting() {
  return (
    <>
      <ambientLight intensity={0.18} />
      <directionalLight position={[4, 9, 6]} intensity={1.1} color="#fff3dc" />
      {/* a cranberry rim from behind and a candle glow in front — a fireside, not a lab */}
      <directionalLight position={[-6, 4, -5]} intensity={0.85} color="#e0384f" />
      <pointLight position={[0, 1.2, 2.6]} intensity={3.6} distance={7} color="#ffb565" />
      {/* local studio reflections for metallic ornaments — no network HDRI needed */}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={2.2} color="#fff1d6" position={[3, 5, 4]} scale={[5, 2, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#d9334a" position={[-5, 2, -2]} scale={[3, 6, 1]} />
        <Lightformer form="ring" intensity={1.6} color="#e9c27a" position={[0, 8, 0]} scale={4} />
      </Environment>
    </>
  )
}

export interface TreeSceneProps {
  children?: React.ReactNode
  controlsRef?: React.RefObject<OrbitControlsImpl | null>
  autoRotate?: boolean
  onPointerMissed?: () => void
}

export function TreeScene({ children, controlsRef, autoRotate = true, onPointerMissed }: TreeSceneProps) {
  const { dpr } = useQuality()
  const degrade = useQualityStore((s) => s.degrade)
  const upgrade = useQualityStore((s) => s.upgrade)
  const progress = useRef(0)
  const localControls = useRef<OrbitControlsImpl | null>(null)
  const controls = controlsRef ?? localControls

  return (
    <Canvas
      dpr={dpr}
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 34, position: [0, 4.2, 15] }}
      onPointerMissed={onPointerMissed}
      onCreated={(state) => {
        const { gl, scene } = state
        if (import.meta.env.DEV) (window as unknown as { __r3f: unknown }).__r3f = state
        gl.setClearColor('#060405')
        scene.fog = new THREE.Fog('#060405', 19, 36)
      }}
    >
      <PerformanceMonitor onDecline={degrade} onIncline={upgrade} flipflops={4} />
      <AdaptiveDpr pixelated={false} />
      <EntranceClock progress={progress} />
      <CameraRig controlsRef={controls as React.RefObject<never>} />
      <OrbitControls
        ref={controls as React.RefObject<OrbitControlsImpl>}
        target={CAMERA_TARGET}
        enablePan={false}
        enableDamping
        dampingFactor={0.06}
        autoRotate={autoRotate}
        autoRotateSpeed={0.45}
        minPolarAngle={Math.PI * 0.32}
        maxPolarAngle={Math.PI * 0.53}
        rotateSpeed={0.5}
        zoomSpeed={0.5}
      />
      <Lighting />
      <Suspense fallback={null}>
        <HoloTree progress={progress} />
        <TreeStar progress={progress} />
        <SpiralTrail progress={progress} />
        <TwinkleLights progress={progress} />
        <AmbientDecorations progress={progress} />
        <HoloBase />
        <Snowfall />
        {children}
      </Suspense>
      <Effects />
    </Canvas>
  )
}

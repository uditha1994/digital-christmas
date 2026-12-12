import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshReflectorMaterial } from '@react-three/drei'
import * as THREE from 'three'
import { ringFragment, ringVertex } from './shaders/rings.ts'
import { glowTexture } from './textures.ts'
import { useQuality } from './quality.ts'

interface RingSpec {
  inner: number
  outer: number
  dashes: number
  duty: number
  speed: number
  color: string
  opacity: number
  y: number
}

const RINGS: RingSpec[] = [
  { inner: 1.05, outer: 1.12, dashes: 1, duty: 1, speed: 0, color: '#e9c27a', opacity: 0.9, y: 0.232 },
  { inner: 1.35, outer: 1.42, dashes: 48, duty: 0.55, speed: 0.04, color: '#e0384f', opacity: 0.7, y: 0.02 },
  { inner: 1.75, outer: 1.78, dashes: 3, duty: 0.22, speed: -0.06, color: '#e9c27a', opacity: 0.6, y: 0.02 },
  { inner: 2.3, outer: 2.38, dashes: 120, duty: 0.35, speed: 0.02, color: '#b8233a', opacity: 0.45, y: 0.02 },
  { inner: 3.05, outer: 3.07, dashes: 6, duty: 0.08, speed: -0.03, color: '#fff1d8', opacity: 0.3, y: 0.02 },
]

function HoloRing({ spec }: { spec: RingSpec }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: ringVertex,
        fragmentShader: ringFragment,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: spec.speed },
          uDashes: { value: spec.dashes },
          uDuty: { value: spec.duty },
          uColor: { value: new THREE.Color(spec.color).convertLinearToSRGB() },
          uOpacity: { value: spec.opacity },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [spec],
  )
  useFrame((s) => (material.uniforms.uTime.value = s.clock.elapsedTime))
  return (
    <mesh rotation-x={-Math.PI / 2} position-y={spec.y} material={material}>
      <ringGeometry args={[spec.inner, spec.outer, 160, 1]} />
    </mesh>
  )
}

/** Hologram projector pedestal the tree is "emitted" from, on a dark reflective floor. */
export function HoloBase() {
  const { reflections } = useQuality()
  const beam = useRef<THREE.Mesh>(null)

  useFrame((s) => {
    if (beam.current) {
      const m = beam.current.material as THREE.MeshBasicMaterial
      m.opacity = 0.016 + Math.sin(s.clock.elapsedTime * 1.3) * 0.006
    }
  })

  return (
    <group>
      {/* pedestal */}
      <mesh position-y={0.11} castShadow receiveShadow>
        <cylinderGeometry args={[1.12, 1.22, 0.22, 96]} />
        <meshStandardMaterial color="#0b0f0d" metalness={0.85} roughness={0.35} />
      </mesh>
      <mesh position-y={0.226} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.05, 96]} />
        <meshStandardMaterial color="#140608" emissive="#7a1424" emissiveIntensity={0.35} metalness={0.6} roughness={0.4} />
      </mesh>

      {/* emitter beam rising into the tree */}
      <mesh ref={beam} position-y={1.6}>
        <cylinderGeometry args={[0.35, 1.0, 2.8, 64, 1, true]} />
        <meshBasicMaterial
          color="#ffc978"
          transparent
          opacity={0.05}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {RINGS.map((r, i) => (
        <HoloRing key={i} spec={r} />
      ))}

      {/* ground glow */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
        <planeGeometry args={[9, 9]} />
        <meshBasicMaterial
          map={glowTexture()}
          color="#0f7a52"
          transparent
          opacity={0.32}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* floor */}
      <mesh rotation-x={-Math.PI / 2} position-y={0} receiveShadow>
        <circleGeometry args={[30, 64]} />
        {reflections ? (
          <MeshReflectorMaterial
            resolution={512}
            mixBlur={1}
            mixStrength={1.4}
            blur={[400, 120]}
            roughness={0.9}
            depthScale={0.6}
            minDepthThreshold={0.4}
            maxDepthThreshold={1.2}
            color="#050605"
            metalness={0.6}
            mirror={0.6}
          />
        ) : (
          <meshStandardMaterial color="#050605" metalness={0.4} roughness={0.8} />
        )}
      </mesh>
    </group>
  )
}

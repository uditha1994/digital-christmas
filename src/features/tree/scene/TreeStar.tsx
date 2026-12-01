import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Billboard } from '@react-three/drei'
import { glowTexture, starShape } from './textures.ts'
import { TREE_HEIGHT } from './treeShape.ts'

/** The crowning golden star: bevelled metal, a breathing halo and slow light rays. */
export function TreeStar({ progress }: { progress: React.RefObject<number> }) {
  const group = useRef<THREE.Group>(null)
  const halo = useRef<THREE.Sprite>(null)
  const rays = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)

  const geometry = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(starShape(0.31, 0.135), {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.03,
      bevelSegments: 4,
    })
    g.center()
    return g
  }, [])

  const rayMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#ffd98a',
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        alphaMap: glowTexture(),
      }),
    [],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime
    // ignite once the tree has finished assembling
    const ignite = THREE.MathUtils.smoothstep(progress.current ?? 1, 0.75, 1)
    if (group.current) {
      group.current.rotation.y = t * 0.45
      group.current.scale.setScalar(0.001 + ignite * (1 + Math.sin(t * 2.2) * 0.025))
    }
    if (halo.current) {
      const s = (1.4 + Math.sin(t * 1.6) * 0.13) * ignite
      halo.current.scale.set(s, s, 1)
    }
    if (rays.current) {
      rays.current.rotation.z = t * 0.12
      rays.current.scale.setScalar(ignite)
    }
    if (light.current) light.current.intensity = ignite * (4.5 + Math.sin(t * 2.2) * 0.9)
  })

  return (
    <group position={[0, TREE_HEIGHT + 0.06, 0]}>
      <group ref={group}>
        <mesh geometry={geometry}>
          <meshStandardMaterial
            color="#f3c66b"
            emissive="#e0a840"
            emissiveIntensity={1.6}
            metalness={0.9}
            roughness={0.22}
          />
        </mesh>
      </group>
      <sprite ref={halo}>
        <spriteMaterial
          map={glowTexture()}
          color="#ffcf73"
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      <Billboard>
        <group ref={rays}>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={i} rotation={[0, 0, (i / 6) * Math.PI]} material={rayMaterial}>
              <planeGeometry args={[i % 2 ? 1.6 : 2.5, 0.04]} />
            </mesh>
          ))}
        </group>
      </Billboard>
      <pointLight ref={light} color="#ffcf80" distance={6} decay={1.6} />
    </group>
  )
}

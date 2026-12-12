import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { TREE_HEIGHT } from './treeShape.ts'

export const CAMERA_TARGET = new THREE.Vector3(0, 3.4, 0)

/**
 * Keeps the whole tree (plus breathing room) framed on any aspect ratio:
 * ultra-wide projectors, 16:9 TVs, tablets and portrait phones.
 */
export function CameraRig({ controlsRef }: { controlsRef: React.RefObject<{ target: THREE.Vector3; update: () => void } | null> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)

  useEffect(() => {
    const aspect = size.width / size.height
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const needH = TREE_HEIGHT + 1.9 // tree + star + pedestal: the tree is the hero, so frame it tight
    const needW = 6.5
    const distH = needH / 2 / Math.tan(vFov / 2)
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const distW = needW / 2 / Math.tan(hFov / 2)
    const dist = Math.max(distH, distW)

    const dir = camera.position.clone().sub(CAMERA_TARGET).normalize()
    if (!Number.isFinite(dir.x) || dir.lengthSq() === 0) dir.set(0, 0.08, 1).normalize()
    camera.position.copy(CAMERA_TARGET).addScaledVector(dir, dist)
    camera.near = 0.1
    camera.far = 120
    camera.updateProjectionMatrix()
    const c = controlsRef.current
    if (c) {
      c.target.copy(CAMERA_TARGET)
      ;(c as unknown as { minDistance: number; maxDistance: number }).minDistance = dist * 0.55
      ;(c as unknown as { minDistance: number; maxDistance: number }).maxDistance = dist * 1.25
      c.update()
    }
  }, [size.width, size.height, camera, controlsRef])

  return null
}

import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useWishStore } from '@/store/wishStore.ts'
import { wishSlot } from '../scene/treeShape.ts'
import { setSceneBridge } from './registry.ts'

/**
 * Cinematography for wish moments:
 *  - orbits the camera so the featured ornament faces the audience
 *  - slides the tree aside (view offset) to make room for the wish card
 *  - pauses auto-rotation while a wish is featured, resumes afterwards
 */
export function SceneDirector({ controls }: { controls: React.RefObject<OrbitControlsImpl | null> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const spotlight = useWishStore((s) => s.spotlight)
  const selected = useWishStore((s) => s.selected)
  const slide = useWishStore((s) => s.spotlightMode === 'slide')
  const featured = selected ?? spotlight
  // slideshow cards float in the corner: the tree keeps its full size and place
  const makeRoom = !!selected || (!!spotlight && !slide)

  const tween = useRef<{ from: number; to: number; start: number } | null>(null)
  const shift = useRef(0)
  const resumeAt = useRef(0)

  useEffect(() => setSceneBridge(camera, gl.domElement), [camera, gl])

  useEffect(() => {
    const c = controls.current
    if (!featured || !c) return
    const slot = wishSlot(useWishStore.getState().wishes.get(featured)?.slot ?? 0)
    const offset = camera.position.clone().sub(c.target)
    const current = Math.atan2(offset.x, offset.z)
    let goal = Math.atan2(slot.x, slot.z)
    // shortest way round
    while (goal - current > Math.PI) goal -= Math.PI * 2
    while (goal - current < -Math.PI) goal += Math.PI * 2
    tween.current = { from: current, to: goal, start: performance.now() }
  }, [featured, camera, controls])

  useFrame((_, dt) => {
    const c = controls.current
    if (!c) return
    const now = performance.now()

    // azimuth tween
    if (tween.current) {
      const k = Math.min(1, (now - tween.current.start) / 1800)
      const e = 1 - Math.pow(1 - k, 3)
      const az = THREE.MathUtils.lerp(tween.current.from, tween.current.to, e)
      const offset = camera.position.clone().sub(c.target)
      const sph = new THREE.Spherical().setFromVector3(offset)
      sph.theta = az
      camera.position.copy(c.target).add(new THREE.Vector3().setFromSpherical(sph))
      c.update()
      if (k >= 1) tween.current = null
    }

    // auto-rotate only when nothing is featured (with a short calm-down)
    if (featured) resumeAt.current = now + 2500
    c.autoRotate = !featured && now > resumeAt.current

    // slide the tree aside for the card: right on landscape, up on portrait
    const landscape = size.width >= size.height * 1.05
    const want = makeRoom ? 1 : 0
    shift.current = THREE.MathUtils.damp(shift.current, want, 3.2, dt)
    const sx = landscape ? -size.width * 0.17 * shift.current : 0
    const sy = landscape ? 0 : size.height * 0.14 * shift.current
    if (Math.abs(shift.current) > 1e-4) {
      camera.setViewOffset(size.width, size.height, sx, sy, size.width, size.height)
    } else if (camera.view?.enabled) {
      camera.clearViewOffset()
    }
  })

  return null
}

import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useWishStore } from '@/store/wishStore.ts'
import { wishSlot } from '../scene/treeShape.ts'
import { setSceneBridge } from './registry.ts'

const ROTATE_SPEED = 0.45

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
  const slideshow = useWishStore((s) => s.slideshow)
  const featured = selected ?? spotlight
  // new-wish and detail cards push the tree aside; slideshow cards sit top-right
  const makeRoom = !!selected || (!!spotlight && !slide)

  const tween = useRef<{ from: number; to: number; start: number } | null>(null)
  const shift = useRef({ x: 0, y: 0 })
  const resumeAt = useRef(0)
  const spin = useRef(ROTATE_SPEED)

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

    // auto-rotation: paused for new-wish and clicked cards (with a short calm-down),
    // but slideshow slides keep the tree turning once the camera has found the decoration.
    // Speed eases in/out so rotation never starts or stops with a jolt.
    const slideOnly = !!spotlight && slide && !selected
    if (featured && !slideOnly) resumeAt.current = now + 2500
    const wantSpin = !tween.current && (slideOnly || (!featured && now > resumeAt.current))
    spin.current = tween.current ? 0 : THREE.MathUtils.damp(spin.current, wantSpin ? ROTATE_SPEED : 0, 1.6, dt)
    c.autoRotate = spin.current > 0.002
    c.autoRotateSpeed = spin.current

    // where the tree should sit, as a fraction of the screen:
    //  - a wish card (new / clicked): tree moves right (landscape) or up (portrait)
    //  - slideshow: tree moves a little left to balance the top-right card;
    //    on phone widths it drops a little instead, under the card
    const landscape = size.width >= size.height * 1.05
    let tx = 0
    let ty = 0
    if (makeRoom) {
      if (landscape) tx = -0.19
      else ty = 0.14
    } else if (slideshow) {
      if (size.width < 640) ty = -0.11
      else tx = landscape ? 0.14 : 0.07
    }
    shift.current.x = THREE.MathUtils.damp(shift.current.x, tx, 2.4, dt)
    shift.current.y = THREE.MathUtils.damp(shift.current.y, ty, 2.4, dt)
    const sx = size.width * shift.current.x
    const sy = size.height * shift.current.y
    if (Math.abs(sx) + Math.abs(sy) > 0.05) {
      camera.setViewOffset(size.width, size.height, sx, sy, size.width, size.height)
    } else if (camera.view?.enabled) {
      camera.clearViewOffset()
    }
  })

  return null
}

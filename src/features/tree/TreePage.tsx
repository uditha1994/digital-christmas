import { useRef } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useWishSync } from '@/hooks/useWishSync.ts'
import { TreeScene } from './scene/TreeScene.tsx'
import { WishOrnaments } from './wishes/WishOrnaments.tsx'
import { SceneDirector } from './wishes/SceneDirector.tsx'
import { WishSpotlight } from './ui/WishSpotlight.tsx'
import { requestDetailClose, WishDetail } from './ui/WishDetail.tsx'
import { TreeHud } from './ui/TreeHud.tsx'
import { useWishStore } from '@/store/wishStore.ts'

export default function TreePage() {
  useWishSync()
  const controls = useRef<OrbitControlsImpl | null>(null)

  return (
    <main className="fixed inset-0 overflow-hidden bg-void select-none">
      <TreeScene
        controlsRef={controls}
        onPointerMissed={() => useWishStore.getState().selected && requestDetailClose()}
      >
        <WishOrnaments />
        <SceneDirector controls={controls} />
      </TreeScene>
      <WishSpotlight />
      <WishDetail />
      <TreeHud />
    </main>
  )
}

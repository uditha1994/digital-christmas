import { useRef } from 'react'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { useWishSync } from '@/hooks/useWishSync.ts'
import { TreeScene } from './scene/TreeScene.tsx'
import { WishOrnaments } from './wishes/WishOrnaments.tsx'
import { SceneDirector } from './wishes/SceneDirector.tsx'
import { WishSpotlight } from './ui/WishSpotlight.tsx'
import { requestDetailClose, WishDetail } from './ui/WishDetail.tsx'
import { TreeHud } from './ui/TreeHud.tsx'
import { Slideshow } from './ui/Slideshow.tsx'
import { SparkleBursts } from './ui/SparkleBursts.tsx'
import { useWishStore } from '@/store/wishStore.ts'
import { ErrorBoundary } from '@/app/ErrorBoundary.tsx'

function NoWebGL() {
  return (
    <div className="grid h-full place-items-center px-8 text-center">
      <div>
        <p className="font-display text-4xl text-snow">The tree needs 3D graphics</p>
        <p className="mt-3 text-mist">Please open this page in an up-to-date Chrome, Edge or Safari with hardware acceleration enabled.</p>
      </div>
    </div>
  )
}

export default function TreePage() {
  useWishSync()
  const controls = useRef<OrbitControlsImpl | null>(null)

  return (
    <main className="fixed inset-0 overflow-hidden bg-void select-none">
      <ErrorBoundary fallback={<NoWebGL />}>
        <TreeScene
          controlsRef={controls}
          onPointerMissed={() => useWishStore.getState().selected && requestDetailClose()}
        >
          <WishOrnaments />
          <SceneDirector controls={controls} />
        </TreeScene>
      </ErrorBoundary>
      <WishSpotlight />
      <Slideshow />
      <SparkleBursts />
      <WishDetail />
      <TreeHud />
    </main>
  )
}

import { useMemo } from 'react'
import { useWishStore } from '@/store/wishStore.ts'
import { WishOrnament } from './WishOrnament.tsx'

/** All guest wishes on the tree. */
export function WishOrnaments() {
  const wishes = useWishStore((s) => s.wishes)
  const fresh = useWishStore((s) => s.fresh)
  const list = useMemo(() => [...wishes.values()].sort((a, b) => a.seq - b.seq), [wishes])
  return (
    <group>
      {list.map((w, i) => (
        <WishOrnament key={w.id} wish={w} fresh={fresh.has(w.id)} order={i} />
      ))}
    </group>
  )
}

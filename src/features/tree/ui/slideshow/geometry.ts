import { useEffect, useState } from 'react'

/**
 * Where the slideshow's string of fairy lights hangs, where the greeting card
 * is tied on, and where the "up next" polaroids are pegged — all in screen px.
 * Wide screens: the string droops across the top-right, beside the tree (which
 * the camera nudges left). Tall/narrow screens: across the whole top.
 */
export interface Pt {
  x: number
  y: number
}

export interface StringGeometry {
  w: number
  h: number
  tall: boolean
  p0: Pt
  c: Pt
  p2: Pt
  /** where the card's ribbon is tied to the string */
  anchor: Pt
  /** ribbon length from the string down to the bow */
  ribbon: number
  cardWidth: number
  miniSize: number
  /** where each up-next polaroid is pegged */
  minis: Pt[]
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export function quad(p0: Pt, c: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t
  return { x: u * u * p0.x + 2 * u * t * c.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * c.y + t * t * p2.y }
}

export function quadTangent(p0: Pt, c: Pt, p2: Pt, t: number): Pt {
  const u = 1 - t
  return { x: 2 * u * (c.x - p0.x) + 2 * t * (p2.x - c.x), y: 2 * u * (c.y - p0.y) + 2 * t * (p2.y - c.y) }
}

/** the point on the string directly above screen x (the string runs left → right) */
function onString(p0: Pt, c: Pt, p2: Pt, x: number): Pt {
  let lo = 0
  let hi = 1
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2
    if (quad(p0, c, p2, mid).x < x) lo = mid
    else hi = mid
  }
  return quad(p0, c, p2, (lo + hi) / 2)
}

export function measure(w: number, h: number): StringGeometry {
  const narrow = w < 640
  const tall = narrow || h > w * 0.95

  if (!tall) {
    const p0 = { x: w * 0.47, y: -h * 0.012 }
    const c = { x: w * 0.73, y: h * 0.25 }
    const p2 = { x: w * 1.01, y: h * 0.02 }
    const cardWidth = clamp(w * 0.26, 288, 480)
    const miniSize = clamp(w * 0.045, 54, 92)
    const gap = w * 0.024
    const ax = w * 0.71
    const minis: Pt[] = []
    for (let k = 0; k < 2; k++) {
      const x = ax + cardWidth / 2 + gap + miniSize / 2 + k * (miniSize + gap)
      if (x + miniSize / 2 < w - 10) minis.push(onString(p0, c, p2, x))
    }
    return { w, h, tall, p0, c, p2, anchor: onString(p0, c, p2, ax), ribbon: clamp(h * 0.05, 30, 60), cardWidth, miniSize, minis }
  }

  // keep clear of the "Slideshow" badge in the top-left corner
  if (narrow) {
    const top = 58
    const p0 = { x: -w * 0.02, y: top }
    const c = { x: w * 0.5, y: top + h * 0.07 }
    const p2 = { x: w * 1.02, y: top }
    const cardWidth = w * 0.9
    return { w, h, tall, p0, c, p2, anchor: onString(p0, c, p2, w * 0.5), ribbon: clamp(h * 0.03, 20, 36), cardWidth, miniSize: 0, minis: [] }
  }
  const p0 = { x: w * 0.26, y: -h * 0.006 }
  const c = { x: w * 0.66, y: h * 0.13 }
  const p2 = { x: w * 1.02, y: -h * 0.006 }
  const cardWidth = clamp(w * 0.42, 256, 448)
  const ax = Math.min(w * 0.69, w - cardWidth / 2 - w * 0.03)
  return { w, h, tall, p0, c, p2, anchor: onString(p0, c, p2, ax), ribbon: clamp(h * 0.035, 22, 44), cardWidth, miniSize: 0, minis: [] }
}

export function useStringGeometry() {
  const [geo, setGeo] = useState(() => measure(window.innerWidth, window.innerHeight))
  useEffect(() => {
    const onResize = () => setGeo(measure(window.innerWidth, window.innerHeight))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return geo
}

import * as THREE from 'three'

const loader = new THREE.TextureLoader()
const cache = new Map<string, Promise<THREE.Texture>>()

/** Loads (once) the small square selfie thumbnail used on an ornament medallion. */
export function loadPhotoTexture(url: string): Promise<THREE.Texture> {
  let p = cache.get(url)
  if (!p) {
    p = loader.loadAsync(url).then((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 4
      tex.generateMipmaps = true
      tex.minFilter = THREE.LinearMipmapLinearFilter
      return tex
    })
    p.catch(() => cache.delete(url)) // allow a retry later
    cache.set(url, p)
  }
  return p
}

import type * as THREE from 'three'

/**
 * Particle sizes are authored for a ~700px-tall render. Scaling by the actual
 * drawing-buffer height keeps the tree equally dense on a phone, a laptop and
 * a 4K TV, instead of particles shrinking as the screen grows.
 */
export function pointScale(gl: THREE.WebGLRenderer) {
  return gl.domElement.height / 700
}

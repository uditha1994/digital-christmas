import { pointScale } from './pointScale.ts'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry32, surfacePoint, TREE_BASE_Y, TREE_HEIGHT } from './treeShape.ts'

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uProgress;
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aFreq;
  attribute float aPattern;
  attribute float aRise;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float t = uTime * aFreq + aPhase * 6.28318;
    float blink;
    if (aPattern < 0.33) {
      blink = 0.25 + 0.75 * pow(0.5 + 0.5 * sin(t), 3.0);          // slow breathe
    } else if (aPattern < 0.66) {
      blink = step(0.55, fract(t * 0.16)) * 0.9 + 0.1;              // on/off chase
    } else {
      blink = 0.2 + 0.8 * pow(max(0.0, sin(t * 1.7)), 12.0);        // quick sparkle
    }
    float on = smoothstep(aRise, aRise + 0.08, uProgress * 1.2 - 0.15);
    vColor = aColor;
    vAlpha = blink * on;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uPixelRatio * (18.0 + blink * 30.0) / -mv.z;
  }
`
const fragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float core = smoothstep(0.18, 0.0, d);
    float halo = pow(smoothstep(0.5, 0.0, d), 3.0) * 0.6;
    float a = (core + halo) * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }
`

const COLORS = ['#ffe3a3', '#fff6e0', '#ffd27a', '#b9f7d4']

/** Small fairy lights scattered over the branch tips, each blinking on its own rhythm. */
export function TwinkleLights({ count = 170, progress }: { count?: number; progress: React.RefObject<number> }) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const rand = mulberry32(4242)
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const phase = new Float32Array(count)
    const freq = new Float32Array(count)
    const pattern = new Float32Array(count)
    const rise = new Float32Array(count)
    const v = new THREE.Vector3()
    const c = new THREE.Color()
    const span = TREE_HEIGHT - TREE_BASE_Y
    for (let i = 0; i < count; i++) {
      const y = TREE_BASE_Y + 0.3 + Math.pow(rand(), 0.8) * (span - 0.8)
      surfacePoint(y, rand() * Math.PI * 2, 0.02 + rand() * 0.2, v)
      pos.set([v.x, v.y, v.z], i * 3)
      c.set(COLORS[Math.floor(rand() * COLORS.length)]).convertLinearToSRGB()
      col.set([c.r, c.g, c.b], i * 3)
      phase[i] = rand()
      freq[i] = 0.6 + rand() * 1.8
      pattern[i] = rand()
      rise[i] = (y - TREE_BASE_Y) / span
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    g.setAttribute('aFreq', new THREE.BufferAttribute(freq, 1))
    g.setAttribute('aPattern', new THREE.BufferAttribute(pattern, 1))
    g.setAttribute('aRise', new THREE.BufferAttribute(rise, 1))
    return g
  }, [count])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uProgress: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )

  useFrame((s) => {
    material.uniforms.uTime.value = s.clock.elapsedTime
    material.uniforms.uPixelRatio.value = pointScale(gl)
    material.uniforms.uProgress.value = progress.current ?? 1
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}

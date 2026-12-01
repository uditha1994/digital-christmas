import { pointScale } from './pointScale.ts'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry32 } from './treeShape.ts'
import { useQuality } from './quality.ts'

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uTop;
  attribute float aSpeed;
  attribute float aPhase;
  attribute float aSize;
  varying float vAlpha;
  varying float vRot;
  void main() {
    vec3 p = position;
    // wrap continuously from top to floor: no visible resets
    p.y = mod(position.y - uTime * aSpeed, uTop);
    p.x += sin(uTime * 0.35 + aPhase * 6.28) * 0.35;
    p.z += cos(uTime * 0.3 + aPhase * 4.0) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    // fade at the very top and as flakes touch the floor
    vAlpha = smoothstep(0.0, 0.8, p.y) * smoothstep(uTop, uTop - 2.0, p.y);
    vRot = uTime * (0.3 + aPhase) + aPhase * 10.0;
    gl_PointSize = aSize * uPixelRatio * 34.0 / -mv.z;
  }
`

const fragment = /* glsl */ `
  varying float vAlpha;
  varying float vRot;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float c = cos(vRot), s = sin(vRot);
    uv = mat2(c, -s, s, c) * uv;
    float r = length(uv);
    float a = atan(uv.y, uv.x);
    // six-armed crystal: thin arms + soft core
    float arms = pow(abs(cos(a * 3.0)), 18.0) * smoothstep(0.5, 0.05, r);
    float core = smoothstep(0.16, 0.0, r);
    float alpha = clamp(arms * 0.9 + core, 0.0, 1.0) * vAlpha * 0.75;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vec3(0.92, 0.98, 0.96) * alpha, alpha);
  }
`

export function Snowfall() {
  const { snowCount } = useQuality()
  const gl = useThree((s) => s.gl)
  const top = 11

  const geometry = useMemo(() => {
    const rand = mulberry32(77)
    const pos = new Float32Array(snowCount * 3)
    const speed = new Float32Array(snowCount)
    const phase = new Float32Array(snowCount)
    const size = new Float32Array(snowCount)
    for (let i = 0; i < snowCount; i++) {
      const r = 1.5 + Math.sqrt(rand()) * 11
      const a = rand() * Math.PI * 2
      pos.set([Math.cos(a) * r, rand() * top, Math.sin(a) * r - 2], i * 3)
      speed[i] = 0.25 + rand() * 0.45
      phase[i] = rand()
      size[i] = 0.4 + Math.pow(rand(), 3) * 1.6
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    return g
  }, [snowCount])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uTop: { value: top } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  )
  useFrame((s) => {
    const uniforms = material.uniforms
    uniforms.uTime.value = s.clock.elapsedTime
    uniforms.uPixelRatio.value = pointScale(gl)
  })

  return (
    <points geometry={geometry} material={material} frustumCulled={false} />
  )
}

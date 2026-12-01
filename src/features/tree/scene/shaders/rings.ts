/** Dashed, rotating hologram rings for the projector base. */
export const ringVertex = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    vUv = uv;
    vPos = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
export const ringFragment = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uDashes;
  uniform float uDuty;
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  varying vec3 vPos;
  void main() {
    float a = atan(vPos.y, vPos.x) / 6.28318 + 0.5;
    float dash = step(fract(a * uDashes + uTime * uSpeed), uDuty);
    // soften the inner/outer edges of the ring band
    float edge = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.65, vUv.y);
    float sweep = 0.55 + 0.45 * pow(0.5 + 0.5 * sin((a + uTime * uSpeed * 0.5) * 6.28318), 6.0);
    float alpha = dash * edge * uOpacity * sweep;
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`

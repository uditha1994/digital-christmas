/** Holographic needle particles: assemble from a scattered cloud, sway, twinkle, scanline sweep. */
export const foliageVertex = /* glsl */ `
  uniform float uTime;
  uniform float uProgress;   // 0 → 1 entrance assembly
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uHeight;

  attribute vec3 aScatter;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  attribute float aRise;

  varying vec3 vColor;
  varying float vAlpha;

  float easeOutCubic(float x) { return 1.0 - pow(1.0 - x, 3.0); }

  void main() {
    // bottom assembles first, the crown last
    float p = clamp(uProgress * 1.7 - aRise * 0.7, 0.0, 1.0);
    float e = easeOutCubic(p);

    // swirl in while assembling
    float swirl = (1.0 - e) * 3.0;
    float c = cos(swirl), s = sin(swirl);
    vec3 from = vec3(aScatter.x * c - aScatter.z * s, aScatter.y, aScatter.x * s + aScatter.z * c);
    vec3 pos = mix(from, position, e);

    // gentle breeze, stronger at branch tips
    float tip = length(position.xz);
    pos.x += sin(uTime * 0.7 + position.y * 1.4 + aPhase) * 0.012 * tip;
    pos.z += cos(uTime * 0.6 + position.y * 1.1 + aPhase) * 0.012 * tip;
    pos.y += sin(uTime * 1.3 + aPhase * 6.0) * 0.006;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float twinkle = 0.72 + 0.28 * sin(uTime * (0.8 + aPhase * 1.7) + aPhase * 40.0);
    // slow holographic scan band travelling up the tree
    float band = fract(uTime * 0.07) * (uHeight + 2.0) - 1.0;
    float scan = smoothstep(0.55, 0.0, abs(position.y - band));

    vColor = aColor * (twinkle + scan * 0.9);
    vAlpha = mix(0.0, 1.0, smoothstep(0.0, 0.25, p));

    gl_PointSize = uSize * aSize * uPixelRatio * (1.0 + scan * 0.35) / -mv.z;
  }
`

export const foliageFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.0, d);
    float a = pow(core, 2.2) * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }
`

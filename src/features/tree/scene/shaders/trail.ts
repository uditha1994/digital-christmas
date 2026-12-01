/**
 * Infinity light trail. Every point knows its parameter t (0 = bottom, 1 = top)
 * along the spiral. Light "heads" travel up the curve; because the head
 * position is fract()-wrapped and several heads are spaced evenly, there is
 * never a visible reset — the loop is endless.
 */
export const trailVertex = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPixelRatio;
  uniform float uReveal;
  uniform vec3 uHead;
  uniform vec3 uTail;
  uniform float uBase;

  attribute float aT;
  attribute float aDust;
  attribute float aPhase;
  attribute float aSize;

  varying vec3 vColor;
  varying float vAlpha;

  const int HEADS = 3;

  void main() {
    float glow = 0.0;
    float hot = 0.0;
    for (int k = 0; k < HEADS; k++) {
      float d = fract(uTime * uSpeed - aT + float(k) / float(HEADS));
      glow += exp(-d * mix(16.0, 9.0, aDust));
      hot += exp(-d * 90.0);
    }
    // ribbon draws itself on during the intro, then lives forever
    float revealed = smoothstep(uReveal, uReveal - 0.03, aT);
    float ends = smoothstep(0.0, 0.05, aT) * smoothstep(1.0, 0.93, aT);
    float twinkle = 0.6 + 0.4 * sin(uTime * (2.0 + aPhase * 5.0) + aPhase * 50.0);

    float base = mix(uBase, uBase * 0.35 * twinkle, aDust);
    vAlpha = (base + glow * mix(1.0, 0.75, aDust)) * ends * revealed;
    vColor = mix(uTail, uHead, clamp(hot * 1.4, 0.0, 1.0));

    vec3 pos = position;
    // dust drifts outward a touch as the head passes
    pos += normalize(vec3(position.x, 0.0, position.z) + 1e-4) * glow * aDust * 0.05;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (26.0 + glow * 22.0 + hot * 30.0) / -mv.z;
  }
`

export const trailFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = pow(smoothstep(0.5, 0.0, d), 2.0) * vAlpha;
    gl_FragColor = vec4(vColor * a, a);
  }
`

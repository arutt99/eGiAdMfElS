// Builds the floating island diorama for a map: terrain, water, sky, foliage, and props.
import * as THREE from 'three';
import { INK } from './style';
import { clamp, DataUtilsHalf, fbm, makeRng, smoothstep } from '../core/util-render';
import { PATH_WIDTH, type World } from '../sim/world';
import { BIOMES, colorOf, type Biome } from './biomes';
import { lanternGeo, riftGeo } from './creature-models';
import { decorGeo } from './decor-models';
import type { Quality } from './engine';
import { Mats, paint, shared, celPatch, inked } from './materials';
import { MB } from './mb';

const TERRAIN_FRAG_HEAD = /* glsl */ `
  varying vec3 vPWorld;
  varying vec3 vPNormal;
  uniform sampler2D uBrush, uField, uBuild;
  uniform vec2 uExt, uHalf;
  uniform vec3 uGroundA, uGroundB, uGroundC, uRockA, uRockB, uRoadA, uRoadB, uShore, uPeak;
  uniform float uPeakH, uCobble, uPathW, uWaterLevel, uHasWater, uBuildOn, uTime;
  uniform vec4 uRing; uniform vec3 uRingColor;
  uniform vec4 uRing2; uniform vec3 uRing2Color;
  uniform vec3 uRim;

  vec2 hash22(vec2 p) {
    vec3 a = fract(p.xyx * vec3(123.34, 234.34, 345.65));
    a += dot(a, a + 34.45);
    return fract(vec2(a.x * a.y, a.y * a.z));
  }
  // Cell distance for rounded cobblestones along the roads.
  vec3 cobbles(vec2 p) {
    vec2 ip = floor(p), fp = fract(p);
    float d1 = 8.0, d2 = 8.0; vec2 idc = vec2(0.0);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = hash22(ip + g);
      vec2 r = g + o - fp;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; idc = ip + g; }
      else if (d < d2) { d2 = d; }
    }
    return vec3(sqrt(d2) - sqrt(d1), hash22(idc));
  }
`;

const WATER_VERT = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const WATER_FRAG = /* glsl */ `
  uniform sampler2D uBrush, uField;
  uniform vec2 uExt;
  uniform vec3 uShallow, uDeep, uSky, uSun, uFog, uFoam;
  uniform vec3 uSunDir;
  uniform float uTime, uLava, uFogDensity, uLevel;
  varying vec3 vW;
  void main() {
    vec2 fuv = (vW.xz + uExt) / (2.0 * uExt);
    vec2 fieldSize = vec2(textureSize(uField, 0));
    float h = texture2D(uField, (fuv * (fieldSize - 1.0) + 0.5) / fieldSize).g;
    if (h < -5.0 || h > uLevel + 0.08) discard;
    float depth = clamp(uLevel - h, 0.0, 2.2);
    float t = uTime;
    vec3 col; float alpha;
    if (uLava > 0.5) {
      vec2 p = vW.xz * 0.05;
      float n1 = texture2D(uBrush, p + vec2(t * 0.012, t * 0.006)).r;
      float n2 = texture2D(uBrush, p * 2.3 - vec2(t * 0.018, -t * 0.012) + n1 * 0.15).r;
      float n3 = texture2D(uBrush, p * 5.1 + vec2(t * 0.02) + n2 * 0.08).r;
      float m = smoothstep(0.4, 0.62, n1 * 0.45 + n2 * 0.35 + n3 * 0.2);
      float pulse = 0.85 + 0.15 * sin(t * 0.8 + n1 * 9.0);
      col = mix(vec3(0.16, 0.03, 0.02), uDeep * 2.0, m);
      col = mix(col, uShallow * 4.2, smoothstep(0.54, 0.7, n1 * 0.4 + n2 * 0.4 + n3 * 0.2)) * pulse;
      float crust = texture2D(uBrush, p * 0.58 + vec2(t * 0.005, n2 * 0.12), 2.0).r;
      float fissure = abs(crust + 0.24 * (n1 - 0.5) - 0.49);
      col *= 0.38 + 0.62 * m;
      col += uShallow * (2.5 * (1.0 - smoothstep(0.0, 0.35, depth))
        + 1.45 * pulse * (1.0 - smoothstep(0.003, 0.017, fissure)));
      alpha = 1.0;
    } else {
      vec2 p = vW.xz;
      vec2 s1 = p * 0.11 + vec2(t * 0.013, t * 0.009);
      vec2 s2 = p * 0.27 - vec2(t * 0.021, -t * 0.012);
      float n1 = texture2D(uBrush, s1).r;
      float n2 = texture2D(uBrush, s2).r;
      vec3 nrm = normalize(vec3((n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.45, 1.0, (n2 - 0.5) * 0.55 - (n1 - 0.5) * 0.45));
      vec3 view = normalize(cameraPosition - vW);
      float fres = pow(1.0 - clamp(dot(view, nrm), 0.0, 1.0), 3.0);
      float ripple = sin(p.y * 6.2 + 8.0 * n1 + 10.0 * n2 + t * 1.4);
      float flecks = smoothstep(0.552, 0.61, n1 * 0.4 + n2 * 0.6);
      col = mix(uShallow, uDeep, smoothstep(0.08, 1.8, depth + (n1 - 0.5) * 1.3));
      col *= 0.86 + 0.26 * smoothstep(0.42, 0.55, n1 + 0.045 * ripple);
      col += uFoam * flecks * smoothstep(0.82, 0.99, ripple) * 0.52;
      col = mix(col, uSky, fres * 0.75 + 0.05);
      vec3 hv = normalize(uSunDir + view);
      float spec = pow(max(dot(nrm, hv), 0.0), 170.0);
      col += uSun * ${INK ? 'smoothstep(0.5, 0.6, spec) * 0.4' : 'spec * 2.4'};
      // Stylized foam ripples washing against the shore.
      float wave = sin(depth * 17.0 - t * 1.35 + n1 * 5.0);
      float foam = smoothstep(0.7, 0.98, wave) * (1.0 - smoothstep(0.08, 0.66, depth)) * 0.83;
      foam += 1.0 - smoothstep(0.03, 0.14, depth);
      col = mix(col, uFoam * 0.8, clamp(foam, 0.0, 1.0) * 0.6);
      alpha = smoothstep(0.0, 0.25, depth) * 0.26 + 0.74;
    }
    float d = length(cameraPosition - vW);
    float fog = 1.0 - exp(-d * d * uFogDensity * uFogDensity);
    gl_FragColor = vec4(mix(col, uFog, fog), alpha);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith, uHorizon, uLow, uSun, uSunDir, uCloud;
  uniform sampler2D uBrush;
  uniform float uTime, uAurora, uStars;
  varying vec3 vDir;
  float rnd(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    vec3 col = y > 0.0 ? mix(uHorizon, uZenith, pow(clamp(y * 1.15, 0.0, 1.0), 0.55)) : mix(uHorizon, uLow, pow(clamp(-y * 4.0, 0.0, 1.0), 0.6));
    float s = max(dot(d, uSunDir), 0.0);
    col += uSun * (pow(s, 6.0) * 0.16 + pow(s, 60.0) * 0.45 + pow(s, 900.0) * 3.0);
    if (y > 0.0) {
      vec2 p = d.xz / (y + 0.22);
      float n = texture2D(uBrush, p * 0.08 + vec2(uTime * 0.0016, 0.0)).r * 0.6 + texture2D(uBrush, p * 0.2 - vec2(uTime * 0.0024, 0.0)).r * 0.4;
      float c = smoothstep(0.48, 0.66, n) * smoothstep(0.0, 0.3, y) * 0.75;
      col = mix(col, uCloud * (0.86 + s * 0.4), c);
      if (uStars > 0.0) {
        vec3 cell = floor(d * 170.0);
        float st = step(0.9965, rnd(cell)) * smoothstep(0.08, 0.5, y) * (1.0 - c);
        col += vec3(0.9, 0.95, 1.0) * st * uStars * (0.5 + 0.5 * sin(uTime * 2.0 + rnd(cell + 3.0) * 30.0));
      }
      if (uAurora > 0.0) {
        float band = sin(p.x * 1.8 + uTime * 0.14 + texture2D(uBrush, p * 0.05).r * 7.0) * 0.5 + 0.5;
        float a = pow(band, 4.0) * smoothstep(0.06, 0.32, y) * smoothstep(0.9, 0.35, y);
        col += mix(vec3(0.1, 0.9, 0.6), vec3(0.6, 0.25, 0.95), clamp(y * 1.5, 0.0, 1.0)) * a * 0.5;
      }
    }
    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_FRAG = /* glsl */ `
  uniform sampler2D uBrush;
  uniform vec3 uLit, uShade, uFade, uSunDir;
  uniform float uTime, uAlpha, uScale, uSpeed;
  varying vec3 vW;
  void main() {
    vec2 p = vW.xz * 0.0021 * uScale;
    vec2 wind = vec2(uTime * 0.0024, uTime * 0.0011) * uSpeed;
    float n = texture2D(uBrush, p + wind).r * 0.52 + texture2D(uBrush, p * 2.7 - wind * 1.6).r * 0.3 + texture2D(uBrush, p * 6.9 + wind * 2.2).r * 0.18;
    vec2 lp = p + uSunDir.xz * 0.012;
    float nl = texture2D(uBrush, lp + wind).r * 0.52 + texture2D(uBrush, lp * 2.7 - wind * 1.6).r * 0.3 + texture2D(uBrush, lp * 6.9 + wind * 2.2).r * 0.18;
    float d = smoothstep(0.42, 0.6, n);
    float lit = clamp(0.5 + (n - nl) * 6.0, 0.0, 1.0);
    vec3 col = mix(uShade, uLit, lit * 0.8 + d * 0.2);
    float dist = length(vW.xz);
    float fade = smoothstep(800.0, 190.0, dist);
    col = mix(uFade, col, fade);
    gl_FragColor = vec4(col, d * uAlpha * mix(0.65, 1.0, fade));
  }
`;

const RAY_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uTime, uSeed;
  varying vec2 vUv; varying float vFace;
  void main() {
    float across = sin(vUv.x * 3.14159);
    float along = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
    float flick = 0.68 + 0.32 * sin(uTime * 0.35 + uSeed * 9.0);
    gl_FragColor = vec4(uColor, pow(across, 2.4) * along * flick * 0.1 * smoothstep(0.12, 0.5, vFace));
  }
`;

const AMBIENT_VERT = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uScale, uSize, uPulse, uWobble;
  uniform vec3 uVel, uBox;
  varying float vA;
  void main() {
    vec3 p = position + uVel * uTime * (0.6 + aSeed.w * 0.8);
    p.x += sin(uTime * 0.5 * (0.5 + aSeed.x) + aSeed.y * 6.28) * uWobble;
    p.z += cos(uTime * 0.42 * (0.5 + aSeed.y) + aSeed.z * 6.28) * uWobble;
    p.y += sin(uTime * 0.8 * (0.5 + aSeed.z) + aSeed.x * 6.28) * uWobble * 0.4;
    // Wrap inside the box so the volume always stays full.
    p = mod(p + uBox, uBox * 2.0) - uBox;
    p.y += uBox.y;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    float pulse = uPulse > 0.0 ? pow(0.5 + 0.5 * sin(uTime * uPulse * (0.6 + aSeed.x) + aSeed.z * 40.0), 3.0) : 1.0;
    float edgeY = smoothstep(0.0, 2.0, p.y + 4.0);
    vA = pulse * edgeY;
    gl_PointSize = min(uSize * (0.5 + aSeed.w) * uScale / -mv.z, 48.0);
    gl_Position = projectionMatrix * mv;
  }
`;
const AMBIENT_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uAlpha;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = pow(max(1.0 - d, 0.0), 2.0);
    gl_FragColor = vec4(uColor, a * vA * uAlpha);
  }
`;

const PORTAL_FRAG = /* glsl */ `
  uniform sampler2D uBrush; uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 q = vUv - 0.5;
    float r = length(q) * 2.0;
    if (r > 1.0) discard;
    float a = atan(q.y, q.x + 0.00001);
    float swirl = texture2D(uBrush, vec2(a * 0.32 + r * 0.8 - uTime * 0.07, r * 0.3 - uTime * 0.11)).r;
    vec3 col = mix(vec3(0.02, 0.0, 0.05), vec3(0.75, 0.2, 1.3), smoothstep(0.38, 0.78, swirl) * r);
    col += vec3(1.6, 0.42, 1.4) * smoothstep(0.74, 1.0, r);
    float spiral = sin(a * 3.0 + r * 14.0 - uTime * 1.7 + swirl * 3.0);
    col += vec3(0.56, 0.16, 1.25) * smoothstep(0.58, 1.0, spiral) * smoothstep(0.15, 0.7, r);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class Stage {
  scene = new THREE.Scene();
  biome: Biome;
  uniforms: Record<string, THREE.IUniform> = {};
  sun: THREE.DirectionalLight;
  lantern = new THREE.Group();
  lanternCore!: THREE.Mesh;
  lanternLight!: THREE.PointLight;
  lanternHalo!: THREE.Sprite;
  lanternPos = new THREE.Vector3();
  riftSpots: THREE.Vector3[] = [];
  flashLights: THREE.PointLight[] = [];
  private disposables: { dispose(): void }[] = [];
  private islets: { obj: THREE.Object3D; y: number; phase: number }[] = [];
  private titleSparks!: THREE.Points;
  private animated: THREE.ShaderMaterial[] = [];
  private fieldTex!: THREE.DataTexture;
  private buildTex!: THREE.DataTexture;
  private windmills: THREE.Object3D[] = [];

  constructor(public world: World, public q: Quality, pixelRatio: number) {
    this.biome = BIOMES[world.map.biome];
    const b = this.biome;
    this.scene.fog = new THREE.FogExp2(b.fog, b.fogDensity);
    this.scene.background = null;

    const sunDir = new THREE.Vector3(...b.sunDir).normalize();
    this.sun = new THREE.DirectionalLight(b.sunColor, b.sunI);
    this.sun.position.copy(sunDir).multiplyScalar(170);
    this.sun.castShadow = true;
    const ext = world.extW * 1.04;
    const cam = this.sun.shadow.camera;
    cam.left = -ext; cam.right = ext; cam.top = ext; cam.bottom = -ext; cam.near = 20; cam.far = 340;
    this.sun.shadow.mapSize.set(q.shadow, q.shadow);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 3;
    this.scene.add(this.sun);
    this.scene.add(new THREE.HemisphereLight(b.hemiSky, b.hemiGround, b.hemiI));
    shared.uRim.value.set(b.rim);
    shared.uInkRef.value = 1.18 / ((b.sunI * 0.75 + b.hemiI * 0.8) / Math.PI);

    this.buildField();
    this.buildTerrain();
    if (world.hasWater) this.buildWater(sunDir);
    this.buildSky(sunDir);
    this.buildDecor();
    this.buildGrass();
    this.buildRoadside();
    this.buildIslets();
    if (q.rays && b.rays > 0 && !INK) this.buildRays(sunDir);
    this.buildAmbient(pixelRatio);
    this.buildLantern();
    this.buildRifts();
    this.buildEnvironment(sunDir);
    // A fixed pool of lights for explosions; the count stays constant so shaders never recompile.
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 24, 1.6);
      this.flashLights.push(l);
      this.scene.add(l);
    }
  }

  private track<T extends { dispose(): void }>(d: T): T {
    this.disposables.push(d);
    return d;
  }

  private buildEnvironment(sunDir: THREE.Vector3) {
    // Soft sky-colored image-based light. Gives metal something to reflect.
    const b = this.biome;
    const envScene = new THREE.Scene();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { a: { value: colorOf(b.zenith) }, c: { value: colorOf(b.horizon) }, l: { value: colorOf(b.hemiGround) }, s: { value: colorOf(b.sunColor) }, d: { value: sunDir } },
      vertexShader: `varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 a,c,l,s,d; varying vec3 v; void main(){ vec3 n=normalize(v); vec3 col = n.y>0.0? mix(c,a,pow(n.y,0.6)) : mix(c,l,pow(-n.y,0.5)); col += s*pow(max(dot(n,d),0.0),24.0)*5.0; gl_FragColor=vec4(col,1.0);} `,
    });
    envScene.add(new THREE.Mesh(this.track(new THREE.SphereGeometry(10, 24, 16)), this.track(mat)));
    this.envScene = envScene;
    this.envI = b.envI;
  }
  envScene: THREE.Scene | null = null;
  envI = 0.4;

  /** Must be called with the renderer once before first use. */
  bakeEnvironment(renderer: THREE.WebGLRenderer) {
    if (!this.envScene || this.envRT) return;
    const gen = new THREE.PMREMGenerator(renderer);
    const rt = gen.fromScene(this.envScene, 0.04);
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = this.envI;
    gen.dispose();
    this.track(rt);
    this.envRT = rt;
  }

  /** Bakes the sky lighting again after the graphics context was lost, which erased it. */
  rebakeEnvironment(renderer: THREE.WebGLRenderer) {
    this.envRT?.dispose();
    this.envRT = null;
    this.bakeEnvironment(renderer);
  }
  private envRT: THREE.WebGLRenderTarget | null = null;

  private buildField() {
    const w = this.world;
    const density = 2; // samples per world unit
    const fw = Math.ceil(w.extW * 2 * density) + 1;
    const fh = Math.ceil(w.extH * 2 * density) + 1;
    const data = new Uint16Array(fw * fh * 4);
    let k = 0;
    for (let j = 0; j < fh; j++) {
      for (let i = 0; i < fw; i++) {
        const x = (i / (fw - 1)) * w.extW * 2 - w.extW;
        const z = (j / (fh - 1)) * w.extH * 2 - w.extH;
        data[k++] = DataUtilsHalf(w.roadDistance(x, z));
        data[k++] = DataUtilsHalf(w.height(x, z));
        data[k++] = 0;
        // A broad wash of light, independent of the repeating brush texture.
        data[k++] = DataUtilsHalf(fbm(x * 0.053, z * 0.053, w.map.seed + 17, 3));
      }
    }
    // Stamp contact shade into the unused blue channel once per island. Work only
    // within each footprint and take the deepest shade where canopies overlap.
    const shade = (x: number, z: number, radius: number) => {
      const cx = (x + w.extW) * density, cz = (z + w.extH) * density;
      const r = radius * density;
      for (let j = Math.max(0, Math.ceil(cz - r)); j <= Math.min(fh - 1, cz + r); j++) {
        for (let i = Math.max(0, Math.ceil(cx - r)); i <= Math.min(fw - 1, cx + r); i++) {
          const falloff = Math.max(0, 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (r * r));
          const idx = (j * fw + i) * 4 + 2;
          data[idx] = Math.max(data[idx], DataUtilsHalf(falloff * falloff));
        }
      }
    };
    for (const b of w.blockers) shade(b.x, b.z, b.r * 2.1 + 0.65);
    for (const path of w.map.paths) shade(path[0][0], path[0][1], 5);
    const path = w.map.paths[0];
    shade(...path[path.length - 1], 5);
    const tex = new THREE.DataTexture(data, fw, fh, THREE.RGBAFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.needsUpdate = true;
    this.fieldTex = this.track(tex);

    const bw = Math.ceil(w.extW * 2) + 1;
    const bh = Math.ceil(w.extH * 2) + 1;
    const bdata = new Uint8Array(bw * bh);
    for (let j = 0; j < bh; j++) {
      for (let i = 0; i < bw; i++) {
        const x = (i / (bw - 1)) * w.extW * 2 - w.extW;
        const z = (j / (bh - 1)) * w.extH * 2 - w.extH;
        bdata[j * bw + i] = Math.abs(x) <= w.halfW && Math.abs(z) <= w.halfH && !w.buildProblem(x, z) ? 255 : 0;
      }
    }
    const btex = new THREE.DataTexture(bdata, bw, bh, THREE.RedFormat, THREE.UnsignedByteType);
    btex.minFilter = btex.magFilter = THREE.LinearFilter;
    btex.needsUpdate = true;
    this.buildTex = this.track(btex);
  }

  private buildTerrain() {
    const w = this.world;
    const b = this.biome;
    const step = this.q.terrainStep;
    const inkGround = INK;
    const inkTint = `vec3(${b.ink.tint.map((v) => v.toFixed(3)).join(', ')})`;
    const nx = Math.ceil((w.extW * 2) / step) + 1;
    const nz = Math.ceil((w.extH * 2) / step) + 1;
    const pos = new Float32Array(nx * nz * 3);
    const nrm = new Float32Array(nx * nz * 3);
    let k = 0;
    const e = 0.6;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const x = -w.extW + i * step;
        const z = -w.extH + j * step;
        const y = w.height(x, z);
        pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
        const hl = w.height(x - e, z), hr = w.height(x + e, z), hd = w.height(x, z - e), hu = w.height(x, z + e);
        const nl = Math.hypot(hl - hr, 2 * e, hd - hu);
        nrm[k] = (hl - hr) / nl; nrm[k + 1] = (2 * e) / nl; nrm[k + 2] = (hd - hu) / nl;
        k += 3;
      }
    }
    const idx: number[] = [];
    for (let j = 0; j < nz - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const a = j * nx + i, c = a + nx, bb = a + 1, d = c + 1;
        if (pos[a * 3 + 1] < -26 && pos[bb * 3 + 1] < -26 && pos[c * 3 + 1] < -26 && pos[d * 3 + 1] < -26) continue;
        idx.push(a, c, bb, bb, c, d);
      }
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    geo.setIndex(idx);
    this.track(geo);

    const u: Record<string, THREE.IUniform> = {
      uBrush: shared.uBrush,
      uTime: shared.uTime,
      uRim: shared.uRim,
      uInkRef: shared.uInkRef,
      uField: { value: this.fieldTex },
      uBuild: { value: this.buildTex },
      uExt: { value: new THREE.Vector2(w.extW, w.extH) },
      uHalf: { value: new THREE.Vector2(w.halfW, w.halfH) },
      uGroundA: { value: colorOf(b.groundA) },
      uGroundB: { value: colorOf(b.groundB) },
      uGroundC: { value: colorOf(b.groundC) },
      uRockA: { value: colorOf(b.rockA) },
      uRockB: { value: colorOf(b.rockB) },
      uRoadA: { value: colorOf(b.roadA) },
      uRoadB: { value: colorOf(b.roadB) },
      uShore: { value: colorOf(b.shore) },
      uPeak: { value: colorOf(b.peak) },
      uPeakH: { value: b.peakH },
      uCobble: { value: b.cobble },
      uPathW: { value: PATH_WIDTH },
      uWaterLevel: { value: w.waterLevel },
      uHasWater: { value: w.hasWater ? 1 : 0 },
      uBuildOn: { value: 0 },
      uRing: { value: new THREE.Vector4(0, 0, 0, 0) },
      uRingColor: { value: new THREE.Color(0xffe2a0) },
      uRing2: { value: new THREE.Vector4(0, 0, 0, 0) },
      uRing2Color: { value: new THREE.Color(0xffffff) },
    };
    this.uniforms = u;
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.93, metalness: 0 });
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = `varying vec3 vPWorld; varying vec3 vPNormal;\n` + s.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         vPWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vPNormal = normal;`,
      );
      s.fragmentShader = TERRAIN_FRAG_HEAD + celPatch(s.fragmentShader)
        .replace('#include <color_fragment>', /* glsl */ `
          #include <color_fragment>
          vec2 fuv = (vPWorld.xz + uExt) / (2.0 * uExt);
          vec2 fieldSize = vec2(textureSize(uField, 0));
          vec4 field = texture2D(uField, (fuv * (fieldSize - 1.0) + 0.5) / fieldSize);
          float roadD = field.r;
          float n1 = texture2D(uBrush, vPWorld.xz * 0.033).r;
          float n2 = texture2D(uBrush, vPWorld.xz * 0.13 + 0.3).r;
          float n3 = texture2D(uBrush, vPWorld.xz * 0.47 + 0.6).r;
          float hgt = vPWorld.y;
          vec3 col = mix(uGroundA, uGroundB, smoothstep(0.36, 0.64, n1 * 0.7 + n2 * 0.3));
          col = mix(col, uGroundC, smoothstep(0.52, 0.68, n2 * 0.6 + n3 * 0.4) * 0.62);
          col *= 0.9 + n3 * 0.22;
          ${inkGround ? /* glsl */ `
          // Broad painted patches with crisp edges in place of fine noise.
          float inkPat = field.a * 0.55 + n1 * 0.36 + n2 * 0.09;
          col = mix(uGroundA * ${inkTint} * 0.94, uGroundB * ${inkTint}, smoothstep(0.39, 0.495, inkPat));
          col = mix(col, mix(uGroundB * 1.12, uGroundC, ${b.ink.high.toFixed(2)}) * ${inkTint}, smoothstep(0.514, 0.58, inkPat));
          ` : ''}
          col *= 0.93 + 0.12 * smoothstep(0.48, 0.53, n1 * 0.66 + n2 * 0.34);
          // Cliffs and steep slopes, with layered strata.
          float slope = 1.0 - clamp(vPNormal.y, 0.0, 1.0);
          float rock = smoothstep(0.2, 0.46, slope + (n2 - 0.5) * 0.14);
          float strata = 0.5 + 0.5 * sin(hgt * 2.3 + n1 * 5.0 + n3 * 1.4);
          vec3 rockCol = ${inkGround ? 'mix(uRockA, uRockB, smoothstep(0.45, 0.52, strata) * 0.8 + 0.1)' : 'mix(uRockA, uRockB, strata * 0.75 + n3 * 0.25)'};
          col = mix(col, rockCol, rock);
          // Beaches.
          if (uHasWater > 0.5) {
            float shore = 1.0 - smoothstep(${inkGround ? 'uWaterLevel + 0.06, uWaterLevel + 0.34' : 'uWaterLevel + 0.03, uWaterLevel + 0.72'}, hgt + (n2 - 0.5) * 0.42);
            col = mix(col, uShore, shore * (1.0 - rock * 0.6));
          }
          // Snowcaps or lighter peaks on the surrounding mountains.
          col = mix(col, uPeak, smoothstep(uPeakH, uPeakH + 2.4, hgt + (n2 - 0.5) * 2.8) * (1.0 - rock * 0.45));
          // The road: packed earth and worn cobbles with a soft trampled margin.
          float edge = uPathW * 0.5 + ${inkGround ? '(n2 - 0.5) * 0.7' : '(n3 - 0.5) * 0.65 + (n2 - 0.5) * 0.85'};
          float roadMask = 1.0 - smoothstep(${inkGround ? 'edge - 0.03, edge + 0.03' : 'edge - 0.22, edge + 0.12'}, roadD);
          float margin = 1.0 - smoothstep(edge, edge + 1.6, roadD);
          col = mix(col, col * vec3(0.76, 0.72, 0.64), margin * (1.0 - roadMask));
          vec3 roadCol = mix(uRoadB, uRoadA, n3 * 0.6 + n2 * 0.4);
          if (uCobble > 0.0) {
            vec3 cb = cobbles(vPWorld.xz * vec2(0.96, 1.14));
            // Larger worn flagstones, with a thin bevel that fades at map scale.
            float patchy = smoothstep(0.395, 0.61, n2 * 0.55 + field.a * 0.45) * (0.6 + uCobble * 0.65);
            float aa = clamp(fwidth(cb.x), 0.02, 0.16);
            float bevel = smoothstep(0.075 - aa, 0.075 + aa, cb.x);
            vec3 stone = mix(uRoadA, uRoadB, cb.y * 0.88) * (0.75 + cb.z * 0.49);
            stone += uRoadA * 0.18 * (1.0 - smoothstep(0.1, 0.24, cb.x));
            stone = mix(uRoadB * 0.56, stone, bevel);
            roadCol = mix(roadCol, stone, patchy);
          }
          ${inkGround ? /* glsl */ `
          // A worn, lighter center and a drawn edge, so the road reads at a glance.
          roadCol *= 0.92 + 0.26 * (1.0 - smoothstep(0.0, edge * 0.8, roadD));
          ` : ''}
          col = mix(col, roadCol, roadMask);
          ${inkGround ? /* glsl */ `
          float inkEdge = smoothstep(edge - 0.2, edge - 0.08, roadD) * (1.0 - smoothstep(edge + 0.02, edge + 0.14, roadD));
          col = mix(col, vec3(0.12, 0.06, 0.035), inkEdge * 0.8);
          ` : ''}
          // Cool shadows at the foot of scenery and along the outer slopes.
          float border = smoothstep(0.72, 1.22, max(abs(vPWorld.x) / uHalf.x, abs(vPWorld.z) / uHalf.y));
          col *= mix(vec3(1.0), vec3(0.48, 0.64, 0.85), border * (1.0 - roadMask * 0.85));
          col *= mix(vec3(1.0), vec3(0.24, 0.34, 0.5), field.b);
          diffuseColor.rgb = col;
        `)
        .replace('#include <emissivemap_fragment>', /* glsl */ `
          #include <emissivemap_fragment>
          {
            // Build overlay: subtle grid on valid ground, shade on invalid ground.
            if (uBuildOn > 0.001) {
              float bv = texture2D(uBuild, fuv).r;
              float can = smoothstep(0.45, 0.6, bv);
              vec2 g = abs(fract(vPWorld.xz / 2.0 + 0.5) - 0.5) / fwidth(vPWorld.xz / 2.0);
              float line = 1.0 - min(min(g.x, g.y), 1.0);
              totalEmissiveRadiance += vec3(1.0, 0.92, 0.66) * (can * 0.035 + can * line * 0.17) * uBuildOn;
              diffuseColor.rgb *= mix(1.0, mix(0.55, 1.0, can), uBuildOn);
            }
            // Range rings conform to the ground because they are drawn in the terrain shader.
            if (uRing.w > 0.001) {
              float d = length(vPWorld.xz - uRing.xy);
              float line = 1.0 - smoothstep(0.03, 0.13, abs(d - uRing.z));
              float fill = (1.0 - step(uRing.z, d)) * (0.1 + 0.08 * smoothstep(uRing.z * 0.55, uRing.z, d));
              totalEmissiveRadiance += uRingColor * (line * 1.25 + fill) * uRing.w;
            }
            if (uRing2.w > 0.001) {
              float d = length(vPWorld.xz - uRing2.xy);
              float line = 1.0 - smoothstep(0.03, 0.13, abs(d - uRing2.z));
              float fill = (1.0 - step(uRing2.z, d)) * 0.14;
              totalEmissiveRadiance += uRing2Color * (line * 1.25 + fill) * uRing2.w;
            }
            float rimF = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 4.0);
            totalEmissiveRadiance += uRim * rimF * diffuseColor.rgb * 0.5;
          }
        `);
    };
    this.track(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private buildWater(sunDir: THREE.Vector3) {
    const w = this.world;
    const b = this.biome;
    const mat = new THREE.ShaderMaterial({
      transparent: !b.lava,
      depthWrite: b.lava,
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      uniforms: {
        uBrush: shared.uBrush,
        uTime: shared.uTime,
        uField: { value: this.fieldTex },
        uExt: { value: new THREE.Vector2(w.extW, w.extH) },
        uShallow: { value: colorOf(b.waterShallow) },
        uDeep: { value: colorOf(b.waterDeep) },
        uSky: { value: colorOf(b.zenith).lerp(colorOf(b.horizon), 0.6) },
        uSun: { value: colorOf(b.sunColor) },
        uFog: { value: colorOf(b.fog) },
        uFoam: { value: colorOf(0xffffff).lerp(colorOf(b.horizon), 0.2) },
        uSunDir: { value: sunDir },
        uLava: { value: b.lava ? 1 : 0 },
        uFogDensity: { value: b.fogDensity },
        uLevel: { value: w.waterLevel },
      },
    });
    this.track(mat);
    const geo = this.track(new THREE.PlaneGeometry(w.extW * 2, w.extH * 2));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = w.waterLevel;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  private buildSky(sunDir: THREE.Vector3) {
    const b = this.biome;
    const mat = this.track(new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
      fragmentShader: SKY_FRAG,
      uniforms: {
        uZenith: { value: colorOf(b.zenith) },
        uHorizon: { value: colorOf(b.horizon) },
        uLow: { value: colorOf(b.low) },
        uSun: { value: colorOf(b.sunColor) },
        uCloud: { value: colorOf(b.cloudLit) },
        uSunDir: { value: sunDir },
        uBrush: shared.uBrush,
        uTime: shared.uTime,
        uAurora: { value: b.aurora ? 1 : 0 },
        uStars: { value: colorOf(b.zenith).r + colorOf(b.zenith).g < 0.08 ? 1 : 0 },
      },
    }));
    const sky = new THREE.Mesh(this.track(new THREE.SphereGeometry(100, 32, 18)), mat);
    sky.frustumCulled = false;
    sky.renderOrder = -10;
    this.scene.add(sky);

    // The sea of clouds the island floats in, as two parallax layers.
    const layer = (y: number, alpha: number, scale: number, speed: number) => {
      const m = this.track(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: CLOUD_FRAG,
        uniforms: {
          uBrush: shared.uBrush,
          uTime: shared.uTime,
          uLit: { value: colorOf(b.cloudLit) },
          uShade: { value: colorOf(b.cloudShade) },
          uFade: { value: colorOf(b.low) },
          uSunDir: { value: sunDir },
          uAlpha: { value: alpha },
          uScale: { value: scale },
          uSpeed: { value: speed },
        },
      }));
      const g = this.track(new THREE.CircleGeometry(900, 48));
      g.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(g, m);
      mesh.position.y = y;
      mesh.frustumCulled = false;
      mesh.renderOrder = -5;
      this.scene.add(mesh);
    };
    layer(-30, 1, 1, 1);
    layer(-15, 0.5, 1.7, 1.8);
  }

  private instanced(geo: THREE.BufferGeometry, mat: THREE.Material, items: THREE.Matrix4[], colors?: THREE.Color[], shadow = true) {
    const mesh = new THREE.InstancedMesh(geo, mat, items.length);
    items.forEach((m, i) => mesh.setMatrixAt(i, m));
    if (colors) colors.forEach((c, i) => mesh.setColorAt(i, c));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (shadow) inked(mesh);
    this.scene.add(mesh);
    this.disposables.push({ dispose: () => mesh.dispose() });
    return mesh;
  }

  private buildDecor() {
    const world = this.world;
    const groups = new Map<string, typeof world.blockers>();
    for (const b of world.blockers) {
      if (!groups.has(b.kind)) groups.set(b.kind, []);
      groups.get(b.kind)!.push(b);
    }
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0);
    const P = new THREE.Vector3();
    const S = new THREE.Vector3();
    for (const [kind, list] of groups) {
      const geo = decorGeo(kind);
      geo.leaf?.computeBoundingBox();
      const crownHeight = geo.leaf?.boundingBox?.max.y ?? 0;
      const mats: THREE.Matrix4[] = [];
      const cols: THREE.Color[] = [];
      for (const b of list) {
        const y = world.height(b.x, b.z);
        Q.setFromAxisAngle(Y, b.rot);
        P.set(b.x, y - 0.08, b.z);
        S.setScalar(b.scale);
        // Keep foreground crowns below the sightline to the lane. This changes
        // only the rendered scale, leaving the build footprint and world intact.
        if (crownHeight > 3) {
          const clearance = world.roadDistance(b.x, b.z) - PATH_WIDTH * 0.5;
          const heightLimit = 1.6 + clearance * 0.78;
          S.setScalar(Math.min(b.scale, heightLimit / crownHeight));
        }
        mats.push(M.compose(P, Q, S).clone());
        if (geo.sails) {
          const mill = new THREE.Group();
          mill.position.copy(P);
          mill.quaternion.copy(Q);
          mill.scale.copy(S);
          const sails = inked(new THREE.Mesh(geo.sails, Mats.std));
          sails.position.set(0, 4.6, 1.75);
          sails.castShadow = true;
          mill.add(sails);
          this.scene.add(mill);
          this.windmills.push(sails);
        }
        const t = 0.84 + b.tint * 0.32;
        cols.push(new THREE.Color(t, t * (0.95 + b.tint * 0.08), t * (0.9 + (1 - b.tint) * 0.14)));
      }
      this.instanced(geo.solid, Mats.std, mats, cols);
      if (geo.leaf) this.instanced(geo.leaf, Mats.stdFoliage, mats, cols);
      if (geo.glow) this.instanced(geo.glow, Mats.glow, mats, undefined, false);
    }
  }

  private buildGrass() {
    const world = this.world;
    const b = this.biome;
    const inkGround = INK;
    const budget = Math.floor((inkGround ? Math.min(this.q.grass, 1500) : this.q.grass) * b.grassDensity);
    const rng = makeRng(world.map.seed + 5);
    if (budget > 0) {
      const blades = new MB();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const r = 0.09;
        const h = 0.42 + (i % 3) * 0.13;
        const geo = new THREE.BufferGeometry();
        const w = 0.105;
        const c = Math.cos(a), s = Math.sin(a);
        const lean = 0.18;
        const v = [
          -w * s, 0, w * c, w * s, 0, -w * c, -w * 0.62 * s + c * lean * 0.4, h * 0.55, w * 0.62 * c + s * lean * 0.4,
          w * s, 0, -w * c, w * 0.62 * s + c * lean * 0.4, h * 0.55, -w * 0.62 * c + s * lean * 0.4, -w * 0.62 * s + c * lean * 0.4, h * 0.55, w * 0.62 * c + s * lean * 0.4,
          -w * 0.62 * s + c * lean * 0.4, h * 0.55, w * 0.62 * c + s * lean * 0.4, w * 0.62 * s + c * lean * 0.4, h * 0.55, -w * 0.62 * c + s * lean * 0.4, c * lean, h, s * lean,
        ];
        geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
        // Upward normals light the blades like the ground beneath them, so they blend softly.
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(Array(v.length / 3).fill([0, 1, 0]).flat(), 3));
        blades.add(geo, [inkGround ? 0xc4c4c4 : 0x8a8a8a, 0xffffff], { p: [Math.cos(a) * r, 0, Math.sin(a) * r] });
      }
      const geo = blades.build();
      this.track(geo);
      const mat = this.track(paint(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { wind: 0.28, brush: 0.5, grass: true }));
      const mesh = new THREE.InstancedMesh(geo, mat, budget);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const y = new THREE.Vector3(0, 1, 0);
      const p = new THREE.Vector3();
      const s = new THREE.Vector3();
      const c = new THREE.Color();
      const a = colorOf(b.grass[0]);
      const bb = colorOf(b.grass[1]);
      let placed = 0;
      for (let t = 0; t < budget * 3 && placed < budget; t++) {
        const inner = rng() < 0.82;
        const rangeX = inner ? world.halfW + 2 : world.extW;
        const rangeZ = inner ? world.halfH + 2 : world.extH;
        const x = (rng() * 2 - 1) * rangeX;
        const z = (rng() * 2 - 1) * rangeZ;
        const rd = world.roadDistance(x, z);
        if (rd < PATH_WIDTH * 0.5 + 0.2) continue;
        const h = world.height(x, z);
        if (world.hasWater && h < world.waterLevel + 0.15) continue;
        if (world.islandMask(x, z) < 0.09) continue;
        if (Math.abs(world.height(x + 0.8, z) - h) + Math.abs(world.height(x, z + 0.8) - h) > 0.8) continue;
        const n = fbm(x * 0.1, z * 0.1, world.map.seed + 31, 3);
        if (inkGround ? n < 0.53 : rng() > smoothstep(0.25, 0.5, n) + 0.12) continue;
        q.setFromAxisAngle(y, rng() * 6.28);
        const sc = (0.55 + rng() * 0.62) * (0.75 + n * 0.8) * (inkGround ? 1.05 : 1);
        s.set(sc, sc * (0.8 + rng() * 0.7), sc);
        p.set(x, h - 0.03, z);
        mesh.setMatrixAt(placed, m.compose(p, q, s));
        c.copy(a).lerp(bb, clamp(n * 1.3 - 0.1 + (rng() - 0.5) * 0.3));
        mesh.setColorAt(placed, c);
        placed++;
      }
      mesh.count = placed;
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.disposables.push({ dispose: () => mesh.dispose() });
    }

    // Flowers, in drifts.
    const flowerCount = Math.floor(Math.min(1400, this.q.grass * 0.05 + 240) * Math.min(1, b.grassDensity + 0.25));
    const fb = new MB();
    fb.cyl(0.012, 0.016, 0.34, 0x4f7a32, { p: [0, 0.17, 0] }, 4);
    const fbHead = new MB();
    // Five petals and a sunlit center in the existing two instance batches.
    fb.crystal(0.068, 0.09, 0xffc136, { p: [0, 0.41, 0] });
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4;
      fbHead.add(new THREE.OctahedronGeometry(1), 0xffffff, {
        p: [0.081 * Math.sin(a), 0.38, 0.081 * Math.cos(a)], r: [0, a, 0], s: [0.075, 0.042, 0.098],
      });
    }
    const stem = this.track(fb.build()); const head = this.track(fbHead.build());
    const stems: THREE.Matrix4[] = [];
    const cols: THREE.Color[] = [];
    const M = new THREE.Matrix4();
    const scale = new THREE.Vector3();
    for (let t = 0; t < flowerCount * 6 && stems.length < flowerCount; t++) {
      const x = (rng() * 2 - 1) * (world.halfW + 6);
      const z = (rng() * 2 - 1) * (world.halfH + 6);
      if (world.roadDistance(x, z) < PATH_WIDTH * 0.5 + 0.3) continue;
      const h = world.height(x, z);
      if (world.hasWater && h < world.waterLevel + 0.25) continue;
      if (fbm(x * 0.16, z * 0.16, world.map.seed + 61, 2) < 0.56) continue;
      const sc = 0.8 + rng() * 0.7;
      M.makeRotationY(x + z).scale(scale.setScalar(sc)).setPosition(x, h, z);
      stems.push(M.clone());
      cols.push(colorOf(b.flowers[Math.floor(rng() * b.flowers.length)]));
    }
    if (stems.length) {
      this.instanced(stem, Mats.std, stems, undefined, false);
      this.instanced(head, Mats.std, stems, cols, false);
    }

    if (world.map.biome === 'marsh' || world.map.biome === 'meadow' || world.map.biome === 'forest') {
      // Lily pads on quiet water.
      const pad = new MB();
      pad.cyl(0.42, 0.42, 0.03, [0x2f6d3c, 0x5ea552], {}, 10);
      const padGeo = this.track(pad.build());
      const flower = new MB();
      flower.cone(0.11, 0.17, [0xfff2f7, 0xff9fc0], { p: [0.1, 0.08, 0.05] }, 6);
      const flowerGeo = this.track(flower.build());
      const pads: THREE.Matrix4[] = [];
      const fl: THREE.Matrix4[] = [];
      for (let t = 0; t < 3000 && pads.length < 220; t++) {
        const x = (rng() * 2 - 1) * world.extW * 0.95;
        const z = (rng() * 2 - 1) * world.extH * 0.95;
        const h = world.height(x, z);
        if (h > world.waterLevel - 0.12 || h < world.waterLevel - 1.4) continue;
        if (world.islandMask(x, z) < 0.12) continue;
        const sc = 0.65 + rng() * 1.1;
        M.makeRotationY(rng() * 6.28).scale(new THREE.Vector3(sc, 1, sc)).setPosition(x, world.waterLevel + 0.03, z);
        pads.push(M.clone());
        if (rng() < 0.22) fl.push(M.clone());
      }
      if (pads.length) this.instanced(padGeo, Mats.std, pads, undefined, false);
      if (fl.length) this.instanced(flowerGeo, Mats.std, fl, undefined, false);
    }
  }

  private buildRoadside() {
    const world = this.world;
    const b = this.biome;
    const rng = makeRng(world.map.seed + 91);
    const stone = new MB();
    stone.ico(0.3, [colorOf(b.rockA).getHex(), colorOf(b.rockB).getHex()], { s: [1, 0.7, 1], wobble: 0.04 }, 0);
    const stoneGeo = this.track(stone.build());
    const list: THREE.Matrix4[] = [];
    const M = new THREE.Matrix4();
    const tmp = { x: 0, z: 0, dx: 0, dz: 0 };
    const v = new THREE.Vector3();
    for (const road of world.roads) {
      for (let d = 0; d < road.length; d += 0.9) {
        if (rng() < 0.62) continue;
        road.sample(d, tmp);
        const side = rng() < 0.5 ? -1 : 1;
        const off = PATH_WIDTH * 0.5 + 0.3 + rng() * 0.5;
        const x = tmp.x - tmp.dz * off * side;
        const z = tmp.z + tmp.dx * off * side;
        if (world.roadDistance(x, z) < PATH_WIDTH * 0.5 + 0.1) continue;
        const sc = 0.5 + rng() * 1;
        M.makeRotationY(rng() * 6.28).scale(v.set(sc, sc * (0.7 + rng() * 0.6), sc)).setPosition(x, world.height(x, z) + 0.02, z);
        list.push(M.clone());
      }
    }
    if (list.length) this.instanced(stoneGeo, Mats.std, list);
  }

  private buildIslets() {
    const world = this.world;
    const b = this.biome;
    const rng = makeRng(world.map.seed + 17);
    const kindsByBiome: Record<string, string[]> = {
      meadow: ['oak', 'birch'], forest: ['bigtree', 'pine'], marsh: ['willow', 'bigshroom'], frost: ['snowpine', 'icecrystal'], desert: ['pillar', 'palm'], volcano: ['charred', 'obsidian'],
    };
    const kinds = kindsByBiome[world.map.biome];
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng() * 0.4;
      const r = 1.08 + rng() * 0.5;
      const x = Math.cos(a) * world.extW * r * 1.15;
      const z = Math.sin(a) * world.extH * r * 1.2;
      const size = 3 + rng() * 6;
      const y = -8 + rng() * 11;
      const m = new MB();
      m.cone(size, size * 1.75, [colorOf(b.rockA).getHex(), colorOf(b.rockB).getHex()], { p: [0, -size * 0.86, 0], r: [Math.PI, 0, 0], wobble: size * 0.13, wobbleFreq: 0.4 }, 9, 4);
      m.cyl(size * 1.03, size * 0.98, size * 0.16, [colorOf(b.groundA).getHex(), colorOf(b.groundB).getHex()], { p: [0, size * 0.06, 0], wobble: size * 0.03, wobbleFreq: 0.7 }, 10);
      const geo = this.track(m.build());
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(geo, Mats.std);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      const count = 1 + Math.floor(rng() * 3);
      for (let k = 0; k < count; k++) {
        const d = decorGeo(kinds[Math.floor(rng() * kinds.length)]);
        const place = (geom: THREE.BufferGeometry, mat: THREE.Material) => {
          const t = new THREE.Mesh(geom, mat);
          const ang = k * 2.2 + 0.5;
          t.position.set(Math.cos(ang) * size * 0.45, size * 0.12, Math.sin(ang) * size * 0.45);
          t.scale.setScalar(0.7 + (k % 2) * 0.3);
          t.castShadow = true;
          group.add(t);
        };
        place(d.solid, Mats.std);
        if (d.leaf) place(d.leaf, Mats.stdFoliage);
        if (d.glow) place(d.glow, Mats.glow);
      }
      group.position.set(x, y, z);
      this.scene.add(group);
      this.islets.push({ obj: group, y, phase: rng() * 6.28 });
    }
  }

  private buildRays(sunDir: THREE.Vector3) {
    const b = this.biome;
    const rng = makeRng(this.world.map.seed + 40);
    const geo = this.track(new THREE.PlaneGeometry(1, 1));
    const up = sunDir.clone();
    for (let i = 0; i < b.rays; i++) {
      const mat = this.track(new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
        // Fades shafts that turn edge-on to the camera, where they would collapse into hard lines.
        vertexShader: `varying vec2 vUv; varying float vFace; void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.0); vFace = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: RAY_FRAG,
        uniforms: { uColor: { value: colorOf(b.rayColor) }, uTime: shared.uTime, uSeed: { value: rng() } },
      }));
      const mesh = new THREE.Mesh(geo, mat);
      const width = 6 + rng() * 13;
      const len = 95;
      const px = (rng() * 2 - 1) * this.world.halfW * 1.1;
      const pz = (rng() * 2 - 1) * this.world.halfH * 1.1;
      const right = new THREE.Vector3(1, 0, 0.2 + rng()).normalize();
      const normal = new THREE.Vector3().crossVectors(right, up).normalize();
      const r2 = new THREE.Vector3().crossVectors(up, normal).normalize();
      const basis = new THREE.Matrix4().makeBasis(r2, up, normal);
      mesh.quaternion.setFromRotationMatrix(basis);
      mesh.scale.set(width, len, 1);
      mesh.position.set(px, 2, pz).addScaledVector(up, len * 0.44);
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      this.scene.add(mesh);
    }
  }

  private buildAmbient(pixelRatio: number) {
    const world = this.world;
    const b = this.biome;
    const rng = makeRng(world.map.seed + 3);
    type Cfg = { n: number; vel: [number, number, number]; wobble: number; pulse: number; size: number; color: number; gain: number; alpha: number; h: number; additive: boolean };
    const cfgs: Record<Biome['ambient'], Cfg> = {
      pollen: { n: 800, vel: [0.35, 0.03, 0.14], wobble: 1.4, pulse: 0, size: 1.9, color: 0xffeeb8, gain: 1.5, alpha: 0.7, h: 10, additive: true },
      fireflies: { n: 650, vel: [0.1, 0.04, 0.06], wobble: 2.6, pulse: 1.4, size: 3.4, color: 0xcfff8c, gain: 3.4, alpha: 0.95, h: 7, additive: true },
      spores: { n: 800, vel: [0.12, 0.24, 0.05], wobble: 1.1, pulse: 0.6, size: 2, color: 0xd9e88c, gain: 1.5, alpha: 0.65, h: 9, additive: true },
      snow: { n: 2400, vel: [0.85, -2.2, 0.42], wobble: 1.2, pulse: 0, size: 2.1, color: 0xffffff, gain: 1.15, alpha: 0.9, h: 26, additive: false },
      dust: { n: 1100, vel: [1.9, 0.08, 0.55], wobble: 1.2, pulse: 0, size: 2.6, color: 0xffd7a4, gain: 1.0, alpha: 0.42, h: 7, additive: false },
      embers: { n: 1400, vel: [0.45, 1.65, 0.22], wobble: 1.5, pulse: 2.2, size: 2.2, color: 0xff7a2a, gain: 4, alpha: 0.95, h: 20, additive: true },
    };
    const c = cfgs[b.ambient];
    if (INK) c.n = Math.floor(c.n * (b.ambient === 'pollen' ? 0.15 : 0.4));
    const n = Math.floor(c.n * this.q.ambient);
    const box = new THREE.Vector3(world.extW * 0.92, c.h / 2, world.extH * 0.92);
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rng() * 2 - 1) * box.x;
      pos[i * 3 + 1] = (rng() * 2 - 1) * box.y;
      pos[i * 3 + 2] = (rng() * 2 - 1) * box.z;
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = rng();
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const ambientMat = this.track(new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: c.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
      vertexShader: AMBIENT_VERT,
      fragmentShader: AMBIENT_FRAG,
      uniforms: {
        uTime: shared.uTime,
        uScale: { value: window.innerHeight * pixelRatio * 0.5 },
        uSize: { value: c.size },
        uPulse: { value: c.pulse },
        uWobble: { value: c.wobble },
        uVel: { value: new THREE.Vector3(...c.vel) },
        uBox: { value: box },
        uColor: { value: colorOf(c.color).multiplyScalar(c.gain) },
        uAlpha: { value: c.alpha },
      },
    }));
    const pts = new THREE.Points(geo, ambientMat);
    pts.frustumCulled = false;
    pts.renderOrder = 8;
    this.scene.add(pts);

    // A small, local volume of rising embers for the title. Reuse the biome's
    // particle shader and seeds, with independent bounds and a fixed draw cap.
    const sparks = this.track(new THREE.BufferGeometry());
    sparks.setAttribute('position', geo.getAttribute('position'));
    sparks.setAttribute('aSeed', geo.getAttribute('aSeed'));
    sparks.setDrawRange(0, Math.min(84, n));
    const sparkMat = this.track(ambientMat.clone());
    sparkMat.blending = THREE.AdditiveBlending;
    const u = sparkMat.uniforms;
    u.uTime = shared.uTime;
    u.uBox.value.set(10, 6, 10);
    u.uVel.value.set(0.18, 0.57, 0.04);
    u.uWobble.value = 0.8;
    u.uPulse.value = 1.1;
    u.uSize.value = 1.35;
    u.uColor.value.set(0xffb84a).multiplyScalar(5);
    u.uAlpha.value = 1;
    this.titleSparks = new THREE.Points(sparks, sparkMat);
    this.titleSparks.frustumCulled = false;
    this.titleSparks.visible = false;
    this.lantern.add(this.titleSparks);
  }

  private buildLantern() {
    const world = this.world;
    const road = world.roads[0];
    const x = road.pts[road.pts.length - 2];
    const z = road.pts[road.pts.length - 1];
    const y = world.height(x, z);
    const g = lanternGeo();
    this.lanternPos.set(x, y, z);
    const base = inked(new THREE.Mesh(g.base, Mats.std));
    const metal = inked(new THREE.Mesh(g.metal, Mats.metal));
    this.lanternCore = new THREE.Mesh(g.core, Mats.glow);
    this.lanternCore.position.y = g.coreY;
    base.castShadow = metal.castShadow = true;
    base.receiveShadow = true;
    this.lantern.add(base, metal, this.lanternCore);
    this.lantern.position.copy(this.lanternPos);
    this.lanternLight = new THREE.PointLight(0xffb45c, 90, 28, 1.7);
    this.lanternLight.position.y = g.coreY + 0.4;
    this.lantern.add(this.lanternLight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,214,140,1)');
    grad.addColorStop(0.3, 'rgba(255,170,80,0.35)');
    grad.addColorStop(1, 'rgba(255,140,50,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = this.track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    const halo = new THREE.Sprite(this.track(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true, color: 0xffffff })));
    halo.scale.setScalar(10);
    halo.material.opacity = 0.64;
    halo.position.y = g.coreY;
    this.lanternHalo = halo;
    this.lantern.add(halo);
    this.scene.add(this.lantern);
  }

  private buildRifts() {
    const world = this.world;
    const g = riftGeo();
    const tmp = { x: 0, z: 0, dx: 0, dz: 0 };
    const portalMat = new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: PORTAL_FRAG,
      uniforms: { uBrush: shared.uBrush, uTime: shared.uTime },
      side: THREE.DoubleSide,
      fog: false,
    });
    this.animated.push(portalMat);
    this.track(portalMat);
    const portalGeo = this.track(new THREE.CircleGeometry(2.55, 36));
    const seen: string[] = [];
    for (const road of world.roads) {
      road.sample(0, tmp);
      const key = `${tmp.x.toFixed(1)},${tmp.z.toFixed(1)}`;
      if (seen.includes(key)) continue;
      seen.push(key);
      const group = new THREE.Group();
      const base = inked(new THREE.Mesh(g.base, Mats.std));
      base.castShadow = true;
      const ring = new THREE.Mesh(g.glow, Mats.glow);
      const portal = new THREE.Mesh(portalGeo, portalMat);
      // Tip the opening toward the overhead camera without tilting the stones.
      const opening = new THREE.Group();
      opening.position.y = g.portalY;
      opening.rotation.x = -0.64;
      ring.position.y = -g.portalY;
      opening.add(ring, portal);
      group.add(base, opening);
      group.position.set(tmp.x, world.height(tmp.x, tmp.z) - 0.05, tmp.z);
      group.rotation.y = Math.atan2(tmp.dx, tmp.dz);
      this.scene.add(group);
      const light = new THREE.PointLight(0xc060ff, 60, 18, 1.8);
      light.position.set(tmp.x, group.position.y + 3, tmp.z);
      this.scene.add(light);
      this.riftSpots.push(new THREE.Vector3(tmp.x, group.position.y + 2.6, tmp.z));
    }
  }

  setLanternLife(frac: number, time: number) {
    const flick = 0.9 + Math.sin(time * 6.2) * 0.05 + Math.sin(time * 13.7) * 0.05;
    const f = 0.28 + 0.72 * frac;
    this.lanternCore.scale.setScalar((0.5 + frac * 0.5) * (0.97 + flick * 0.05));
    this.lanternLight.intensity = (INK ? 110 : 74) * f * flick;
    this.lanternHalo.scale.setScalar(10 * f * (0.92 + flick * 0.1));
    (this.lanternHalo.material as THREE.SpriteMaterial).opacity = 0.78 * f;
  }

  update(time: number, title = false) {
    this.titleSparks.visible = title;
    if (title) this.setLanternLife(1, time);
    for (const sails of this.windmills) sails.rotation.z = 0.5 - time * 0.38;
    for (const i of this.islets) {
      i.obj.position.y = i.y + Math.sin(time * 0.3 + i.phase) * 0.9;
    }
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Light && (o as THREE.DirectionalLight).shadow?.map) (o as THREE.DirectionalLight).shadow.map!.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      // Freeing GPU buffers is safe for cached models too, since they upload again the next time they are drawn.
      (o as THREE.Mesh).geometry?.dispose();
    });
    for (const d of this.disposables) d.dispose();
    this.disposables.length = 0;
  }
}

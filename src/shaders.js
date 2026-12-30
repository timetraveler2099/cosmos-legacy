/*
 * COSMOS LEGACY v2.0 — Ultra-Realistic WebGL2 / GLSL ES 3.00 Shader Suite
 * Copyright (c) 2026 Adem AYGÜN (@timetraveler2099)
 * SPDX-License-Identifier: MIT
 *
 * Three physically inspired real-time GPU shaders:
 *  1. UNIVERSE_FRAG   — Deep cosmic web, volumetric H-II nebulae, 3D spiral galaxies & gravitational-lensing quasar
 *  2. ORBIT_FRAG      — Analytical ray-traced PBR planets, bump-mapped relief, cast cloud shadows,
 *                       Rayleigh/Mie scattering, GGX ocean sun glint, polar auroras & two-way ring shadows
 *  3. ATMOSPHERE_FRAG — Continuous 120 km -> 0.2 km 3D ray-marched atmospheric entry, volumetric clouds,
 *                       sky rings, re-entry plasma, ray-marched fractal mountains & reflective ocean waves
 */

export const VERT_SRC = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

const COMMON_GLSL = `
#define PI 3.14159265359

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  vec3 u = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i + vec3(0,0,0));
  float n100 = hash13(i + vec3(1,0,0));
  float n010 = hash13(i + vec3(0,1,0));
  float n110 = hash13(i + vec3(1,1,0));
  float n001 = hash13(i + vec3(0,0,1));
  float n101 = hash13(i + vec3(1,0,1));
  float n011 = hash13(i + vec3(0,1,1));
  float n111 = hash13(i + vec3(1,1,1));
  float nx00 = mix(n000, n100, u.x);
  float nx10 = mix(n010, n110, u.x);
  float nx01 = mix(n001, n101, u.x);
  float nx11 = mix(n011, n111, u.x);
  return mix(mix(nx00, nx10, u.y), mix(nx01, nx11, u.y), u.z);
}

const mat3 M3 = mat3(
  0.00,  0.80,  0.60,
 -0.80,  0.36, -0.48,
 -0.60, -0.48,  0.64
);

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 6; i++) {
    v += a * vnoise3(p);
    p = M3 * p * 2.03 + vec3(17.1, 31.7, 11.3);
    a *= 0.5;
  }
  return v;
}

float fbm3_fast(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise3(p);
    p = M3 * p * 2.04 + vec3(13.3, 7.1, 21.7);
    a *= 0.5;
  }
  return v;
}

float ridgedFbm(vec3 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(vnoise3(p) * 2.0 - 1.0);
    v += a * n * n;
    p = M3 * p * 2.07 + vec3(5.2, 19.4, 9.8);
    a *= 0.48;
  }
  return v;
}

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// ACES Filmic Tone Mapping for cinematic NASA HDR dynamic range
vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

// Multi-layer photographic starfield + subtle Milky Way dust band
vec3 starfieldBackground(vec3 rd, float seedOffset) {
  vec3 col = vec3(0.004, 0.007, 0.014);

  // Subtle galactic dust band across deep sky
  vec3 galDir = rd;
  galDir.yz = rot2(0.58) * galDir.yz;
  float band = exp(-abs(galDir.y) * 5.2);
  float dust = fbm3_fast(galDir * 3.8 + vec3(seedOffset));
  float darkLane = smoothstep(0.42, 0.68, fbm3_fast(galDir * 7.5 + vec3(4.2, -1.7, 3.1)));
  col += vec3(0.045, 0.075, 0.13) * band * dust * (1.0 - darkLane * 0.65);
  col += vec3(0.06, 0.035, 0.07) * band * pow(dust, 2.2) * 0.65;

  // 3 depth scales of sharp blackbody stars
  for (int layer = 0; layer < 3; layer++) {
    float scale = (layer == 0) ? 140.0 : ((layer == 1) ? 260.0 : 420.0);
    vec3 p = rd * scale + vec3(float(layer) * 37.0 + seedOffset);
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;
    vec3 rnd = hash33(id);
    if (rnd.x > (layer == 0 ? 0.986 : (layer == 1 ? 0.978 : 0.968))) {
      vec3 offset = (rnd - 0.5) * 0.68;
      float d = length(f - offset);
      float size = (layer == 0) ? 0.085 : 0.055;
      float star = exp(-d * d / (size * size * 0.16));
      // Blackbody spectral tint (O/B blue -> G white -> K/M amber-red)
      vec3 tint = mix(vec3(0.65, 0.82, 1.0), vec3(1.0, 0.86, 0.68), rnd.y);
      tint = mix(tint, vec3(1.0, 0.58, 0.42), smoothstep(0.75, 1.0, rnd.z));
      float bright = (layer == 0) ? (1.2 + rnd.z * 2.2) : (0.45 + rnd.z * 0.8);
      col += tint * star * bright;
    }
  }
  return col;
}
`;

// ============================================================================
// SHADER 1: OBSERVABLE UNIVERSE, VOLUMETRIC SPIRAL GALAXIES & BLACK HOLE QUASAR
// ============================================================================
export const UNIVERSE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec2 uRot;
uniform float uZoom;
uniform int uGalaxyIndex; // 0..4
uniform vec3 uCoreColor;
uniform vec3 uArmColor;
uniform vec3 uNebulaColor;
uniform float uArms;
uniform float uTwist;

${COMMON_GLSL}

// Volumetric spiral galaxy density at local 3D point p (galactic disk in xz plane)
vec3 sampleGalaxy(vec3 p, float arms, float twist, vec3 coreCol, vec3 armCol, vec3 nebCol) {
  float r = length(p.xz);
  if (r > 2.4 || abs(p.y) > 0.55) return vec3(0.0);

  float angle = atan(p.z, p.x);
  // Core bulge
  float bulge = exp(-length(p * vec3(1.0, 2.6, 1.0)) * 3.4);
  // Disk thickness flares gently outward
  float thick = 0.045 + 0.065 * exp(-r * 1.4);
  float vert = exp(-abs(p.y) / thick);

  // Logarithmic spiral density wave
  float spiralPhase = angle * arms - log(r + 0.06) * twist * 2.4 - uTime * 0.12;
  float armWave = pow(0.5 + 0.5 * cos(spiralPhase), 2.4);

  // Turbulent star-forming filaments & dust lanes
  vec3 sp = vec3(p.x * cos(r * 1.2) - p.z * sin(r * 1.2), p.y * 4.0, p.x * sin(r * 1.2) + p.z * cos(r * 1.2));
  float n1 = fbm3_fast(sp * 2.6 + vec3(uSeed * 0.001));
  float n2 = fbm3_fast(sp * 6.2 - vec3(2.3, 1.1, 4.7));
  float dust = smoothstep(0.45, 0.75, n2) * smoothstep(0.15, 0.7, r) * (1.0 - armWave * 0.45);

  float radialFade = smoothstep(2.2, 0.15, r);
  float diskDensity = vert * radialFade * (0.22 + 0.95 * armWave) * (0.35 + 1.15 * n1);

  // H-II starburst knots along arm ridges
  float knots = pow(max(0.0, n2 * armWave), 3.0) * vert * radialFade * 2.8;

  vec3 col = coreCol * bulge * 2.8;
  col += mix(coreCol, armCol, smoothstep(0.18, 0.95, r)) * diskDensity * 0.95;
  col += nebCol * knots * 1.4;
  col *= (1.0 - dust * 0.62);
  return max(col, vec3(0.0));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  // Interactive 3D orbital camera around the selected deep-space galaxy
  float camDist = mix(4.9, 2.4, clamp((uZoom - 0.65) / 1.2, 0.0, 1.0));
  vec3 ro = vec3(0.0, 0.0, camDist);
  vec3 rd = normalize(vec3(uv, -1.55));

  float pitch = clamp(0.76 + uRot.y * 0.7, -1.25, 1.35);
  float yaw = uRot.x * 1.1 + uTime * 0.04;

  ro.yz = rot2(pitch) * ro.yz;
  rd.yz = rot2(pitch) * rd.yz;
  ro.xz = rot2(yaw) * ro.xz;
  rd.xz = rot2(yaw) * rd.xz;

  vec3 col = starfieldBackground(rd, fract(uSeed * 0.00013) * 50.0);

  // Deep cosmic web filament clouds in the background
  float web1 = ridgedFbm(rd * 2.8 + vec3(0.0, uTime * 0.006, fract(uSeed * 0.0001)));
  float web2 = fbm3_fast(rd * 5.2 + vec3(4.1, -2.3, 1.7));
  col += mix(uArmColor, uNebulaColor, web2) * pow(web1, 3.6) * 0.22;

  // Volumetric ray-march through the 3D galaxy slab
  float tMin = max(0.3, camDist - 2.6);
  float tMax = camDist + 2.6;
  const int STEPS = 44;
  float dt = (tMax - tMin) / float(STEPS);
  float jitter = hash12(gl_FragCoord.xy + fract(uTime) * 61.0) * dt;
  float t = tMin + jitter;

  vec3 accum = vec3(0.0);
  // If Kronos Halo (index 4), apply real relativistic gravitational lensing near the supermassive quasar core!
  bool hasQuasar = (uGalaxyIndex == 4);
  vec3 pos = ro + rd * t;
  vec3 dir = rd;
  float shadowMask = 1.0;

  for (int i = 0; i < STEPS; i++) {
    if (hasQuasar) {
      float rCore = length(pos);
      if (rCore < 0.19) {
        shadowMask = 0.0;
        break;
      }
      // Einstein gravitational ray bending around the supermassive quasar core
      float bend = 0.022 / max(rCore * rCore * rCore, 0.005);
      dir = normalize(dir - pos * bend * dt);
      // Glowing Interstellar-style relativistic photon ring
      float ring = exp(-abs(rCore - 0.225) * 44.0);
      accum += vec3(1.0, 0.76, 0.38) * ring * 0.42;
    }

    vec3 gSample = sampleGalaxy(pos, uArms, uTwist, uCoreColor, uArmColor, uNebulaColor);
    accum += gSample * dt * 0.62;
    pos += dir * dt;
  }

  col = col * shadowMask + accum;

  // Subtle distant companion galaxies in deep background
  for (int g = 0; g < 3; g++) {
    float fg = float(g);
    vec3 gDir = normalize(vec3(sin(fg * 2.4 + 0.8), cos(fg * 1.7 - 0.3) * 0.45, cos(fg * 2.4 + 0.8)));
    float align = max(0.0, dot(rd, gDir));
    float distantCore = pow(align, 420.0) * 1.2 + pow(align, 60.0) * 0.09;
    vec3 dCol = (g == 0) ? vec3(0.7, 0.85, 1.0) : ((g == 1) ? vec3(1.0, 0.78, 0.55) : vec3(0.65, 1.0, 0.92));
    col += dCol * distantCore;
  }

  // ACES Filmic tone mapping + gamma
  col = acesFilm(col * 1.15);
  col = pow(col, vec3(1.0 / 2.2));
  // Subtle optical vignette
  float vig = 1.0 - dot(uv * 0.52, uv * 0.52);
  col *= clamp(vig, 0.55, 1.0);
  fragColor = vec4(col, 1.0);
}
`;

// ============================================================================
// SHADER 2: ANALYTICAL RAY-TRACED PBR PLANET + VOLUMETRIC RAYLEIGH/MIE + RINGS
// ============================================================================
export const ORBIT_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec2 uRot;
uniform float uZoom;
uniform float uSunAngle;

uniform int uWorldId;        // 0=Earth, 1=Aurelia-9b, 2=TRAPPIST-1e, 3=Nyx-Prime, 4=Caelum-IV, 5=Saturn
uniform vec3 uOceanDeep;
uniform vec3 uOceanShallow;
uniform vec3 uLandLow;
uniform vec3 uLandHigh;
uniform vec3 uIceColor;
uniform vec3 uCloudColor;
uniform vec3 uAtmoColor;
uniform vec3 uStarColor;
uniform vec3 uAuroraColor;
uniform float uHasRings;
uniform float uHasCityLights;
uniform float uHasAurora;
uniform float uHasMagma;
uniform float uIsGasGiant;
uniform float uSeaLevel;

${COMMON_GLSL}

// Evaluate terrain height for a given 3D point on the unit sphere
float planetElevation(vec3 p, float wSeed) {
  vec3 q = p * 2.2 + vec3(wSeed, wSeed * 0.7, -wSeed * 0.4);
  // Domain warping for natural tectonic plate continents & archipelagos
  vec3 warp = vec3(
    fbm3_fast(q + vec3(1.2, 3.4, 5.6)),
    fbm3_fast(q + vec3(7.1, 2.3, 1.9)),
    fbm3_fast(q + vec3(3.8, 8.2, 4.1))
  );
  float base = fbm3(q + (warp - 0.5) * 0.72);
  float ridge = ridgedFbm(q * 2.4 + warp * 0.45);
  return mix(base, ridge, 0.28);
}

float cloudDensity(vec3 p, float wSeed) {
  vec3 q = p * 2.8;
  // Differential atmospheric jet-stream swirl
  float swirl = sin(p.y * 5.0) * 0.35;
  q.xz = rot2(swirl + uTime * 0.015) * q.xz;
  vec3 warp = vec3(fbm3_fast(q * 1.4 + vec3(wSeed)), fbm3_fast(q * 1.4 + 4.3), 0.0);
  float c = fbm3(q + (warp - 0.5) * 0.95);
  return smoothstep(0.49, 0.76, c);
}

// Ring pattern density & color at radius r (1.30 -> 2.32)
vec4 sampleRings(float r) {
  if (r < 1.32 || r > 2.30) return vec4(0.0);
  float band1 = 0.5 + 0.5 * sin(r * 62.0) * cos(r * 19.0);
  float band2 = 0.5 + 0.5 * sin(r * 145.0 + 1.3);
  // Cassini Division gap around r = 1.84..1.93
  float cassini = 1.0 - smoothstep(1.82, 1.845, r) * (1.0 - smoothstep(1.915, 1.94, r));
  float encke = 1.0 - 0.85 * exp(-pow((r - 2.16) * 45.0, 2.0));
  float edge = smoothstep(1.32, 1.38, r) * (1.0 - smoothstep(2.22, 2.30, r));
  float alpha = edge * cassini * encke * (0.28 + 0.52 * band1 * 0.7 + 0.2 * band2);

  vec3 col = (uWorldId == 5)
    ? mix(vec3(0.76, 0.66, 0.50), vec3(0.96, 0.90, 0.76), band1 * 0.65 + band2 * 0.35)
    : mix(vec3(0.32, 0.82, 0.84), vec3(0.78, 0.68, 0.98), band1 * 0.6 + band2 * 0.4);
  return vec4(col, clamp(alpha, 0.0, 0.88));
}

// Ray-sphere intersection returning (tNear, tFar)
vec2 intersectSphere(vec3 ro, vec3 rd, float rad) {
  float b = dot(ro, rd);
  float c = dot(ro, ro) - rad * rad;
  float h = b * b - c;
  if (h < 0.0) return vec2(-1.0);
  h = sqrt(h);
  return vec2(-b - h, -b + h);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  float camDist = mix(5.2, 2.85, clamp((uZoom - 0.65) / 1.2, 0.0, 1.0));
  if (uHasRings > 0.5) camDist += 0.95;
  vec3 ro = vec3(0.0, 0.0, camDist);
  vec3 rd = normalize(vec3(uv, -1.85));

  // Sun direction (interactive sun sweep + cinematic three-quarter NASA lighting)
  vec3 sunDir = normalize(vec3(cos(uSunAngle) * 0.88, 0.26, sin(uSunAngle) * 0.88));

  float wSeed = float(uWorldId) * 7.31 + fract(uSeed * 0.00017) * 19.0;
  vec3 col = starfieldBackground(rd, wSeed);

  // Photorealistic host star disc + anamorphic diffraction spikes in background
  float sunDot = max(0.0, dot(rd, sunDir));
  col += uStarColor * (pow(sunDot, 1400.0) * 8.0 + pow(sunDot, 120.0) * 0.65 + pow(sunDot, 14.0) * 0.11);
  // Subtle anamorphic lens flare streak
  vec3 starProj = rd - sunDir * dot(rd, sunDir);
  float streak = exp(-abs(starProj.y) * 95.0) * exp(-abs(starProj.x) * 6.5) * smoothstep(0.6, 1.0, sunDot);
  col += uStarColor * streak * 0.55;

  // Planet rotation matrix (body coordinates)
  float spin = uRot.x + uTime * 0.055;
  float tilt = clamp(uRot.y, -1.05, 1.05);

  // Ring plane normal (tilted 24 degrees)
  vec3 ringN = normalize(vec3(0.18, 0.92, 0.34));
  float ringHitT = -1.0;
  vec3 ringHitP = vec3(0.0);
  if (uHasRings > 0.5) {
    float denom = dot(rd, ringN);
    if (abs(denom) > 0.001) {
      float tR = -dot(ro, ringN) / denom;
      if (tR > 0.0) {
        ringHitT = tR;
        ringHitP = ro + rd * tR;
      }
    }
  }

  vec2 hitPlanet = intersectSphere(ro, rd, 1.0);
  vec2 hitAtmo = intersectSphere(ro, rd, 1.11);

  // Back half of planetary rings (behind planet)
  if (ringHitT > 0.0 && (hitPlanet.x < 0.0 || ringHitT > hitPlanet.x)) {
    float rDist = length(ringHitP);
    vec4 rg = sampleRings(rDist);
    if (rg.a > 0.001) {
      // Planet shadow cast onto rings!
      vec2 sh = intersectSphere(ringHitP, sunDir, 1.0);
      float shadow = (sh.x > 0.0) ? 0.06 : 1.0;
      vec3 rCol = rg.rgb * uStarColor * (0.14 + 0.95 * shadow);
      col = mix(col, rCol, rg.a);
    }
  }

  // Analytical Ray-Traced Planet Surface
  if (hitPlanet.x > 0.0) {
    vec3 pWorld = ro + rd * hitPlanet.x;
    vec3 N = normalize(pWorld);
    vec3 V = -rd;

    // Transform into rotating body space
    vec3 pBody = N;
    pBody.yz = rot2(tilt) * pBody.yz;
    pBody.xz = rot2(spin) * pBody.xz;

    float ndotlRaw = dot(N, sunDir);
    float ndotl = max(0.0, ndotlRaw);
    float ndotv = max(0.0, dot(N, V));

    // Ring shadow cast onto the planet surface!
    float ringShadow = 1.0;
    if (uHasRings > 0.5) {
      float dR = dot(sunDir, ringN);
      if (abs(dR) > 0.001) {
        float tRS = -dot(pWorld, ringN) / dR;
        if (tRS > 0.0) {
          vec4 rs = sampleRings(length(pWorld + sunDir * tRS));
          ringShadow = 1.0 - rs.a * 0.78;
        }
      }
    }

    vec3 surfCol = vec3(0.0);
    vec3 emissive = vec3(0.0);
    float roughness = 0.85;
    float isWater = 0.0;
    vec3 bumpedN = N;

    if (uIsGasGiant > 0.5) {
      // Banded gas giant with turbulent Kelvin-Helmholtz swirls & polar hexagon
      vec3 q = pBody;
      float turb = fbm3(vec3(q.x * 3.0, q.y * 10.0, q.z * 3.0) + vec3(wSeed));
      float latBand = sin(q.y * 24.0 + turb * 3.8);
      float fineBand = sin(q.y * 58.0 - turb * 5.2);
      surfCol = mix(uOceanDeep, uLandHigh, 0.5 + 0.5 * latBand);
      surfCol = mix(surfCol, uIceColor, smoothstep(0.35, 0.9, fineBand) * 0.35);
      // Giant storm oval
      float stormD = length((q - normalize(vec3(0.65, -0.28, 0.70))) * vec3(1.0, 2.2, 1.0));
      float storm = exp(-stormD * stormD * 42.0);
      surfCol = mix(surfCol, vec3(0.95, 0.72, 0.48), storm * 0.65);
      roughness = 0.72;
    } else {
      float elev = planetElevation(pBody, wSeed);
      float detail = fbm3_fast(pBody * 14.0 + vec3(wSeed));
      float polar = abs(pBody.y) + (detail - 0.5) * 0.14;

      if (uHasMagma > 0.5) {
        // Obsidian basalt crust + incandescent tectonic magma fissures
        surfCol = mix(uOceanDeep, uLandHigh, smoothstep(0.28, 0.72, elev));
        float crustCrack = abs(ridgedFbm(pBody * 4.5 + vec3(wSeed)) - 0.62);
        float magmaMask = smoothstep(0.085, 0.012, crustCrack) * smoothstep(0.35, 0.68, elev + 0.15);
        vec3 magmaGlow = mix(vec3(1.0, 0.18, 0.03), vec3(1.0, 0.85, 0.32), smoothstep(0.05, 0.0, crustCrack));
        emissive += magmaGlow * magmaMask * 2.8;
        // Bump normal on rocky ridges
        float eps = 0.008;
        float ex = planetElevation(normalize(pBody + vec3(eps, 0, 0)), wSeed) - elev;
        float ey = planetElevation(normalize(pBody + vec3(0, eps, 0)), wSeed) - elev;
        bumpedN = normalize(N - vec3(ex, ey, 0.0) * 6.0);
      } else {
        if (polar > 0.83) {
          surfCol = uIceColor * (0.92 + 0.12 * detail);
          roughness = 0.45;
        } else if (elev < uSeaLevel) {
          isWater = 1.0;
          float depth = clamp(elev / uSeaLevel, 0.0, 1.0);
          surfCol = mix(uOceanDeep, uOceanShallow, pow(depth, 3.0));
          // Subtle bioluminescent equatorial reefs on Aurelia-9b
          if (uWorldId == 1 && depth > 0.84 && ndotlRaw < 0.15) {
            float bio = smoothstep(0.84, 0.99, depth) * smoothstep(0.15, -0.1, ndotlRaw) * detail;
            emissive += vec3(0.0, 0.95, 0.85) * bio * 0.55;
          }
          roughness = 0.16;
          // Animated micro ocean waves
          float wave = vnoise3(pBody * 42.0 + vec3(uTime * 0.3, 0.0, -uTime * 0.2)) - 0.5;
          bumpedN = normalize(N + vec3(wave, wave * 0.6, 0.0) * 0.045);
        } else {
          float h = (elev - uSeaLevel) / (1.0 - uSeaLevel);
          // Biome blending: coastal lowlands -> lush highlands -> arid plateaus -> snow peaks
          vec3 biome = mix(uLandLow, uLandHigh, smoothstep(0.08, 0.48, h + (detail - 0.5) * 0.22));
          biome = mix(biome, uIceColor, smoothstep(0.42, 0.68, h));
          surfCol = biome;
          roughness = 0.88;

          // Finite-difference bump normal mapping for dramatic mountain relief along sunset terminator!
          float eps = 0.006;
          float ex = planetElevation(normalize(pBody + vec3(eps, 0, 0)), wSeed) - elev;
          float ey = planetElevation(normalize(pBody + vec3(0, eps, 0)), wSeed) - elev;
          vec3 tangent = normalize(cross(vec3(0.0, 1.0, 0.01), N));
          vec3 bitan = cross(N, tangent);
          bumpedN = normalize(N - (tangent * ex + bitan * ey) * 14.0);

          // Night-side city lights on Earth
          if (uHasCityLights > 0.5 && ndotlRaw < 0.06 && h < 0.26) {
            float night = smoothstep(0.06, -0.14, ndotlRaw);
            float urban = pow(fbm3_fast(pBody * 26.0 + vec3(2.4)), 4.2) * 18.0;
            float cluster = smoothstep(0.42, 0.85, detail);
            emissive += vec3(1.0, 0.74, 0.36) * min(1.8, urban * cluster) * night;
          }
        }
      }
    }

    // Volumetric cloud layer + REAL CAST CLOUD SHADOWS onto surface below!
    float clouds = (uIsGasGiant > 0.5) ? 0.0 : cloudDensity(pBody, wSeed);
    float cloudShadow = 1.0;
    if (uIsGasGiant < 0.5) {
      vec3 sunBody = sunDir;
      sunBody.yz = rot2(tilt) * sunBody.yz;
      sunBody.xz = rot2(spin) * sunBody.xz;
      float cSh = cloudDensity(normalize(pBody + sunBody * 0.022), wSeed);
      cloudShadow = 1.0 - cSh * 0.62;
    }

    // Direct PBR diffuse + sunset terminator reddening
    float diffBump = max(0.0, dot(bumpedN, sunDir));
    float sunsetBand = exp(-pow((ndotlRaw - 0.03) * 6.5, 2.0));
    vec3 sunTint = mix(uStarColor, vec3(1.0, 0.42, 0.16), sunsetBand * 0.62);

    vec3 litSurf = surfCol * (0.025 + diffBump * ringShadow * cloudShadow * 1.35 * sunTint);

    // GGX-inspired ocean specular sun glint
    if (isWater > 0.5 && ndotl > 0.0) {
      vec3 H = normalize(sunDir + V);
      float ndoth = max(0.0, dot(bumpedN, H));
      float spec = pow(ndoth, 96.0) * 1.65 + pow(ndoth, 18.0) * 0.22;
      float fresnel = pow(1.0 - ndotv, 4.0);
      litSurf += uStarColor * spec * ringShadow * cloudShadow * (1.0 - clouds * 0.9) * (0.45 + 0.55 * fresnel);
    }

    // Blend sunlit clouds over shadowed surface
    vec3 litCloud = uCloudColor * (0.03 + max(0.0, ndotlRaw * 0.9 + 0.1) * ringShadow * 1.25 * sunTint);
    vec3 planetCol = mix(litSurf, litCloud, clouds * 0.92);
    planetCol += emissive * (1.0 - clouds * 0.65);

    // Surface Rayleigh atmospheric scattering (Fresnel limb glow + terminator twilight)
    float fresnelAtmo = pow(1.0 - ndotv, 3.2);
    float dayMask = smoothstep(-0.22, 0.32, ndotlRaw);
    planetCol += uAtmoColor * fresnelAtmo * (0.12 + 1.15 * dayMask) * ringShadow;
    planetCol += vec3(1.0, 0.44, 0.20) * sunsetBand * fresnelAtmo * 0.38;

    // 3D Polar Aurora Borealis Curtains
    if (uHasAurora > 0.5) {
      float lat = abs(pBody.y);
      float aurBand = exp(-pow((lat - 0.78) * 14.0, 2.0));
      float curtain = fbm3_fast(vec3(pBody.x * 7.0 + uTime * 0.25, pBody.y * 3.0, pBody.z * 7.0 - uTime * 0.2));
      float nightBoost = smoothstep(0.35, -0.2, ndotlRaw);
      planetCol += uAuroraColor * aurBand * smoothstep(0.42, 0.78, curtain) * (0.35 + 1.2 * nightBoost);
    }

    col = planetCol;
  }

  // Outer Volumetric Rayleigh/Mie Atmospheric Halo (smooth halo extending past 1.0 -> 1.11)
  if (hitAtmo.x > 0.0) {
    float tStart = max(0.0, hitAtmo.x);
    float tEnd = (hitPlanet.x > 0.0) ? hitPlanet.x : hitAtmo.y;
    float opticalDepth = (tEnd - tStart);
    vec3 midP = ro + rd * ((tStart + tEnd) * 0.5);
    float altitude = clamp((length(midP) - 1.0) / 0.11, 0.0, 1.0);
    float density = exp(-altitude * 5.2);
    float sunAlign = smoothstep(-0.35, 0.45, dot(normalize(midP), sunDir));
    float mie = pow(max(0.0, dot(rd, sunDir)), 8.0) * 0.65;
    vec3 halo = uAtmoColor * density * opticalDepth * (0.28 + 1.85 * sunAlign + mie);
    col += halo * (hitPlanet.x > 0.0 ? 0.35 : 1.15);
  }

  // Front half of planetary rings (in front of planet)
  if (ringHitT > 0.0 && (hitPlanet.x < 0.0 || ringHitT < hitPlanet.x)) {
    float rDist = length(ringHitP);
    vec4 rg = sampleRings(rDist);
    if (rg.a > 0.001) {
      vec2 sh = intersectSphere(ringHitP, sunDir, 1.0);
      float shadow = (sh.x > 0.0) ? 0.06 : 1.0;
      vec3 rCol = rg.rgb * uStarColor * (0.14 + 0.98 * shadow);
      col = mix(col, rCol, rg.a);
    }
  }

  col = acesFilm(col * 1.05);
  col = pow(col, vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

// ============================================================================
// SHADER 3: ULTRA-REALISTIC 3D RAY-MARCHED ATMOSPHERIC ENTRY & DESCENT
//           (120 km Exosphere -> Volumetric Clouds -> 3D Mountains & Ocean)
// ============================================================================
export const ATMOSPHERE_FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec2 uRot;
uniform float uAltitudeKm; // 120.0 -> 0.2 km

uniform int uWorldId;
uniform vec3 uOceanDeep;
uniform vec3 uOceanShallow;
uniform vec3 uLandLow;
uniform vec3 uLandHigh;
uniform vec3 uCloudColor;
uniform vec3 uAtmoColor;
uniform vec3 uAtmoZenith;
uniform vec3 uAtmoHorizon;
uniform vec3 uStarColor;
uniform vec3 uAuroraColor;
uniform float uHasRings;
uniform float uHasAurora;
uniform float uHasMagma;

${COMMON_GLSL}

// 3D fractal terrain height for low-altitude planetary flight
float terrainHeight(vec2 xz, float wSeed) {
  vec2 p = xz * 0.16 + vec2(wSeed, -wSeed * 0.6);
  float h = 0.0;
  float amp = 0.85;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    float n = vnoise3(vec3(p.x, 0.35 * float(i), p.y));
    float ridge = 1.0 - abs(n * 2.0 - 1.0);
    h += amp * mix(n, ridge * ridge, 0.55);
    p = m * p * 2.08 + vec2(3.7, 9.1);
    amp *= 0.48;
  }
  return h * 1.9 - 0.68;
}

// Volumetric 3D cloud density at world position p
float volumetricCloud(vec3 p, float wSeed) {
  vec3 q = p * vec3(0.14, 0.45, 0.14) + vec3(uTime * 0.08, wSeed, -uTime * 0.05);
  float n = fbm3_fast(q);
  float detail = vnoise3(q * 3.1 + vec3(1.7));
  return smoothstep(0.46, 0.78, n - detail * 0.12);
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  float alt = clamp(uAltitudeKm, 0.2, 120.0);
  // 0.0 = Space (120 km), 1.0 = Surface (0 km)
  float depth = 1.0 - alt / 120.0;
  float wSeed = float(uWorldId) * 5.73 + fract(uSeed * 0.00017) * 17.0;

  // Camera view ray (angled cleanly to showcase both 3D terrain/ocean AND sky rings/clouds!)
  float pitch = mix(-0.18, 0.05, depth) + clamp(uRot.y * 0.35, -0.4, 0.4);
  float yaw = uRot.x * 0.6;
  vec3 rd = normalize(vec3(uv.x, uv.y, -1.25));
  rd.yz = rot2(pitch) * rd.yz;
  rd.xz = rot2(yaw) * rd.xz;

  vec3 sunDir = normalize(vec3(0.42, mix(0.28, 0.22, depth), -0.86));
  float sunDot = max(0.0, dot(rd, sunDir));

  // 1. Physically Based Rayleigh + Mie Sky Dome
  vec3 spaceCol = starfieldBackground(rd, wSeed);
  float up = clamp(rd.y, 0.0, 1.0);
  float atmoThick = pow(depth, 0.78);

  vec3 skyCol = mix(uAtmoHorizon * 0.78, uAtmoZenith * 0.65, pow(up, 0.42));
  // Mie forward scattering golden-white aureole around host star
  float mie = pow(sunDot, 14.0) * 0.55 + pow(sunDot, 220.0) * 2.8;
  skyCol += uStarColor * mie * (0.35 + 0.65 * atmoThick);
  // Atmospheric blending from star-filled vacuum -> deep azure/alien sky
  vec3 col = mix(spaceCol, skyCol, clamp(atmoThick * 1.08, 0.0, 1.0));
  // Stars remain visible at high altitude
  float starFade = smoothstep(0.88, 0.15, depth) * smoothstep(0.06, 0.36, rd.y);
  col += spaceCol * starFade * 0.9;

  // Solar disc
  col += uStarColor * smoothstep(0.9990, 0.9997, sunDot) * 9.0;

  // 2. Giant Planetary Rings Sweeping Across the Sky Dome (Caelum-IV & Saturn!)
  if (uHasRings > 0.5 && rd.y > -0.02) {
    vec3 rN = normalize(vec3(0.26, 0.82, 0.50));
    float dR = dot(rd, rN);
    if (dR > 0.04) {
      float tRing = 1.9 / dR;
      vec3 rPos = rd * tRing;
      float rRad = length(rPos.xz - vec2(-0.55, -1.65));
      float arch = smoothstep(1.55, 1.78, rRad) * (1.0 - smoothstep(2.90, 3.15, rRad));
      float ringlets = 0.40 + 0.60 * sin(rRad * 54.0) * cos(rRad * 16.0);
      float gap = 1.0 - 0.88 * exp(-pow((rRad - 2.35) * 20.0, 2.0));
      vec3 ringCol = mix(uAtmoColor, uStarColor, 0.55) * 1.35;
      float ringVis = arch * ringlets * gap * smoothstep(-0.01, 0.12, rd.y) * (0.48 + 0.38 * (1.0 - depth * 0.4));
      col += ringCol * ringVis;
    }
  }

  // 3. High-Altitude Aurora Ribbons (visible 30–120 km)
  if (uHasAurora > 0.5 && alt > 28.0 && rd.y > 0.02) {
    float aurVis = smoothstep(28.0, 75.0, alt) * smoothstep(0.02, 0.22, rd.y);
    vec2 ap = rd.xz / (rd.y + 0.25);
    float ribbon = fbm3_fast(vec3(ap * 1.4 + vec2(uTime * 0.08, 0.0), 1.2));
    float band = exp(-abs(ap.y + 1.4 + (ribbon - 0.5) * 1.2) * 2.8);
    col += uAuroraColor * band * smoothstep(0.35, 0.78, ribbon) * aurVis * 1.15;
  }

  // 4. High-Altitude Curved Planetary Limb Below (alt > 28 km)
  if (alt > 24.0) {
    float orbVis = smoothstep(24.0, 62.0, alt);
    // Virtual curved sphere beneath camera
    float R = 18.0;
    vec3 sCenter = vec3(0.0, -(R + 0.45 + (alt - 24.0) * 0.035), -4.5);
    vec3 oc = -sCenter;
    float b = dot(oc, rd);
    float c = dot(oc, oc) - R * R;
    float h = b * b - c;
    if (h > 0.0) {
      float tS = -b - sqrt(h);
      if (tS > 0.0) {
        vec3 sp = rd * tS;
        vec3 sn = normalize(sp - sCenter);
        float elev = fbm3_fast(sn * 14.0 + vec3(wSeed, uTime * 0.015, 0.0));
        vec3 pSurf = mix(uOceanDeep, uLandLow, smoothstep(0.46, 0.58, elev));
        float cld = smoothstep(0.52, 0.78, fbm3_fast(sn * 18.0 + vec3(uTime * 0.03)));
        pSurf = mix(pSurf, uCloudColor, cld * 0.85);
        float limb = pow(1.0 - max(0.0, dot(sn, -rd)), 3.2);
        vec3 litOrb = pSurf * (0.15 + 1.1 * max(0.0, dot(sn, sunDir))) + uAtmoColor * limb * 1.65;
        col = mix(col, litOrb, orbVis);
      }
    } else {
      // Atmospheric limb haze just above the curved horizon
      float closest = length(oc - rd * max(0.0, -b)) - R;
      float limbHalo = exp(-max(0.0, closest) * 1.9) * orbVis;
      col += uAtmoColor * limbHalo * 1.1;
    }
  }

  // 5. 3D Ray-Marched Fractal Mountain Terrain + Reflective Ocean Surface (alt < 42 km)
  if (alt < 46.0 && rd.y < 0.06) {
    float groundVis = smoothstep(46.0, 22.0, alt);
    float camY = 0.65 + (alt / 46.0) * 5.2;
    vec3 camPos = vec3(uTime * 0.45, camY, -uTime * 0.9);

    float tTerrain = -1.0;
    float t = 0.6;
    for (int i = 0; i < 42; i++) {
      vec3 p = camPos + rd * t;
      float h = terrainHeight(p.xz, wSeed);
      float d = p.y - h;
      if (d < 0.025 * t) {
        tTerrain = t;
        break;
      }
      t += max(0.18, d * 0.52);
      if (t > 44.0) break;
    }

    // Water / Magma plane at y = 0.0
    float tWater = (rd.y < -0.002) ? (-camPos.y / rd.y) : -1.0;
    vec3 surfCol = col;
    float hitDist = 44.0;

    if (tTerrain > 0.0 && (tWater < 0.0 || tTerrain < tWater)) {
      hitDist = tTerrain;
      vec3 hp = camPos + rd * tTerrain;
      float eps = 0.08;
      float hC = terrainHeight(hp.xz, wSeed);
      float hX = terrainHeight(hp.xz + vec2(eps, 0.0), wSeed);
      float hZ = terrainHeight(hp.xz + vec2(0.0, eps), wSeed);
      vec3 n = normalize(vec3(hC - hX, eps, hC - hZ));

      float diff = max(0.0, dot(n, sunDir));
      vec3 rock = mix(uLandLow, uLandHigh, smoothstep(0.05, 0.85, hp.y));
      if (uHasMagma > 0.5) {
        float lava = smoothstep(0.16, 0.0, hp.y);
        rock = mix(rock, vec3(1.0, 0.35, 0.06) * 2.2, lava);
      } else {
        rock = mix(rock, vec3(0.92, 0.96, 1.0), smoothstep(0.92, 1.35, hp.y));
      }
      surfCol = rock * (0.14 + 1.15 * diff * uStarColor) + uAtmoHorizon * 0.08 * max(0.0, n.y);
    } else if (tWater > 0.0 && tWater < 48.0) {
      hitDist = tWater;
      vec3 wp = camPos + rd * tWater;
      // Animated ocean wave normal
      float w1 = vnoise3(vec3(wp.xz * 2.4 + vec2(uTime * 0.6, uTime * 0.3), 0.5)) - 0.5;
      float w2 = vnoise3(vec3(wp.xz * 6.2 - vec2(uTime * 0.4, -uTime * 0.7), 1.4)) - 0.5;
      vec3 wn = normalize(vec3((w1 + w2 * 0.5) * 0.14, 1.0, (w1 - w2 * 0.5) * 0.14));
      float fresnel = pow(1.0 - max(0.0, dot(wn, -rd)), 4.0);
      vec3 refl = mix(uAtmoHorizon, uAtmoZenith, 0.35);
      vec3 H = normalize(sunDir - rd);
      float spec = pow(max(0.0, dot(wn, H)), 140.0) * 3.8 + pow(max(0.0, dot(wn, H)), 24.0) * 0.35;
      vec3 waterBase = (uHasMagma > 0.5)
        ? mix(vec3(0.22, 0.05, 0.04), vec3(1.0, 0.38, 0.08), 0.5 + 0.5 * w1 * 2.0)
        : mix(uOceanDeep, uOceanShallow, 0.35 + 0.35 * fresnel);
      surfCol = mix(waterBase, refl, 0.18 + 0.65 * fresnel) + uStarColor * spec;
    }

    // Exponential aerial perspective fog blending horizon cleanly into the Rayleigh sky
    float fog = 1.0 - exp(-hitDist * 0.036);
    surfCol = mix(surfCol, uAtmoHorizon * 0.78, clamp(fog, 0.0, 1.0));
    col = mix(col, surfCol, groundVis);
  }

  // 6. Volumetric 3D Ray-Marched Cloud Deck (fly above, through, and beneath at 6 -> 52 km!)
  if (alt < 64.0) {
    float cloudBandVis = smoothstep(64.0, 38.0, alt) * smoothstep(0.1, 2.5, alt);
    float cloudLayerAlt = 18.0; // km altitude of primary cloud deck
    float relY = (cloudLayerAlt - alt) * 0.14;
    if (abs(rd.y) > 0.015) {
      float tCloudCenter = relY / rd.y;
      if (tCloudCenter > 0.2 && tCloudCenter < 28.0) {
        vec3 cloudAccum = vec3(0.0);
        float transmittance = 1.0;
        const int CSTEPS = 12;
        float span = 2.6 / max(abs(rd.y), 0.22);
        span = min(span, 7.5);
        float t0 = max(0.2, tCloudCenter - span * 0.5);
        float dt = span / float(CSTEPS);
        for (int i = 0; i < CSTEPS; i++) {
          float tc = t0 + (float(i) + 0.5) * dt;
          vec3 cp = vec3(uTime * 0.5, 0.0, -uTime * 0.7) + rd * tc;
          float d = volumetricCloud(cp, wSeed);
          if (d > 0.01) {
            // Directional sunlight self-shadowing inside the cloud volume
            float dSun = volumetricCloud(cp + sunDir * 1.1, wSeed);
            float light = exp(-dSun * 2.2);
            vec3 cLit = mix(uAtmoZenith * 0.55, uCloudColor * uStarColor * 1.35, 0.25 + 0.75 * light);
            cLit += uStarColor * pow(sunDot, 8.0) * 0.35 * light;
            float alpha = 1.0 - exp(-d * dt * 0.62);
            cloudAccum += transmittance * cLit * alpha;
            transmittance *= (1.0 - alpha);
            if (transmittance < 0.05) break;
          }
        }
        float distFade = exp(-tCloudCenter * 0.055);
        col = mix(col, col * transmittance + cloudAccum, cloudBandVis * distFade);
      }
    }
  }

  // 7. Hypersonic Atmospheric Re-Entry Plasma Bow-Shock Glow (44 -> 90 km)
  if (alt > 42.0 && alt < 92.0) {
    float pEnv = sin(((alt - 42.0) / 50.0) * PI);
    float edgeMask = pow(length(uv * vec2(0.85, 1.15)), 2.2);
    float streakNoise = fbm3_fast(vec3(atan(uv.y, uv.x) * 4.0, length(uv) * 6.0 - uTime * 4.5, 1.0));
    vec3 plasmaCol = mix(vec3(1.0, 0.28, 0.12), vec3(1.0, 0.78, 0.35), streakNoise);
    col += plasmaCol * edgeMask * pEnv * (0.45 + 0.9 * streakNoise);
  }

  col = acesFilm(col * 1.08);
  col = pow(col, vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}
`;

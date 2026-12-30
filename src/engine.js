/*
 * COSMOS LEGACY — Real-Time Full HD Universe & Atmospheric Dive Engine
 * Copyright (c) 2026 Adem AYGÜN (@timetraveler2099)
 * SPDX-License-Identifier: MIT
 */

import {
  COSMIC_SEED,
  GALAXIES,
  WORLDS,
  computeAtmosphereAtAltitude,
  decodeProvenance,
} from "./catalog.js";

// Deterministic PRNG seeded directly by the creator provenance vector
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast 3D Value Noise + FBM for procedural planet continents, clouds, and magma rifts
function hash3(x, y, z) {
  let n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz);
  const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz);
  const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1);
  const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1);

  const nx00 = n000 + (n100 - n000) * ux;
  const nx10 = n010 + (n110 - n010) * ux;
  const nx01 = n001 + (n101 - n001) * ux;
  const nx11 = n011 + (n111 - n011) * ux;

  const nxy0 = nx00 + (nx10 - nx00) * uy;
  const nxy1 = nx01 + (nx11 - nx01) * uy;
  return nxy0 + (nxy1 - nxy0) * uz;
}

function fbm3(x, y, z, octaves = 5) {
  let value = 0, amp = 0.52, freq = 1.0;
  for (let i = 0; i < octaves; i++) {
    value += amp * noise3(x * freq, y * freq, z * freq);
    freq *= 2.04;
    amp *= 0.49;
  }
  return value;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
}

function rgbStr(rgb, alpha = 1) {
  return `rgba(${Math.round(rgb[0])},${Math.round(rgb[1])},${Math.round(rgb[2])},${alpha})`;
}

// CRC-32 + PNG tEXt metadata injector so every exported 1920x1080 PNG embeds Adem AYGÜN provenance
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function injectPngTextChunk(pngUint8, keyword, text) {
  const enc = new TextEncoder();
  const keyBytes = enc.encode(keyword);
  const valBytes = enc.encode(text);
  const data = new Uint8Array(keyBytes.length + 1 + valBytes.length);
  data.set(keyBytes, 0);
  data[keyBytes.length] = 0;
  data.set(valBytes, keyBytes.length + 1);

  const type = enc.encode("tEXt");
  const chunk = new Uint8Array(4 + 4 + data.length + 4);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, data.length);
  chunk.set(type, 4);
  chunk.set(data, 8);
  const crcBuf = new Uint8Array(4 + data.length);
  crcBuf.set(type, 0);
  crcBuf.set(data, 4);
  dv.setUint32(8 + data.length, crc32(crcBuf));

  // Insert directly after PNG signature (8) + IHDR chunk (25) = offset 33
  const out = new Uint8Array(pngUint8.length + chunk.length);
  out.set(pngUint8.slice(0, 33), 0);
  out.set(chunk, 33);
  out.set(pngUint8.slice(33), 33 + chunk.length);
  return out;
}

export class CosmosEngine {
  constructor(canvas, onTelemetryUpdate) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onTelemetryUpdate = onTelemetryUpdate;

    this.mode = "orbit"; // "universe" | "orbit" | "atmosphere"
    this.selectedGalaxy = GALAXIES[2]; // Aethelgard-IX
    this.selectedWorld = WORLDS[1];    // Aurelia-9b (newly discovered flagship!)
    this.altitudeKm = 95;
    this.autoDescent = false;

    this.rotLon = 0.45;
    this.rotLat = 0.14;
    this.zoom = 1.0;
    this.time = 0;
    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;

    this.planetCache = new Map();
    this.starfield = this.buildStarfield();
    this.galaxyClouds = this.buildGalaxyParticles();
    this.weatherParticles = this.buildWeatherParticles();

    this.bindEvents();
    this.resize();
    this.emitConsoleSignature();
  }

  emitConsoleSignature() {
    const prov = decodeProvenance();
    console.log(
      `%c ✦ ${prov} %c Seed: 0x${COSMIC_SEED.toString(16).toUpperCase()} | Full HD Real-Time Cosmos Engine `,
      "background:#071422;color:#00f5d4;font-weight:bold;padding:4px 8px;border:1px solid #00f5d4;",
      "background:#0d1828;color:#f5b041;padding:4px 8px;"
    );
  }

  buildStarfield() {
    const rng = mulberry32(COSMIC_SEED);
    const spectral = ["#cce5ff", "#ffffff", "#fff2cc", "#ffd2a1", "#ff9e7d", "#80ffea"];
    return Array.from({ length: 1800 }, () => ({
      x: rng(),
      y: rng(),
      r: rng() < 0.04 ? 1.8 + rng() * 1.4 : 0.45 + rng() * 1.05,
      a: 0.25 + rng() * 0.75,
      twinkle: rng() * Math.PI * 2,
      speed: 0.6 + rng() * 2.2,
      color: spectral[Math.floor(rng() * spectral.length)],
    }));
  }

  buildGalaxyParticles() {
    const map = new Map();
    GALAXIES.forEach((g, gIdx) => {
      const rng = mulberry32(COSMIC_SEED + gIdx * 9973);
      const pts = [];
      const count = 1150;
      for (let i = 0; i < count; i++) {
        const arm = i % g.arms;
        const dist = Math.pow(rng(), 0.72);
        const angle = (arm / g.arms) * Math.PI * 2 + dist * g.twist * 2.1 + (rng() - 0.5) * (0.48 + dist * 0.4);
        const spread = (rng() - 0.5) * 0.14;
        const px = Math.cos(angle) * dist + spread;
        const py = (Math.sin(angle) * dist + spread) * 0.56;
        const isNebula = rng() < 0.12 && dist > 0.22;
        pts.push({
          px, py, dist,
          size: isNebula ? 2.4 + rng() * 2.8 : 0.6 + rng() * 1.4,
          alpha: (1 - dist * 0.68) * (isNebula ? 0.32 : 0.85),
          color: dist < 0.24 ? g.coreColor : (isNebula ? g.nebulaColor : g.armColor),
        });
      }
      map.set(g.id, pts);
    });
    return map;
  }

  buildWeatherParticles() {
    const rng = mulberry32(COSMIC_SEED ^ 0x51a7);
    return Array.from({ length: 180 }, () => ({
      x: rng(),
      y: rng(),
      z: 0.3 + rng() * 0.7,
      speed: 0.4 + rng() * 0.9,
      size: 1.0 + rng() * 2.4,
    }));
  }

  bindEvents() {
    window.addEventListener("resize", () => this.resize());
    this.canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    });
    window.addEventListener("pointerup", () => { this.dragging = false; });
    window.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.rotLon += dx * 0.006;
      this.rotLat = Math.max(-1.1, Math.min(1.1, this.rotLat + dy * 0.005));
    });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (this.mode === "atmosphere") {
        this.altitudeKm = Math.max(0.2, Math.min(120, this.altitudeKm + Math.sign(e.deltaY) * 3.5));
        this.onTelemetryUpdate?.();
      } else {
        this.zoom = Math.max(0.65, Math.min(1.85, this.zoom - Math.sign(e.deltaY) * 0.08));
      }
    }, { passive: false });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === "atmosphere") {
      this.altitudeKm = 92;
      this.autoDescent = true;
    } else {
      this.autoDescent = false;
    }
    this.onTelemetryUpdate?.();
  }

  selectWorld(worldId) {
    const found = WORLDS.find((w) => w.id === worldId);
    if (!found) return;
    this.selectedWorld = found;
    const gal = GALAXIES.find((g) => g.id === found.galaxyId);
    if (gal) this.selectedGalaxy = gal;
    this.onTelemetryUpdate?.();
  }

  selectGalaxy(galaxyId) {
    const found = GALAXIES.find((g) => g.id === galaxyId);
    if (!found) return;
    this.selectedGalaxy = found;
    const matchingWorld = WORLDS.find((w) => w.galaxyId === galaxyId);
    if (matchingWorld) this.selectedWorld = matchingWorld;
    this.onTelemetryUpdate?.();
  }

  // Render high-resolution ray-lit procedural planet disk onto an offscreen canvas for smooth 60fps
  renderPlanetSprite(world, lonOffset, latOffset, diameter) {
    const size = Math.max(240, Math.min(540, Math.round(diameter)));
    const off = document.createElement("canvas");
    off.width = size;
    off.height = size;
    const octx = off.getContext("2d");
    const img = octx.createImageData(size, size);
    const data = img.data;

    const r = size * 0.5;
    const pal = world.palette;
    const cOceanDeep = hexToRgb(pal.oceanDeep);
    const cOceanShal = hexToRgb(pal.oceanShallow);
    const cLandLow = hexToRgb(pal.landLow);
    const cLandHigh = hexToRgb(pal.landHigh);
    const cIce = hexToRgb(pal.ice);
    const cCloud = hexToRgb(pal.cloud);
    const cAtmo = hexToRgb(pal.atmoLimb);
    const cCity = [255, 206, 112];
    const cMagma = [255, 92, 42];

    // Normalized sun direction (upper-left-front cinematic NASA crescent/three-quarter light)
    const lx = -0.62, ly = -0.28, lz = 0.73;
    const cosLon = Math.cos(lonOffset), sinLon = Math.sin(lonOffset);
    const cosLat = Math.cos(latOffset), sinLat = Math.sin(latOffset);
    const seedShift = (world.id.charCodeAt(0) * 1.7 + world.id.charCodeAt(world.id.length - 1) * 0.9);

    for (let py = 0; py < size; py++) {
      const ny = (py - r + 0.5) / r;
      const ny2 = ny * ny;
      for (let px = 0; px < size; px++) {
        const nx = (px - r + 0.5) / r;
        const d2 = nx * nx + ny2;
        if (d2 > 1.0) continue;

        const nz = Math.sqrt(1.0 - d2);
        // Rotate normal into planet body coordinates
        const ry = ny * cosLat - nz * sinLat;
        const rz1 = ny * sinLat + nz * cosLat;
        const rx = nx * cosLon + rz1 * sinLon;
        const rz = -nx * sinLon + rz1 * cosLon;

        const ndotl = nx * lx + ny * ly + nz * lz;
        const diffuse = Math.max(0, ndotl);
        const terminator = Math.max(0, Math.min(1, (ndotl + 0.14) / 0.32));

        let surf;
        let isOcean = false;
        let emissive = [0, 0, 0];

        if (world.isGasGiant) {
          const bandNoise = fbm3(rx * 2.2 + seedShift, ry * 9.5, rz * 2.2, 4);
          const band = 0.5 + 0.5 * Math.sin(ry * 22.0 + bandNoise * 4.2);
          surf = mixRgb(cOceanDeep, cLandHigh, band);
          surf = mixRgb(surf, cIce, Math.max(0, bandNoise - 0.55) * 1.2);
        } else {
          const elev = fbm3(rx * 2.35 + seedShift, ry * 2.35, rz * 2.35, 5);
          const detail = fbm3(rx * 6.5 - seedShift, ry * 6.5, rz * 6.5, 3);
          const polar = Math.abs(ry) + (detail - 0.5) * 0.16;

          if (world.hasMagma) {
            if (elev < 0.43) {
              surf = mixRgb(cOceanDeep, cOceanShal, elev / 0.43);
            } else {
              surf = mixRgb(cLandLow, cLandHigh, (elev - 0.43) / 0.57);
            }
            const rift = Math.abs(detail - 0.5);
            if (rift < 0.048 && elev > 0.38) {
              const glow = (1 - rift / 0.048) * 1.25;
              emissive = [cMagma[0] * glow, cMagma[1] * glow, cMagma[2] * glow];
            }
          } else {
            const seaLevel = world.id === "aurelia-9b" ? 0.57 : 0.49;
            if (polar > 0.84) {
              surf = cIce;
            } else if (elev < seaLevel) {
              isOcean = true;
              const t = Math.pow(elev / seaLevel, 2.2);
              surf = mixRgb(cOceanDeep, cOceanShal, t);
            } else {
              const h = (elev - seaLevel) / (1 - seaLevel);
              surf = mixRgb(cLandLow, cLandHigh, Math.min(1, h * 1.6 + (detail - 0.5) * 0.35));
              if (h > 0.36) surf = mixRgb(surf, cIce, Math.min(1, (h - 0.36) * 2.4));
              if (world.hasCityLights && ndotl < 0.04 && detail > 0.62 && h < 0.28) {
                const nightMask = Math.min(1, (0.04 - ndotl) * 5.0) * ((detail - 0.62) / 0.38);
                emissive = [cCity[0] * nightMask, cCity[1] * nightMask, cCity[2] * nightMask];
              }
            }
          }
        }

        // Dynamic cloud deck
        const cloudVal = fbm3(rx * 3.1 + lonOffset * 0.35, ry * 3.6, rz * 3.1 + seedShift, 4);
        const cloudAlpha = world.isGasGiant ? 0.0 : Math.max(0, Math.min(0.82, (cloudVal - 0.53) * 2.9));
        surf = mixRgb(surf, cCloud, cloudAlpha);

        // Specular sunlight on oceans
        let spec = 0;
        if (isOcean && diffuse > 0 && cloudAlpha < 0.45) {
          const hx = lx, hy = ly, hz = lz + 1.0;
          const hLen = Math.hypot(hx, hy, hz);
          const ndoth = Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen);
          spec = Math.pow(ndoth, 38) * 0.65 * (1 - cloudAlpha);
        }

        // Fresnel Rayleigh atmospheric limb scattering
        const fresnel = Math.pow(1.0 - nz, 3.1);
        const limbStrength = fresnel * (0.18 + 0.85 * terminator);

        const ambient = 0.045;
        const lit = ambient + diffuse * 1.08;
        let rr = surf[0] * lit + spec * 255 + cAtmo[0] * limbStrength + emissive[0];
        let gg = surf[1] * lit + spec * 245 + cAtmo[1] * limbStrength + emissive[1];
        let bb = surf[2] * lit + spec * 235 + cAtmo[2] * limbStrength + emissive[2];

        const idx = (py * size + px) * 4;
        data[idx] = Math.min(255, rr);
        data[idx + 1] = Math.min(255, gg);
        data[idx + 2] = Math.min(255, bb);
        // Anti-aliased outer limb edge
        const edge = Math.min(1, (1.0 - Math.sqrt(d2)) * r * 0.9);
        data[idx + 3] = Math.round(Math.max(0, edge) * 255);
      }
    }
    octx.putImageData(img, 0, 0);
    return off;
  }

  drawStars(ctx, w, h, opacity = 1.0) {
    for (const s of this.starfield) {
      const tw = 0.68 + 0.32 * Math.sin(this.time * s.speed + s.twinkle);
      ctx.globalAlpha = s.a * tw * opacity;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawUniverse(ctx, w, h) {
    // Deep cosmic background nebula gradient
    const bg = ctx.createRadialGradient(w * 0.52, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, "#0b1428");
    bg.addColorStop(0.55, "#050a15");
    bg.addColorStop(1, "#020409");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this.drawStars(ctx, w, h, 0.95);

    // Cosmic web gravitational filaments linking galaxies
    ctx.save();
    for (let i = 0; i < GALAXIES.length; i++) {
      for (let j = i + 1; j < GALAXIES.length; j++) {
        const a = GALAXIES[i], b = GALAXIES[j];
        const ax = a.x * w, ay = a.y * h;
        const bx = b.x * w, by = b.y * h;
        const grad = ctx.createLinearGradient(ax, ay, bx, by);
        grad.addColorStop(0, "rgba(0, 245, 212, 0.14)");
        grad.addColorStop(0.5, "rgba(139, 92, 246, 0.09)");
        grad.addColorStop(1, "rgba(245, 176, 65, 0.12)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo((ax + bx) * 0.5, (ay + by) * 0.5 - 32, bx, by);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Render all 5 Galaxies (real + newly discovered)
    const baseRadius = Math.min(w, h) * 0.135 * this.zoom;
    for (const g of GALAXIES) {
      const gx = g.x * w;
      const gy = g.y * h;
      const rad = baseRadius * g.scale;
      const isSel = g.id === this.selectedGalaxy.id;

      // Galactic halo glow
      const halo = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad * 1.15);
      halo.addColorStop(0, g.coreColor);
      halo.addColorStop(0.28, g.armColor + "44");
      halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(gx, gy, rad * 1.15, 0, Math.PI * 2);
      ctx.fill();

      // Rotating spiral arm particles
      const pts = this.galaxyClouds.get(g.id) || [];
      const spin = this.time * 0.08 * (g.status === "NEWLY DISCOVERED" ? 1.2 : 0.9);
      const cs = Math.cos(spin), sn = Math.sin(spin);
      for (const pt of pts) {
        const rx = pt.px * cs - pt.py * sn;
        const ry = pt.px * sn + pt.py * cs;
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(gx + rx * rad, gy + ry * rad * 0.72, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // NASA Astronomical Target Reticle & Label
      ctx.save();
      ctx.strokeStyle = isSel ? "#00f5d4" : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = isSel ? 1.8 : 1;
      ctx.setLineDash(isSel ? [] : [4, 5]);
      ctx.beginPath();
      ctx.arc(gx, gy, rad * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = "700 12px ui-monospace, monospace";
      ctx.fillStyle = isSel ? "#00f5d4" : "#dbeafe";
      ctx.fillText(g.name.toUpperCase(), gx + rad * 0.45, gy - rad * 0.42);
      ctx.font = "500 10px ui-monospace, monospace";
      ctx.fillStyle = g.status === "NEWLY DISCOVERED" ? "#f5b041" : "#94a3b8";
      ctx.fillText(`${g.status} • ${g.distance}`, gx + rad * 0.45, gy - rad * 0.42 + 14);
      ctx.restore();
    }
  }

  drawPlanetaryRings(ctx, cx, cy, radius, world, frontHalf) {
    if (!world.hasRings) return;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.28);
    ctx.scale(1, 0.34);

    const bands = world.id === "saturn"
      ? [
          { r0: 1.24, r1: 1.54, color: "rgba(232, 206, 158, 0.62)" },
          { r0: 1.58, r1: 1.98, color: "rgba(210, 180, 132, 0.78)" },
          { r0: 2.06, r1: 2.34, color: "rgba(190, 168, 128, 0.44)" },
        ]
      : [
          { r0: 1.28, r1: 1.62, color: "rgba(114, 239, 221, 0.48)" },
          { r0: 1.68, r1: 2.08, color: "rgba(167, 139, 250, 0.42)" },
        ];

    const startA = frontHalf ? 0 : Math.PI;
    const endA = frontHalf ? Math.PI : Math.PI * 2;

    for (const b of bands) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * ((b.r0 + b.r1) * 0.5), startA, endA);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = radius * (b.r1 - b.r0);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawOrbit(ctx, w, h) {
    const world = this.selectedWorld;
    // Deep space backdrop + subtle nebula tint from host galaxy
    const bg = ctx.createRadialGradient(w * 0.2, h * 0.22, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
    bg.addColorStop(0, world.palette.atmoLimb + "26");
    bg.addColorStop(0.38, "#060c18");
    bg.addColorStop(1, "#020409");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this.drawStars(ctx, w, h, 1.0);

    // Distant host star glare upper-left
    const sx = w * 0.22, sy = h * 0.24;
    const starGlow = ctx.createRadialGradient(sx, sy, 2, sx, sy, 175);
    starGlow.addColorStop(0, "#ffffff");
    starGlow.addColorStop(0.12, world.palette.starGlow);
    starGlow.addColorStop(0.4, world.palette.atmoLimb + "33");
    starGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(sx, sy, 175, 0, Math.PI * 2);
    ctx.fill();

    // Planet geometry
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radius = Math.min(w, h) * 0.265 * this.zoom;

    // Back half of rings
    this.drawPlanetaryRings(ctx, cx, cy, radius, world, false);

    // Outer Rayleigh atmospheric halo
    const atmoHalo = ctx.createRadialGradient(cx, cy, radius * 0.92, cx, cy, radius * 1.24);
    atmoHalo.addColorStop(0, world.palette.atmoLimb + "77");
    atmoHalo.addColorStop(0.45, world.palette.atmoLimb + "2a");
    atmoHalo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = atmoHalo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.24, 0, Math.PI * 2);
    ctx.fill();

    // Cache procedural planet sprite (re-render quantized rotation frames smoothly)
    const qLon = Math.round((this.rotLon + this.time * 0.08) * 18) / 18;
    const qLat = Math.round(this.rotLat * 18) / 18;
    const key = `${world.id}:${qLon}:${qLat}:${Math.round(radius * 2 / 24) * 24}`;
    let sprite = this.planetCache.get(key);
    if (!sprite) {
      if (this.planetCache.size > 16) {
        const firstKey = this.planetCache.keys().next().value;
        this.planetCache.delete(firstKey);
      }
      sprite = this.renderPlanetSprite(world, qLon, qLat, radius * 2);
      this.planetCache.set(key, sprite);
    }
    ctx.drawImage(sprite, cx - radius, cy - radius, radius * 2, radius * 2);

    // Polar aurora ribbon in orbit
    if (world.hasAurora) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const aurGrad = ctx.createRadialGradient(cx, cy - radius * 0.86, 4, cx, cy - radius * 0.86, radius * 0.42);
      aurGrad.addColorStop(0, world.palette.aurora + "aa");
      aurGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aurGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy - radius * 0.85, radius * 0.44, radius * 0.14, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Front half of rings
    this.drawPlanetaryRings(ctx, cx, cy, radius, world, true);

    // Subtle NASA Orbital Grid Arc around globe
    ctx.save();
    ctx.strokeStyle = "rgba(0, 245, 212, 0.22)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.32, -0.45, 0.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.32, Math.PI - 0.45, Math.PI + 0.45);
    ctx.stroke();
    ctx.restore();
  }

  drawAtmosphere(ctx, w, h) {
    const world = this.selectedWorld;
    const alt = this.altitudeKm; // 120 km (space) -> 0.2 km (surface)
    const t = 1 - Math.max(0, Math.min(1, alt / 120)); // 0 = space, 1 = surface

    const cSpace = [3, 6, 14];
    const cZenith = hexToRgb(world.palette.atmoZenith);
    const cHorizon = hexToRgb(world.palette.atmoHorizon);
    const cHaze = hexToRgb(world.palette.haze);

    const skyTop = mixRgb(cSpace, cZenith, Math.pow(t, 0.72));
    const skyMid = mixRgb(cSpace, cHorizon, Math.pow(t, 0.95));
    const skyLow = mixRgb(cZenith, cHaze, Math.pow(t, 1.15));

    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, rgbStr(skyTop));
    skyGrad.addColorStop(0.55, rgbStr(skyMid));
    skyGrad.addColorStop(1, rgbStr(skyLow));
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // Stars fade naturally as atmospheric Rayleigh scattering thickens
    const starVis = Math.max(0, 1 - t * 1.55);
    if (starVis > 0.02) this.drawStars(ctx, w, h * 0.72, starVis);

    // Planetary rings arcing majestically across the upper sky on ringed worlds!
    if (world.hasRings) {
      ctx.save();
      ctx.globalAlpha = 0.28 + (1 - t) * 0.42;
      ctx.strokeStyle = world.palette.atmoLimb;
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 1.15, w * 0.78, h * 0.88, -0.18, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.lineWidth = 10;
      ctx.strokeStyle = world.palette.haze;
      ctx.beginPath();
      ctx.ellipse(w * 0.52, h * 1.15, w * 0.72, h * 0.82, -0.18, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
    }

    // Host Star disc + atmospheric halo
    const sunX = w * 0.66;
    const sunY = h * (0.20 + t * 0.22);
    const sunR = 120 + t * 90;
    const sGrad = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR);
    sGrad.addColorStop(0, "#ffffff");
    sGrad.addColorStop(0.18, world.palette.starGlow);
    sGrad.addColorStop(0.55, world.palette.atmoHorizon + "44");
    sGrad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // High-altitude auroral curtains (visible 45–120 km)
    if (world.hasAurora && alt > 35) {
      const aurAlpha = Math.min(0.65, (alt - 35) / 65);
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        const baseY = h * (0.16 + k * 0.06);
        ctx.moveTo(0, baseY);
        for (let x = 0; x <= w; x += 40) {
          const wave = Math.sin(x * 0.005 + this.time * 1.2 + k) * 28;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.strokeStyle = world.palette.aurora;
        ctx.globalAlpha = aurAlpha * (0.35 - k * 0.06);
        ctx.lineWidth = 22 + k * 10;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Curvature of the planet below (visible high up > 32 km)
    if (alt > 26) {
      const curveAlpha = Math.min(1, (alt - 26) / 50);
      const horizonY = h * (0.64 + (1 - curveAlpha) * 0.28);
      ctx.save();
      ctx.globalAlpha = curveAlpha;
      const limbGlow = ctx.createRadialGradient(w * 0.5, horizonY + h * 1.32, h * 1.25, w * 0.5, horizonY + h * 1.32, h * 1.45);
      limbGlow.addColorStop(0, world.palette.oceanDeep);
      limbGlow.addColorStop(0.72, world.palette.atmoLimb);
      limbGlow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = limbGlow;
      ctx.beginPath();
      ctx.arc(w * 0.5, horizonY + h * 1.35, h * 1.44, Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();
      ctx.restore();
    }

    // Re-entry plasma heat-shield ionization glow (45–88 km)
    if (alt > 42 && alt < 90) {
      const plasma = Math.sin(((alt - 42) / 48) * Math.PI);
      const pGrad = ctx.createRadialGradient(w * 0.5, h * 0.96, 30, w * 0.5, h * 0.92, w * 0.65);
      pGrad.addColorStop(0, `rgba(255, 132, 48, ${0.46 * plasma})`);
      pGrad.addColorStop(0.45, `rgba(255, 62, 108, ${0.24 * plasma})`);
      pGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = pGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // Multi-layer volumetric cloud decks (peaks around 6–48 km)
    if (alt < 58) {
      const cloudDeckAlpha = Math.min(0.82, Math.sin(Math.min(1, (58 - alt) / 56) * Math.PI * 0.85) * 0.85);
      const cRgb = hexToRgb(world.palette.cloud);
      for (let layer = 0; layer < 4; layer++) {
        const yBase = h * (0.48 + layer * 0.12 - (1 - t) * 0.08);
        const speed = (14 + layer * 18) * (layer % 2 === 0 ? 1 : -0.7);
        for (let i = 0; i < 8; i++) {
          const cx = ((i * 290 + this.time * speed) % (w + 480)) - 240;
          const rx = 180 + (i % 3) * 75;
          const ry = 36 + layer * 14;
          const cg = ctx.createRadialGradient(cx, yBase, 8, cx, yBase, rx);
          cg.addColorStop(0, rgbStr(cRgb, cloudDeckAlpha * 0.52));
          cg.addColorStop(0.6, rgbStr(cRgb, cloudDeckAlpha * 0.22));
          cg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(cx, yBase, rx, ry, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Surface / Ocean / Mountain Horizon emerging below 24 km!
    if (alt < 26) {
      const surfVis = Math.min(1, (26 - alt) / 22);
      const horizon = h * (0.86 - surfVis * 0.22);

      // Distant procedural mountain ridges
      ctx.save();
      ctx.globalAlpha = surfVis;
      for (let ridge = 0; ridge < 3; ridge++) {
        ctx.beginPath();
        ctx.moveTo(0, h);
        const rY = horizon + ridge * 32;
        const amp = 46 - ridge * 10;
        for (let x = 0; x <= w; x += 24) {
          const n = Math.sin(x * 0.0045 + ridge * 2.1 + this.rotLon * 2) * amp
                  + Math.cos(x * 0.013 - ridge) * (amp * 0.42);
          ctx.lineTo(x, rY - Math.abs(n));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fillStyle = ridge === 0
          ? world.palette.landHigh
          : (ridge === 1 ? world.palette.landLow : world.palette.oceanDeep);
        ctx.fill();
      }

      // Shimmering ocean / magma reflection band at lowest altitude
      const seaY = horizon + 74;
      const seaGrad = ctx.createLinearGradient(0, seaY, 0, h);
      seaGrad.addColorStop(0, world.hasMagma ? "#ff5c39" : world.palette.oceanShallow);
      seaGrad.addColorStop(1, world.palette.oceanDeep);
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, seaY, w, h - seaY);
      ctx.restore();
    }

    // Dynamic atmospheric particles (rain, ice crystals, mist, embers)
    if (alt < 36) {
      const pAlpha = Math.min(0.75, (36 - alt) / 30);
      ctx.save();
      for (const pt of this.weatherParticles) {
        const px = ((pt.x * w + this.time * 45 * pt.z) % w + w) % w;
        const py = ((pt.y * h + this.time * (world.weather === "embers" ? -65 : 180) * pt.speed) % h + h) % h;
        ctx.globalAlpha = pAlpha * pt.z;
        if (world.weather === "rain") {
          ctx.strokeStyle = "#cdeaff";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 4, py + 16);
          ctx.stroke();
        } else if (world.weather === "embers") {
          ctx.fillStyle = "#ff7b47";
          ctx.beginPath();
          ctx.arc(px, py, pt.size * 1.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = world.palette.haze;
          ctx.beginPath();
          ctx.arc(px, py, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // NASA HUD Center Atmospheric Entry Crosshair & Telemetry Ladder
    const atmo = computeAtmosphereAtAltitude(world, alt);
    const cx = w * 0.5, cy = h * 0.5;
    ctx.save();
    ctx.fillStyle = "rgba(4, 10, 20, 0.55)";
    ctx.strokeStyle = "rgba(0, 245, 212, 0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(cx - 190, cy - 84, 380, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.roundRect(cx - 235, cy + 56, 470, 28, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = "rgba(0, 245, 212, 0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 44, -0.35, 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 44, Math.PI - 0.35, Math.PI + 0.35);
    ctx.stroke();

    ctx.font = "700 12.5px ui-monospace, monospace";
    ctx.fillStyle = "#00f5d4";
    ctx.textAlign = "center";
    ctx.fillText(`ALT ${atmo.altitudeKm.toFixed(1)} KM  //  ${atmo.layer}`, cx, cy - 64);
    ctx.font = "700 11.5px ui-monospace, monospace";
    ctx.fillStyle = "#fde68a";
    ctx.fillText(
      `P: ${atmo.pressureBar.toFixed(3)} bar  •  T: ${atmo.tempK} K (${atmo.tempC}°C)  •  MACH ${atmo.mach}` +
      (atmo.heatShieldK > atmo.tempK + 120 ? `  •  SHIELD: ${atmo.heatShieldK} K` : ""),
      cx, cy + 74
    );
    ctx.restore();
  }

  renderFrame(ctx, w, h) {
    if (this.mode === "universe") this.drawUniverse(ctx, w, h);
    else if (this.mode === "orbit") this.drawOrbit(ctx, w, h);
    else this.drawAtmosphere(ctx, w, h);
  }

  // Export genuine Full HD 1920x1080 PNG with embedded Adem AYGÜN tEXt provenance metadata!
  async exportFullHD() {
    const hd = document.createElement("canvas");
    hd.width = 1920;
    hd.height = 1080;
    const hctx = hd.getContext("2d");
    this.renderFrame(hctx, 1920, 1080);

    // Subtle astronomical watermark stamp in corner
    hctx.save();
    hctx.font = "600 15px ui-monospace, monospace";
    hctx.fillStyle = "rgba(220, 238, 255, 0.55)";
    hctx.textAlign = "right";
    const subject = this.mode === "universe" ? this.selectedGalaxy.name : this.selectedWorld.name;
    hctx.fillText(
      `COSMOS LEGACY • ${subject.toUpperCase()} (${this.mode.toUpperCase()}) • 1920×1080 • A. AYGÜN`,
      1884, 1052
    );
    hctx.restore();

    const blob = await new Promise((res) => hd.toBlob(res, "image/png"));
    const raw = new Uint8Array(await blob.arrayBuffer());
    const stamped = injectPngTextChunk(
      injectPngTextChunk(raw, "Author", "Adem AYGÜN (@timetraveler2099)"),
      "Provenance",
      `${decodeProvenance()} | Seed 0x${COSMIC_SEED.toString(16).toUpperCase()}`
    );
    const outBlob = new Blob([stamped], { type: "image/png" });
    const url = URL.createObjectURL(outBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cosmos-legacy-${subject.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${this.mode}-1920x1080.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  start() {
    let last = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;

      if (this.mode === "atmosphere" && this.autoDescent) {
        this.altitudeKm = Math.max(0.4, this.altitudeKm - dt * 5.8);
        if (this.altitudeKm <= 0.45) this.autoDescent = false;
        this.onTelemetryUpdate?.();
      }

      this.renderFrame(this.ctx, this.width, this.height);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

/*
 * COSMOS LEGACY v2.0 — Real-Time WebGL2 / GLSL ES 3.00 Full HD Cosmos Engine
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
import {
  ATMOSPHERE_FRAG,
  ORBIT_FRAG,
  UNIVERSE_FRAG,
  VERT_SRC,
} from "./shaders.js";

function hexToNormRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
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

  const out = new Uint8Array(pngUint8.length + chunk.length);
  out.set(pngUint8.slice(0, 33), 0);
  out.set(chunk, 33);
  out.set(pngUint8.slice(33), 33 + chunk.length);
  return out;
}

function compileShader(gl, type, src) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh);
    console.error("GLSL Compile Error:", log);
    throw new Error("GLSL shader compile failed: " + log);
  }
  return sh;
}

function linkProgram(gl, vertSrc, fragSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog);
    console.error("GLSL Link Error:", log);
    throw new Error("GLSL program link failed: " + log);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export class CosmosEngine {
  constructor(canvas, onTelemetryUpdate) {
    this.canvas = canvas;
    this.onTelemetryUpdate = onTelemetryUpdate;

    const gl = canvas.getContext("webgl2", {
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) {
      throw new Error("WebGL2 is required to run COSMOS LEGACY v2.0 Ultra-Realistic Engine.");
    }
    this.gl = gl;

    this.programs = {
      universe: linkProgram(gl, VERT_SRC, UNIVERSE_FRAG),
      orbit: linkProgram(gl, VERT_SRC, ORBIT_FRAG),
      atmosphere: linkProgram(gl, VERT_SRC, ATMOSPHERE_FRAG),
    };
    this.vao = gl.createVertexArray();

    this.mode = "orbit";
    this.selectedGalaxy = GALAXIES[2]; // Aethelgard-IX
    this.selectedWorld = WORLDS[1];    // Aurelia-9b
    this.altitudeKm = 92;
    this.autoDescent = false;

    this.rotLon = 0.52;
    this.rotLat = 0.16;
    this.zoom = 1.12;
    this.sunAngle = 2.48; // Dramatic three-quarter NASA illumination
    this.time = 0;

    this.dragging = false;
    this.lastX = 0;
    this.lastY = 0;

    this.bindEvents();
    this.resize();
    this.emitConsoleSignature();
  }

  emitConsoleSignature() {
    const prov = decodeProvenance();
    console.log(
      `%c ✦ ${prov} %c WebGL2 GLSL 300 ES Ray-Traced Engine | Seed: 0x${COSMIC_SEED.toString(16).toUpperCase()} `,
      "background:#071422;color:#00f5d4;font-weight:bold;padding:4px 8px;border:1px solid #00f5d4;",
      "background:#0d1828;color:#f5b041;padding:4px 8px;"
    );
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
      this.rotLon += dx * 0.0055;
      this.rotLat = Math.max(-1.1, Math.min(1.1, this.rotLat + dy * 0.0045));
    });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (this.mode === "atmosphere") {
        this.altitudeKm = Math.max(0.2, Math.min(120, this.altitudeKm + Math.sign(e.deltaY) * 3.0));
        this.onTelemetryUpdate?.();
      } else {
        this.zoom = Math.max(0.65, Math.min(1.85, this.zoom - Math.sign(e.deltaY) * 0.08));
      }
    }, { passive: false });
  }

  resize(customW = null, customH = null) {
    const dpr = customW ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.width = customW || window.innerWidth;
    this.height = customH || window.innerHeight;
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === "atmosphere") {
      this.altitudeKm = 90;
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

  renderGL() {
    const gl = this.gl;
    const prog = this.programs[this.mode];
    gl.useProgram(prog);
    gl.bindVertexArray(this.vao);

    const u1f = (n, v) => { const loc = gl.getUniformLocation(prog, n); if (loc) gl.uniform1f(loc, v); };
    const u1i = (n, v) => { const loc = gl.getUniformLocation(prog, n); if (loc) gl.uniform1i(loc, v); };
    const u2f = (n, a, b) => { const loc = gl.getUniformLocation(prog, n); if (loc) gl.uniform2f(loc, a, b); };
    const u3v = (n, hex) => {
      const loc = gl.getUniformLocation(prog, n);
      if (loc) { const [r, g, b] = hexToNormRgb(hex); gl.uniform3f(loc, r, g, b); }
    };

    u2f("uRes", this.canvas.width, this.canvas.height);
    u1f("uTime", this.time);
    u1f("uSeed", COSMIC_SEED);
    u2f("uRot", this.rotLon, this.rotLat);
    u1f("uZoom", this.zoom);

    if (this.mode === "universe") {
      const g = this.selectedGalaxy;
      const gIdx = GALAXIES.findIndex((x) => x.id === g.id);
      u1i("uGalaxyIndex", Math.max(0, gIdx));
      u3v("uCoreColor", g.coreColor);
      u3v("uArmColor", g.armColor);
      u3v("uNebulaColor", g.nebulaColor);
      u1f("uArms", g.arms);
      u1f("uTwist", g.twist);
    } else {
      const w = this.selectedWorld;
      const wIdx = WORLDS.findIndex((x) => x.id === w.id);
      const pal = w.palette;
      u1i("uWorldId", Math.max(0, wIdx));
      u1f("uSunAngle", this.sunAngle);
      u1f("uAltitudeKm", this.altitudeKm);
      u3v("uOceanDeep", pal.oceanDeep);
      u3v("uOceanShallow", pal.oceanShallow);
      u3v("uLandLow", pal.landLow);
      u3v("uLandHigh", pal.landHigh);
      u3v("uIceColor", pal.ice);
      u3v("uCloudColor", pal.cloud);
      u3v("uAtmoColor", pal.atmoLimb);
      u3v("uAtmoZenith", pal.atmoZenith);
      u3v("uAtmoHorizon", pal.atmoHorizon);
      u3v("uStarColor", pal.starGlow);
      u3v("uAuroraColor", pal.aurora);
      u1f("uHasRings", w.hasRings ? 1.0 : 0.0);
      u1f("uHasCityLights", w.hasCityLights ? 1.0 : 0.0);
      u1f("uHasAurora", w.hasAurora ? 1.0 : 0.0);
      u1f("uHasMagma", w.hasMagma ? 1.0 : 0.0);
      u1f("uIsGasGiant", w.isGasGiant ? 1.0 : 0.0);
      u1f("uSeaLevel", w.id === "aurelia-9b" ? 0.56 : 0.49);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // Export native 1920x1080 Full HD GPU render with embedded Adem AYGÜN PNG tEXt provenance
  async exportFullHD() {
    const prevW = this.canvas.width;
    const prevH = this.canvas.height;
    this.canvas.width = 1920;
    this.canvas.height = 1080;
    this.gl.viewport(0, 0, 1920, 1080);
    this.renderGL();

    const outCanvas = document.createElement("canvas");
    outCanvas.width = 1920;
    outCanvas.height = 1080;
    const octx = outCanvas.getContext("2d");
    octx.drawImage(this.canvas, 0, 0, 1920, 1080);

    // Subtle NASA astronomical corner plate
    const subject = this.mode === "universe" ? this.selectedGalaxy.name : this.selectedWorld.name;
    octx.font = "600 15px ui-monospace, monospace";
    octx.fillStyle = "rgba(225, 240, 255, 0.58)";
    octx.textAlign = "right";
    octx.fillText(
      `COSMOS LEGACY v2.0 • ${subject.toUpperCase()} (${this.mode.toUpperCase()}) • 1920×1080 WEBGL2 • A. AYGÜN`,
      1884, 1052
    );

    // Restore live viewport
    this.canvas.width = prevW;
    this.canvas.height = prevH;
    this.gl.viewport(0, 0, prevW, prevH);
    this.renderGL();

    const blob = await new Promise((res) => outCanvas.toBlob(res, "image/png"));
    const raw = new Uint8Array(await blob.arrayBuffer());
    const stamped = injectPngTextChunk(
      injectPngTextChunk(raw, "Author", "Adem AYGÜN (@timetraveler2099)"),
      "Provenance",
      `${decodeProvenance()} | WebGL2 Seed 0x${COSMIC_SEED.toString(16).toUpperCase()}`
    );
    const url = URL.createObjectURL(new Blob([stamped], { type: "image/png" }));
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
        this.altitudeKm = Math.max(0.4, this.altitudeKm - dt * 5.2);
        if (this.altitudeKm <= 0.45) this.autoDescent = false;
        this.onTelemetryUpdate?.();
      }

      this.renderGL();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}

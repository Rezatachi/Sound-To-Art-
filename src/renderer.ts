import type { FrameState, Renderer } from "./types";
import { colorFor } from "./color";
import { Lissajous } from "./scenes/lissajous";
import { SinusoidField } from "./scenes/sinefield";
import { PauricStyleFlow } from "./scenes/pauric_style_flow";

const sceneRegistry = {
  lissajous: new Lissajous(),
  sinefield: new SinusoidField(),
  "pauric-style-flow":    new PauricStyleFlow(),
} as const;

const TAU = Math.PI * 2;

function clearWithFade(ctx: CanvasRenderingContext2D, s: FrameState) {
  // gentle motion blur instead of wiping to black
  const base = 0.12 - s.amp * 0.08; // louder -> less clearing (longer trails)
  const strength = Math.max(0, Math.min(1, s.fadeStrength));
  const alpha = Math.max(0.02, base * (0.3 + strength * 0.7));
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.fillRect(0, 0, s.width, s.height);
}

// --- Lissajous: x=sin(a t + δ), y=sin(b t)
function renderLissajous(ctx: CanvasRenderingContext2D, s: FrameState) {
  const cx = s.width / 2, cy = s.height / 2;
  const scale = Math.min(s.width, s.height) * (0.38 + s.amp * 0.25);

  // derive integer-ish ratio from hz (stable even at 0hz)
  const base = Math.max(1, Math.round((s.hz || 120) / 60)); // ~1..10
  const a = base;
  const b = base + 1 + Math.round(s.amp * 3);               // vary with amp
  const delta = (s.t * 0.6) % TAU;

  ctx.lineWidth = Math.max(1, 1.5 + s.amp * 2);
  ctx.strokeStyle = colorFor(s.hz, s.amp, s.t, s.palette);
  ctx.beginPath();

  const steps = 1200;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps * TAU * Math.max(a, b); // full pattern
    const x = cx + scale * Math.sin(a * t + delta);
    const y = cy + scale * Math.sin(b * t);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

// --- Harmonograph-like: damped product of sines
function renderHarmonograph(ctx: CanvasRenderingContext2D, s: FrameState) {
  const cx = s.width / 2, cy = s.height / 2;
  const scale = Math.min(s.width, s.height) * (0.42 + s.amp * 0.22);

  // two frequencies from voice; small detune feels alive
  const f1 = (s.hz || 110) * 0.5;
  const f2 = f1 * (1.002 + s.amp * 0.03);
  const d1 = 0.8 + s.amp * 0.6;
  const d2 = 0.6 + s.amp * 0.6;

  ctx.lineWidth = Math.max(1, 1.3 + s.amp * 1.7);
  ctx.strokeStyle = colorFor(s.hz, s.amp, s.t, s.palette);
  ctx.beginPath();

  const tMax = 8;                  // seconds trail
  const segs = 1500;
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const t = s.t + u * tMax;

    const x = Math.sin(TAU * f1 * t) * Math.exp(-d1 * u);
    const y = Math.sin(TAU * f2 * t + Math.PI/2) * Math.exp(-d2 * u);

    const px = cx + scale * x;
    const py = cy + scale * y;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}

// --- Wave Ribbons: horizontal ribbons modulated by spectrum-ish wobble
function renderWaveRibbons(ctx: CanvasRenderingContext2D, s: FrameState) {
  const rows = 18;
  const margin = 24;
  const innerH = s.height - margin*2;
  const rowH = innerH / rows;
  const baseFreq = (s.hz || 140) / 140; // ~1 near speech
  const speed = 0.6 + s.amp * 1.2;

  for (let r = 0; r < rows; r++) {
    const y = margin + r * rowH + rowH * 0.5;

    ctx.beginPath();
    const ampPx = rowH * (0.15 + s.amp * 0.45);
    const k = baseFreq * (1 + r * 0.03);         // slight row detune

    for (let x = 0; x <= s.width; x += 6) {
      const phase = (x / s.width) * TAU * (1.5 + k * 3) + s.t * speed;
      const wobble = Math.sin(phase) * Math.cos(phase * 0.7);
      const yy = y + ampPx * wobble;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }

    ctx.strokeStyle = colorFor(s.hz + r * 3, s.amp * 0.9, s.t + r * 0.1, s.palette);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export const renderer: Renderer = {
  render(ctx, s) {
    const scene = (sceneRegistry as any)[s.mode];
    if (scene && s.audio) {
      scene.update(s.audio, s.dt);
      scene.render(ctx, s.width, s.height);
      return; // don't overdraw with legacy renderer
    }
    // Apply fade/clear without camera transform (full viewport)
    if (s.clearNow) {
      ctx.clearRect(0, 0, s.width, s.height);
    } else {
      clearWithFade(ctx, s);
    }

    // Apply camera transform only for drawing content
    ctx.save();
    ctx.translate(s.camera.x, s.camera.y);
    ctx.scale(s.camera.s, s.camera.s);
    ctx.translate(-s.width / 2, -s.height / 2);

    switch (s.mode) {
      case "lissajous":    renderLissajous(ctx, s); break;
      case "harmonograph": renderHarmonograph(ctx, s); break;
      case "wave-ribbons": renderWaveRibbons(ctx, s); break;
    }

    ctx.restore();
  }
};

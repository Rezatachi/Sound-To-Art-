import type { Scene, AudioFeatureFrame } from "../types";

export class Lissajous implements Scene {
  name = "Lissajous";
  private phaseX = 0;
  private phaseY = 0;
  private amp = 0;
  private hue = 260;

  update(a: AudioFeatureFrame, dt: number) {
    const f = Math.max(60, Math.min(800, a.dominantHz || 120));
    const detune = 1 + (a.centroid01 - 0.5) * 0.3;
    this.phaseX += (f * dt) * Math.PI * 2 * 0.001;
    this.phaseY += (f * detune * dt) * Math.PI * 2 * 0.001;
    const tau = Math.PI * 2;
    this.phaseX %= tau; this.phaseY %= tau;
    this.amp = a.rms;
    this.hue = 200 + a.centroid01 * 160;
  }

  render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.fillStyle = "rgba(11,11,11,0.08)";
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * (0.35 + this.amp * 0.25);
    ctx.lineWidth = 1 + this.amp * 8;
    ctx.strokeStyle = `hsl(${this.hue}, 70%, ${40 + this.amp * 30}%)`;

    const a = this.phaseX, b = this.phaseY;
    const steps = 1000;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = cx + R * Math.sin(1 * (t * Math.PI * 2) + a);
      const y = cy + R * Math.sin(2 * (t * Math.PI * 2) + b);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

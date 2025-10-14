import type { Scene, AudioFeatureFrame } from "../types";

export class SinusoidField implements Scene {
  name = "Sinusoid Field";
  private t = 0;
  private amp = 0;
  private hue = 220;
  private hz = 120;

  update(a: AudioFeatureFrame, dt: number) {
    this.t += dt * (0.5 + a.centroid01);
    this.amp = a.rms;
    this.hue = 180 + a.centroid01 * 180;
    this.hz = a.dominantHz || 120;
  }

  render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.fillStyle = "rgba(11,11,11,0.12)";
    ctx.fillRect(0, 0, w, h);

    const rows = 16;
    for (let r = 0; r < rows; r++) {
      const y = ((r + 0.5) / rows) * h;
      const a = this.amp * (0.3 + r / rows * 0.7);
      const freq = 0.5 + r * 0.15 + this.hz / 800;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const k = (x / w) * Math.PI * 2 * freq;
        const yy = y + Math.sin(k + this.t) * (20 + a * 120);
        x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
      }
      ctx.lineWidth = 1 + a * 4;
      ctx.strokeStyle = `hsl(${this.hue}, 70%, ${45 + a * 30}%)`;
      ctx.stroke();
    }
  }
}

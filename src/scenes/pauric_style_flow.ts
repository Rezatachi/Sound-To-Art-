import type { Scene, AudioFeatureFrame } from "../types";
import { multiband, spectralFlux } from "../utils/audio-features";

export class PauricStyleFlow implements Scene {
  name = "Pauric-Style Flow";
  private t = 0;
  private prevBins?: Float32Array;  
  private flux = 0;
  private low = 0; private mid = 0; private high = 0;
  private fb?: OffscreenCanvas;
  private fbCtx?: OffscreenCanvasRenderingContext2D;

  update(a: AudioFeatureFrame, dt: number) {
    this.t += dt;
    [this.low, this.mid, this.high] = multiband(a.bins);
    this.flux = spectralFlux(this.prevBins, a.bins);
    this.prevBins = a.bins.slice();
    const k = 0.9; this.low*=k; this.mid*=k; this.high*=k;
  }

  render(ctx: CanvasRenderingContext2D, w: number, h: number) {
    if (!this.fb || this.fb.width !== w || this.fb.height !== h) {
      this.fb = new OffscreenCanvas(w, h);
      this.fbCtx = this.fb.getContext("2d")!;
      this.fbCtx.fillStyle = "black"; this.fbCtx.fillRect(0,0,w,h);
    }

    // fade
    this.fbCtx!.globalCompositeOperation = "source-over";
    this.fbCtx!.fillStyle = `rgba(0,0,0,${0.12 + this.low*0.08})`;
    this.fbCtx!.fillRect(0,0,w,h);

    // lattice
    const rows = 18, cols = 10;
    const phase = this.t * (0.6 + this.mid * 2.0);
    const amp = 10 + this.mid * 90;
    this.fbCtx!.lineWidth = 1 + Math.max(0.5, this.high * 5);
    this.fbCtx!.strokeStyle = `hsl(${200 + this.high*150},70%,${45 + this.low*30}%)`;
    for (let r=0; r<rows; r++) {
      const y = (r+0.5) * (h/rows);
      this.fbCtx!.beginPath();
      for (let c=0; c<=cols; c++) {
        const x = (c/cols)*w;
        const bend = Math.sin((x*0.01) + phase + r*0.25) * amp * (r/rows);
        const yy = y + bend;
        c===0 ? this.fbCtx!.moveTo(x,yy) : this.fbCtx!.lineTo(x,yy);
      }
      this.fbCtx!.stroke();
    }

    // strobe stripes
    const strobe = Math.min(1, this.high*3 + this.flux*8);
    if (strobe > 0.12) {
      this.fbCtx!.globalCompositeOperation = "lighter";
      this.fbCtx!.fillStyle = `rgba(255,255,255,${0.05 + strobe*0.12})`;
      for (let i=0;i<6;i++){
        const y = ((i+0.5)/6)*h + Math.sin(this.t*1.2+i)*15;
        this.fbCtx!.fillRect(0, y-2 - this.mid*4, w, 4 + this.mid*8);
      }
      this.fbCtx!.globalCompositeOperation = "source-over";
    }

    // rotating hex outline
    const hue = 180 + Math.min(1, this.high*2) * 120;
    const rot = (this.t*0.4) + (this.mid*0.6);
    this.fbCtx!.save();
    this.fbCtx!.translate(w/2,h/2); this.fbCtx!.rotate(rot);
    this.fbCtx!.strokeStyle = `hsla(${hue},80%,60%,${0.25 + this.low*0.35})`;
    this.fbCtx!.lineWidth = 0.8 + this.low*6;
    const s = Math.min(w,h)*(0.18 + 0.15*Math.sin(this.t*0.8));
    this.fbCtx!.beginPath();
    for (let i=0;i<6;i++) {
      const a = (i/6)*Math.PI*2;
      const x = Math.cos(a)*s*(1+this.high*0.7);
      const y = Math.sin(a)*s*(1+this.mid*0.5);
      i===0 ? this.fbCtx!.moveTo(x,y) : this.fbCtx!.lineTo(x,y);
    }
    this.fbCtx!.closePath(); this.fbCtx!.stroke();
    this.fbCtx!.restore();

    // composite to screen
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = "black"; ctx.fillRect(0,0,w,h);
    const dx = Math.sin(this.t*0.2)*2, dy = Math.cos(this.t*0.2)*2;
    ctx.drawImage(this.fb!, dx, dy);

    if (this.flux > 0.025) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.25, this.flux*6)})`;
      ctx.fillRect(0,0,w,h);
    }
  }
}

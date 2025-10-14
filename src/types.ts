export type AudioFeatureFrame = {
    /** Root-mean-square amplitude, typically ~0..0.7 for mic speech */
    rms: number;
    /** Dominant frequency in Hz (rough, bin max of the FFT) */
    dominantHz: number;
    /** Centroid proxy 0..1 (weighted average bin index / N) */
    centroid01: number;

    /** FFT bins */
    bins: Float32Array;
    time: Float32Array;
  };
  export type AudioFrame = AudioFeatureFrame;

  export interface Scene {
    name: string;
    update(a: AudioFeatureFrame, dt: number): void;
    render(ctx: CanvasRenderingContext2D, w: number, h: number): void;
  }
  
  export type Camera = { x: number; y: number; s: number };

  export type RenderMode = "lissajous" | "harmonograph" | "wave-ribbons" | "sinefield" | "pauric-style-flow";
export type Palette = "neon" | "pastel" | "mono" | "complementary" | "triadic";

export interface FrameState {
  t: number;              // seconds since start
  dt: number;             // delta seconds
  hz: number;             // detected pitch (0 if none)
  amp: number;            // 0..1 normalized amplitude
  width: number;
  height: number;
  mode: RenderMode;
  palette: Palette;
  clearNow?: boolean;     // when true, perform a hard clear this frame
  sensitivity: number;    // 0.5..2 scale for amplitude responsiveness
  fadeStrength: number;   // 0..1 controls fade speed (1 = fast fade)
  camera: Camera;         // pan (x,y) and zoom (s) state
  audio?: AudioFeatureFrame;   // + add
}



export interface Renderer {
  render(ctx: CanvasRenderingContext2D, s: FrameState): void;
}

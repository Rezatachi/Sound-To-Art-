import type { AudioFeatureFrame } from "./types";

/** Utility: map FFT bin index to Hz */
function hzOfBin(i: number, sampleRate: number, fftSize: number) {
  return (i * sampleRate) / fftSize;
}

/** Simple one-pole smoother (exponential moving average) */
function smooth(prev: number, next: number, alpha: number) {
  return prev + (next - prev) * alpha;
}

export function rmsOf(time: Float32Array) {
  let s = 0;
  for (let i = 0; i < time.length; i++) s += time[i] * time[i];
  return Math.sqrt(s / time.length);
}

export function dominantHz(bins: Float32Array, sampleRate: number, fftSize: number) {
  let maxI = 0, maxV = -Infinity;
  for (let i = 1; i < bins.length; i++) if (bins[i] > maxV) { maxV = bins[i]; maxI = i; }
  const binHz = sampleRate / fftSize;
  return maxI * binHz;
}

export function spectralCentroid(bins: Float32Array, sampleRate: number, fftSize: number) {
  let num = 0, den = 0;
  const binHz = sampleRate / fftSize;
  for (let i = 0; i < bins.length; i++) {
    const f = i * binHz, mag = Math.max(0, bins[i]);
    num += f * mag; den += mag;
  }
  const c = den > 0 ? num / den : 0;
  return Math.min(1, c / 4000); // normalize for voice band
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private srcNode: MediaStreamAudioSourceNode | null = null;
  private stream: MediaStream | null = null;

  private freqData?: Uint8Array;
  private timeData?: Uint8Array;

  // smoothed state so visuals feel musical (not jittery)
  private ampSmooth = 0;
  private freqSmooth = 200;

  // configuration knobs for Phase 0
  fftSize = 1024; // try 2048 later for more resolution
  smoothingTimeConstant = 0.8; // analyser smoothing

  get running() { return !!this.analyser; }

  async start() {
    if (this.running) return;

    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.srcNode = this.ctx.createMediaStreamSource(this.stream);

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = this.fftSize;
    this.analyser.smoothingTimeConstant = this.smoothingTimeConstant;

    this.srcNode.connect(this.analyser);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.fftSize);
  }

  async stop() {
    if (!this.ctx) return;
    this.stream?.getTracks().forEach((t) => t.stop());
    await this.ctx.close();

    this.ctx = null;
    this.analyser = null;
    this.srcNode = null;
    this.stream = null;
    this.freqData = undefined;
    this.timeData = undefined;
  }

  /** Read one analysis frame; returns undefined if engine not running */
  sample(noiseGate01: number): AudioFeatureFrame | undefined {
    if (!this.analyser || !this.freqData || !this.timeData || !this.ctx) return;

    // Pull time & frequency data
    this.analyser.getByteFrequencyData(this.freqData as any);
    this.analyser.getByteTimeDomainData(this.timeData as any);

    // Amplitude (RMS)
    let sum = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = (this.timeData[i] - 128) / 128; // convert 0..255 → -1..1
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.timeData.length);
    this.ampSmooth = smooth(this.ampSmooth, rms, 0.15);
    const ampNorm = Math.min(1, this.ampSmooth * 3.0); // a touch of gain

    // Convert raw buffers to Float32Arrays that visuals can use
    const binsF = new Float32Array(this.freqData.length);
    for (let i = 0; i < this.freqData.length; i++) binsF[i] = this.freqData[i] / 255; // 0..1

    const timeF = new Float32Array(this.timeData.length);
    for (let i = 0; i < this.timeData.length; i++) timeF[i] = (this.timeData[i] - 128) / 128; // -1..1

    // Noise gate — still return arrays so scenes can fade gracefully
    if (ampNorm < noiseGate01) {
      return {
        rms: ampNorm,
        dominantHz: 0,
        centroid01: 0,
        bins: binsF,
        time: timeF,
      };
    }

    // Dominant frequency (smoothed)
    let maxV = 0, maxI = 0;
    for (let i = 0; i < this.freqData.length; i++) {
      const v = this.freqData[i];
      if (v > maxV) { maxV = v; maxI = i; }
    }
    const domHz = hzOfBin(maxI, this.ctx.sampleRate, this.analyser.fftSize);
    this.freqSmooth = smooth(this.freqSmooth, domHz || 200, 0.08);

    // Spectral centroid (0..1 over bin index range)
    let wsum = 0, asum = 0;
    for (let i = 0; i < this.freqData.length; i++) { const w = this.freqData[i]; wsum += w * i; asum += w; }
    const centroidIdx = asum > 0 ? wsum / asum : 0;
    const centroid01 = centroidIdx / this.freqData.length;

    return {
      rms: ampNorm,
      dominantHz: this.freqSmooth,
      centroid01,
      bins: binsF,
      time: timeF,
    };
  }
}

// --- NEW: export a singleton + a small adapter for scenes ---

export const engine = new AudioEngine();

/** Adapter to the scene-friendly shape */
export function getAudioFrame(noiseGate01 = 0): {
  rms: number; hz: number; centroid: number; bins: Float32Array; time: Float32Array;
} | undefined {
  const f = engine.sample(noiseGate01);
  if (!f) return;
  return {
    rms: f.rms,
    hz: f.dominantHz || 0,
    centroid: f.centroid01 || 0,
    bins: f.bins,
    time: f.time,
  };
}


export function getSceneAudioFrame(engine: AudioEngine, noiseGate01 = 0) {
  const f = engine.sample(noiseGate01);
  if (!f) return;

  return ({
    rms: f.rms, hz: f.dominantHz || 0, centroid: f.centroid01 || 0, bins: f.bins, time: f.time
  } as unknown) as import("./types").AudioFrame;
  
}


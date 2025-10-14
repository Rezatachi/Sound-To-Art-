import type { AudioFeatureFrame } from "./types";

/** Utility: map FFT bin index to Hz */
function hzOfBin(i: number, sampleRate: number, fftSize: number) {
    return (i * sampleRate) / fftSize;
    }

/** Simple one-pole smoother (exponential moving average) */
function smooth(prev: number, next: number, alpha: number) {
    return prev + (next - prev) * alpha;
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

  /** True once mic + analyser are set up */
  get running() { return !!this.analyser; }

  /** Start mic capture and create an analyser node */
  async start() {
    if (this.running) return;

    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
    } catch (err) {
      console.error("Microphone access denied or unavailable:", err);
      throw new Error("Could not access microphone. Please grant permission and try again.");
    }

    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    this.srcNode = this.ctx.createMediaStreamSource(this.stream);

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = this.fftSize;
    this.analyser.smoothingTimeConstant = this.smoothingTimeConstant;

    this.srcNode.connect(this.analyser);
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.fftSize);
  }

  /** Stop mic and free resources */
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

    // keep smoothed values so UI doesn’t jump when restarting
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

    // Noise gate — bail if below threshold
    if (ampNorm < noiseGate01) {
      return {
        rms: ampNorm,
        dominantHz: 0,
        centroid01: 0,
      };
    }

    // Dominant frequency: the bin with max magnitude (rough)
    let maxV = 0;
    let maxI = 0;
    for (let i = 0; i < this.freqData.length; i++) {
      const v = this.freqData[i];
      if (v > maxV) {
        maxV = v;
        maxI = i;
      }
    }
    const domHz = hzOfBin(maxI, this.ctx.sampleRate, this.analyser.fftSize);
    this.freqSmooth = smooth(this.freqSmooth, domHz || 200, 0.08);

    // Centroid proxy: weighted average bin index normalized to 0..1
    let wsum = 0;
    let asum = 0;
    for (let i = 0; i < this.freqData.length; i++) {
      const w = this.freqData[i];
      wsum += w * i;
      asum += w;
    }
    const centroidIdx = asum > 0 ? wsum / asum : 0;
    const centroid01 = centroidIdx / this.freqData.length; // 0..1

    return {
      rms: ampNorm,
      dominantHz: this.freqSmooth,
      centroid01,
    };
  }
}
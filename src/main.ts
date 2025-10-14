import { renderer } from "./renderer";
import { setupUI } from "./ui";
import { AudioEngine } from "./audio";
import { CameraController } from "./camera";
import type { RenderMode, Palette, FrameState } from "./types";

const canvas = document.getElementById("canvas") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
function resize() { canvas.width = innerWidth; canvas.height = innerHeight; }
addEventListener("resize", resize); resize();

// Initialize camera controller for pan/zoom
const cameraController = new CameraController(canvas);

// UI readouts
const pillAmpValue = document.getElementById("pill-amp-value") as HTMLSpanElement;
const pillHzValue  = document.getElementById("pill-hz-value") as HTMLSpanElement;

// app state
let running = false;
const audio = new AudioEngine();
let mode: RenderMode = "lissajous";
let palette: Palette = "neon";
let noiseGate = 0.08; // 8% matches your default UI
let sensitivity = 1.0;  // scales amplitude response
let fadeStrength = 0.6; // 0..1
let last = performance.now() / 1000;
let needsClear = false;

setupUI({
  onStart: async () => {
    try {
      await audio.start();
      running = true;
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to start microphone");
      // Reset UI state if start failed
      const btnStart = document.getElementById("btn-start") as HTMLButtonElement;
      const btnStop = document.getElementById("btn-stop") as HTMLButtonElement;
      const btnSave = document.getElementById("btn-save") as HTMLButtonElement;
      btnStart.disabled = false;
      btnStop.disabled = true;
      btnSave.disabled = true;
      btnStart.textContent = "Start Mic";
    }
  },
  onStop:  () => { running = false; audio.stop(); },
  onSave:  () => {
    const a = document.createElement("a");
    a.download = `sound-to-art_${new Date().toISOString().replace(/[:.]/g,"-")}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  },
  onClear: () => {
    // immediate clear so it works even when not running
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // reset smoothers so the next frame starts fresh
    smoothAmp = 0;
    smoothHz = 0;
    // also request a one-frame clear in render path when running
    needsClear = true;
  },
  setNoiseGate: (v) => (noiseGate = v),
  setMode: (m) => (mode = m),
  setPalette: (p) => (palette = p),
  setSensitivity: (v) => (sensitivity = v),
  setFadeStrength: (v) => (fadeStrength = v),
  onCameraToggle: () => {
    cameraController.enabled = !cameraController.enabled;
    return cameraController.enabled;
  }
});

// simple EMA smoothers so visuals are steady
let smoothHz = 0;
let smoothAmp = 0;
const hzAlpha = 0.18;
const ampAlpha = 0.35;

// Pull a single audio frame from the engine (returns zeros if engine gated/idle)
function getLiveAudio(): { hz: number; amp: number } {
  const frame = audio.sample(noiseGate);
  if (!frame) return { hz: 0, amp: 0 };
  return { hz: frame.dominantHz, amp: frame.rms };
}

function frame(tNow: number) {
  requestAnimationFrame(frame);
  const t = tNow / 1000;
  const dt = Math.min(0.05, t - last);
  last = t;

  if (!running) return;

  const { hz, amp } = getLiveAudio();
  const gatedAmp = amp < noiseGate ? 0 : amp;
  const responsiveAmp = Math.min(1, gatedAmp * sensitivity);

  // smooth
  smoothAmp = smoothAmp + ampAlpha * (responsiveAmp - smoothAmp);
  smoothHz  = hz > 0 ? (smoothHz + hzAlpha * (hz - smoothHz)) : smoothHz * 0.99;

  // update UI readouts
  if (pillAmpValue) pillAmpValue.textContent = smoothAmp.toFixed(2);
  if (pillHzValue)  pillHzValue.textContent  = smoothAmp > 0 ? Math.round(smoothHz).toString() : "0";

  const s: FrameState = {
    t, dt,
    hz: smoothAmp > 0 ? smoothHz : 0, // zero hz if silent
    amp: smoothAmp,
    width: canvas.width,
    height: canvas.height,
    mode,
    palette,
    clearNow: needsClear,
    sensitivity,
    fadeStrength,
    camera: cameraController.cam
  };

  renderer.render(ctx, s);

  // consume one-frame clear
  needsClear = false;
}
requestAnimationFrame(frame);

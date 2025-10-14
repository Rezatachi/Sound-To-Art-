import type { RenderMode, Palette } from "./types";

export function setupUI({
  onStart, onStop, onSave, onClear, setNoiseGate, setMode, setPalette, setSensitivity, setFadeStrength, onCameraToggle
}: {
  onStart: () => void | Promise<void>;
  onStop: () => void;
  onSave: () => void;
  onClear: () => void;
  setNoiseGate: (v: number) => void;
  setMode: (m: RenderMode) => void;
  setPalette: (p: Palette) => void;
  setSensitivity: (v: number) => void;
  setFadeStrength: (v: number) => void;
  onCameraToggle: () => boolean;
}) {
  const btnStart = document.getElementById("btn-start") as HTMLButtonElement;
  const btnStop  = document.getElementById("btn-stop") as HTMLButtonElement;
  const btnSave  = document.getElementById("btn-save") as HTMLButtonElement;
  const btnClear = document.getElementById("btn-clear") as HTMLButtonElement;
  const btnCamera = document.getElementById("btn-camera") as HTMLButtonElement;
  const noise    = document.getElementById("noise") as HTMLInputElement;
  const noiseVal = document.getElementById("noise-value")!;
  const sens     = document.getElementById("sensitivity") as HTMLInputElement;
  const sensVal  = document.getElementById("sens-value")!;
  const fade     = document.getElementById("fade") as HTMLInputElement;
  const fadeVal  = document.getElementById("fade-value")!;
  const modeSel  = document.getElementById("mode") as HTMLSelectElement;
  const palSel   = document.getElementById("palette") as HTMLSelectElement;

  btnStart.onclick = () => { onStart(); btnStart.disabled = true; btnStop.disabled = false; btnSave.disabled = false; btnStart.textContent = "Listening…"; };
  btnStop.onclick  = () => { onStop(); btnStart.disabled = false; btnStop.disabled = true; btnStart.textContent = "Start Mic"; };
  btnSave.onclick  = onSave;
  btnClear.onclick = onClear;
  btnCamera.onclick = () => {
    const enabled = onCameraToggle();
    btnCamera.classList.toggle("active", enabled);
  };

  noise.oninput = () => { noiseVal.textContent = noise.value + '%'; setNoiseGate(noise.valueAsNumber / 100); };
  sens.oninput  = () => { sensVal.textContent  = (sens.valueAsNumber / 100).toFixed(2) + '×'; setSensitivity(sens.valueAsNumber / 100); };
  fade.oninput  = () => { fadeVal.textContent  = (fade.valueAsNumber / 100).toFixed(2); setFadeStrength(fade.valueAsNumber / 100); };

  modeSel.onchange = () => setMode(modeSel.value as RenderMode);
  palSel.onchange  = () => setPalette(palSel.value as Palette);

  // initialize sliders and displays
  noise.dispatchEvent(new Event('input'));
  sens.dispatchEvent(new Event('input'));
  fade.dispatchEvent(new Event('input'));
}

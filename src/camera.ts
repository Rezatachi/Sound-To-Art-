import type { Camera } from "./types";

export class CameraController {
    cam: Camera = { x: window.innerWidth / 2, y: window.innerHeight / 2, s: 1 };
    private dragging = false;
    private lastX = 0;
    private lastY = 0;
    private _enabled = false;

    constructor(canvas: HTMLCanvasElement) {
      // pan with mouse drag
      canvas.addEventListener("mousedown", (e) => {
        if (!this._enabled) return;
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      window.addEventListener("mouseup", () => (this.dragging = false));
      window.addEventListener("mousemove", (e) => {
        if (!this._enabled || !this.dragging) return;
        this.cam.x += e.clientX - this.lastX;
        this.cam.y += e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });

      // zoom with wheel (scale around screen center for simplicity)
      canvas.addEventListener(
        "wheel",
        (e) => {
          if (!this._enabled) return;
          const k = Math.exp(-e.deltaY * 0.001);
          this.cam.s *= k;
        },
        { passive: true }
      );

      // update camera position and zoom proportionally on window resize
      let lastWidth = window.innerWidth;
      let lastHeight = window.innerHeight;
      let lastMinDimension = Math.min(lastWidth, lastHeight);

      window.addEventListener("resize", () => {
        const newWidth = window.innerWidth;
        const newHeight = window.innerHeight;
        const newMinDimension = Math.min(newWidth, newHeight);

        // scale camera position and zoom proportionally to new window size
        this.cam.x = (this.cam.x / lastWidth) * newWidth;
        this.cam.y = (this.cam.y / lastHeight) * newHeight;
        this.cam.s *= (newMinDimension / lastMinDimension);

        lastWidth = newWidth;
        lastHeight = newHeight;
        lastMinDimension = newMinDimension;
      });
    }

    get enabled(): boolean {
      return this._enabled;
    }

    set enabled(value: boolean) {
      this._enabled = value;
      // reset dragging state when disabled
      if (!value) {
        this.dragging = false;
      }
    }
  }
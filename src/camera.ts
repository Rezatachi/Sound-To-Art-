import type { Camera } from "./types";

export class CameraController {
    cam: Camera = { x: window.innerWidth / 2, y: window.innerHeight / 2, s: 1 };
    private dragging = false;
    private lastX = 0;
    private lastY = 0;
  
    constructor(canvas: HTMLCanvasElement) {
      // Pan with mouse drag
      canvas.addEventListener("mousedown", (e) => {
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
      window.addEventListener("mouseup", () => (this.dragging = false));
      window.addEventListener("mousemove", (e) => {
        if (!this.dragging) return;
        this.cam.x += e.clientX - this.lastX;
        this.cam.y += e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      });
  
      // Zoom with wheel (scale around screen center for simplicity)
      canvas.addEventListener(
        "wheel",
        (e) => {
          const k = Math.exp(-e.deltaY * 0.001);
          this.cam.s *= k;
        },
        { passive: true }
      );
    }
  }
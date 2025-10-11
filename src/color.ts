import type { Palette } from "./types";

// map hz → hue smoothly, amp → sat/light without ever washing to white
export function colorFor(hz: number, amp: number, t: number, palette: Palette): string {
  const baseHue = (hz ? (hz * 0.35) % 360 : (t * 20) % 360);

  if (palette === "mono") {
    const l = 40 + Math.min(50, amp * 50);
    return `hsl(0 0% ${l}%)`;
  }

  if (palette === "pastel") {
    const h = baseHue;
    const s = 45 + amp * 20;  // softer
    const l = 65 + amp * 10;
    return `hsl(${h} ${s}% ${l}%)`;
  }

  // neon (default)
  if (palette === "neon") {
    const h = baseHue;
    const s = 80 + amp * 20;    // 80..100
    const l = 50;               // keep mid lightness for punch
    return `hsl(${h} ${s}% ${l}%)`;
  }

  // complementary: hue + 180°, alternate per stroke time
  if (palette === "complementary") {
    const flip = Math.floor(t * 1.2) % 2 === 0 ? 0 : 180;
    const h = (baseHue + flip) % 360;
    const s = 70 + amp * 20;
    const l = 52 - amp * 6;
    return `hsl(${h} ${s}% ${l}%)`;
  }

  // triadic: cycle through three triad hues over time
  if (palette === "triadic") {
    const idx = Math.floor(t * 0.8) % 3; // slow cycle
    const triad = [0, 120, 240][idx];
    const h = (baseHue + triad) % 360;
    const s = 65 + amp * 25;
    const l = 54;
    return `hsl(${h} ${s}% ${l}%)`;
  }

  // fallback
  return `hsl(${baseHue} 80% 50%)`;
}

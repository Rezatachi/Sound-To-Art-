export function multiband(bins: Float32Array, splits = [0.15, 0.45, 1]) {
    const n = bins.length, cuts = [Math.floor(n*splits[0]), Math.floor(n*splits[1]), n];
    const out:number[] = []; let s=0, i0=0;
    for (const i1 of cuts) { s = 0; for (let i=i0;i<i1;i++) s += Math.max(0,bins[i]); out.push(s/(i1-i0)); i0=i1; }
    return out as [number,number,number]; // [low, mid, high]
  }
  
  export function spectralFlux(prev: Float32Array|undefined, cur: Float32Array) {
    if (!prev) return 0;
    let f=0; for (let i=0;i<cur.length;i++) { const d = cur[i] - prev[i]; if (d>0) f+=d; }
    return f/cur.length;
  }
  
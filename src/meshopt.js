// Load-time index work: triangle order for the GPU's vertex cache (Tipsify, Sander et al. 2007) and position-welded indices for depth-only passes.
export function cacheOrder(I, nv, K = 24) {
  const nt = I.length / 3, live = new Int32Array(nv), off = new Int32Array(nv + 1); for (let i = 0; i < I.length; i++) live[I[i]]++; for (let i = 0; i < nv; i++) off[i + 1] = off[i] + live[i];
  const adj = new Int32Array(I.length), fill = off.slice(0, nv); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) adj[fill[I[t * 3 + k]]++] = t;
  const time = new Int32Array(nv), done = new Uint8Array(nt), out = new Uint32Array(I.length), dead = []; let f = I[0], ts = K + 1, cur = 0, o = 0;
  while (f >= 0) { const cand = []; for (let a = off[f]; a < off[f + 1]; a++) { const t = adj[a]; if (done[t]) continue; done[t] = 1; for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; out[o++] = v; dead.push(v); cand.push(v); live[v]--; if (ts - time[v] > K) time[v] = ts++; } }
    let best = -1, bp = -1; for (const v of cand) if (live[v] > 0) { const p = ts - time[v] + 2 * live[v] <= K ? ts - time[v] : 0; if (p > bp) { bp = p; best = v; } }
    if (best < 0) { while (dead.length) { const v = dead.pop(); if (live[v] > 0) { best = v; break; } } if (dead.length > 1e6) dead.length = 0; } if (best < 0) { while (cur < nv && live[cur] <= 0) cur++; best = cur < nv ? cur : -1; } f = best; }
  return out;
}
/** Same surface with duplicated vertices merged: normals and UVs do not matter in a depth pass. keys: typed arrays compared bitwise per vertex. */
export function weld(I, nv, keys) {
  const S = 1 << Math.ceil(Math.log2(nv * 2)), tab = new Int32Array(S).fill(-1), map = new Uint32Array(nv), W = keys.map(([a, n]) => { const s = a.BYTES_PER_ELEMENT * n / 4; return [new Uint32Array(a.buffer, a.byteOffset, nv * s), s]; });
  for (let i = 0; i < nv; i++) { let h = 2166136261; for (const [a, s] of W) for (let k = 0; k < s; k++) { h = Math.imul(h ^ a[i * s + k], 16777619); h ^= h >>> 15; } h >>>= 0; h &= S - 1;
    for (;;) { const j = tab[h]; if (j < 0) { tab[h] = i; map[i] = i; break; } let same = true; for (const [a, s] of W) { for (let k = 0; k < s; k++) if (a[i * s + k] !== a[j * s + k]) { same = false; break; } if (!same) break; } if (same) { map[i] = j; break; } h = h + 1 & S - 1; } }
  const out = new Uint32Array(I.length); let o = 0; for (let t = 0; t < I.length; t += 3) { const a = map[I[t]], b = map[I[t + 1]], c = map[I[t + 2]]; if (a !== b && b !== c && a !== c) { out[o++] = a; out[o++] = b; out[o++] = c; } } return out.slice(0, o);
}

// Pure animation + skeleton maths (no three.js): shared by the browser and the node pose exporter.
export const NB = 19, LOOP = 12;            // bones, seconds per hand loop
export const POSE_ROWS = 256;               // rows in the baked pose table
const D = Math.PI / 180;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };
const qmul = (a, b) => [
  a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
  a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
const qaxis = (v, a) => { const s = Math.sin(a/2), l = Math.hypot(...v) || 1; return [v[0]/l*s, v[1]/l*s, v[2]/l*s, Math.cos(a/2)]; };
const qrot = (q, v) => { const [x,y,z,w]=q, tx=2*(y*v[2]-z*v[1]), ty=2*(z*v[0]-x*v[2]), tz=2*(x*v[1]-y*v[0]);
  return [v[0]+w*tx+y*tz-z*ty, v[1]+w*ty+z*tx-x*tz, v[2]+w*tz+x*ty-y*tx]; };

// Hold pose: a loose tripod pinch. Index and middle pads meet the thumb pad, ring and pinky curl on into the palm.
// close start, open start (loop phase), [MCP, PIP, DIP] flexion, spread correction, axial twist (degrees)
export const FINGERS = {   // c, dc: close start and length; o, do: open start and length (loop phase)
  pinky:  { c: .095, dc: .256, o: .668, do: .235, flex: [73.5, 67.9, 39.4], abd: -1.0, tw: 0, settle: .035 },
  ring:   { c: .142, dc: .240, o: .648, do: .225, flex: [51.4, 72.5, 35.8], abd: 7.5, tw: 0, settle: .030 },
  middle: { c: .196, dc: .215, o: .622, do: .215, flex: [45.3, 53.5, 34.6], abd: -0.5, tw: 0 },
  index:  { c: .240, dc: .225, o: .600, do: .205, flex: [33.6, 56.3, 36.5], abd: -5.5, tw: 4.6 },
};
// thumb: opp, flex, tw turn the metacarpal (kept under 50 degrees together); the rest is MCP and IP
export const THUMB = { c: .272, dc: .235, o: .580, do: .230, opp: 30.4, flex: 18.6, tw: 7.0, mcp: 27.8, abd3: 0.8, tw3: 17.7, ip: 16.5, over: 0 };
const bump = (a, b, x) => { x = (x - a) / (b - a); return x <= 0 || x >= 1 ? 0 : 64 * (x * (1 - x)) ** 3; };
const ease = (a, b, k, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return ss(0, 1, 1 - Math.pow(1 - x, k)); };   // k > 1: quick start, long soft landing
/** Finger curl 0..1. Closing: knuckle leads, tips trail by lag. Opening: a faster cascade that unrolls, tips trail three times as far. */
export function curl(name, p, lag = 0, back = lag * 2.6) {
  const f = name === 'thumb' ? THUMB : FINGERS[name], wrap = x => { const s = f.c - .03; return ((x - s) % 1 + 1) % 1 + s; };
  const q = wrap(p - lag), r = wrap(p - back), c1 = f.c + f.dc, o1 = f.o + f.do;
  let v = ease(f.c, c1, 1.35, q) * (1 - ease(f.o, o1, 1.6, r));
  if (f.settle) v += f.settle * bump(c1 - .055, c1 + .075, q);                       // a touch too far, then relax
  return v - (f.over ?? .035) * bump(o1 - .07, o1 + .10, r);                           // opens slightly past flat
}
// Fingers share tendons: a folded finger pulls the next one towards the thumb along by almost half, and the one after that a little. Closing runs little finger to thumb and opening
// runs back, so the pull always comes from the little finger's side. Nothing changes while the hand is flat (all 0) or closed (all 1).
const PULL = { ring: [['pinky', .45]], middle: [['ring', .36], ['pinky', .20]], index: [['middle', .42], ['ring', .16]], pinky: [] };
export const linked = (n, p, lag = 0, back = 0, k = 1) => { const c = curl(n, p, lag, back); let free = 1; for (const [m, g] of PULL[n]) free *= 1 - g * k * curl(m, p, lag, back); return c + (1 - c) * (1 - free); };
/** Dual quaternions (real.xyzw, dual.xyzw) per bone at loop phase p in [0,1). */
export function poseDQ(sk, p, out = new Float32Array(NB * 8), off = 0, tick = null) {   // tick: extra curl per finger, thumb first, 1 = a clear tick (a slide's own small move; none = no change)
  const B = sk.bones, W = 2 * Math.PI * p, osc = (k, o) => Math.sin(W * k + o);
  const loc = B.map(() => [0, 0, 0, 1]);
  const add = (i, axis, deg) => { loc[i] = qmul(qaxis(axis, deg * D), loc[i]); };
  // wrist: slow roll + a little flexion as the grasp closes
  const grasp = (curl('middle', p) + curl('ring', p)) / 2;
  add(0, [0, 1, 0], -8 * Math.cos(W) + 3 * osc(2, .6) + 1 * grasp);       // slight turn, palm stays readable
  add(0, [0, 0, 1], 1.6 * osc(1, 1.1));
  add(1, B[1].dir, -(4 * osc(1, -.5)) + 5 * grasp);
  add(1, B[1].axis, 7 * grasp + 2.0 * osc(1, 2.2) - 3);
  add(1, B[1].axis, -4.5 * bump(.09, .46, p) + 3 * bump(.60, .92, p));     // the wrist answers: it bends back a little as the fingers fold, and gives as they open
  // the hand never freezes: a slow drift, strongest while a pose is held. Wrist and the free fingers carry it; the three pinching digits only move together with the palm
  const rest = 1 - Math.min(1, 4 * grasp * (1 - grasp)), dr = (a, b, o) => Math.sin(W * a + o) * .62 + Math.sin(W * b + o * 1.7 + 1) * .38;
  add(1, B[1].axis, rest * 2.3 * dr(3, 5, .7)); add(1, B[1].palmar || [0, 0, 1], rest * 1.5 * dr(2, 5, 2.1)); add(1, B[1].dir, rest * 1.6 * dr(3, 4, 4.0));
  const hold = bump(THUMB.c + THUMB.dc - .04, THUMB.o + .05, p);        // the pinch presses in a little and lets go
  let b = 5;
  for (const n of ['index', 'middle', 'ring', 'pinky']) {
    const f = FINGERS[n], ph = b * .37, k0 = linked(n, p), k1 = linked(n, p, .012, .021, .9), k2 = linked(n, p, .026, .047, .7), i0 = 1 - Math.min(1, k0);
    // life: slow sway while open, plus a faint tremor that never fully stops
    const tr = .22 * osc(5, ph * 3) + .16 * osc(7, ph * 5), pr = b < 11 ? hold : .6 * hold;
    add(b,     B[b].palmar, f.abd * k0 + i0 * 1.3 * osc(2, ph));
    add(b,     B[b].axis, f.flex[0] * k0 + i0 * (2.4 * osc(1, ph) + .9 * osc(3, ph * 2) - 3) + pr * .3);
    add(b,     B[b].dir, f.tw * k0);
    const fr = b < 11 ? i0 : i0 + .4 * (1 - i0), pq = b < 11 ? ph * 2.1 : 4.6, sw = rest * fr * dr(3, 5, pq + 1.3); add(b, B[b].axis, 2.6 * sw); add(b + 1, B[b + 1].axis, 3.0 * rest * fr * dr(3, 5, pq + .8));   // ring and little finger go together, so they never rub; index and middle drift only while open
    add(b + 1, B[b + 1].axis, f.flex[1] * k1 + i0 * (2.4 * osc(1, ph + .6) + 3) + tr * i0 );
    add(b + 2, B[b + 2].axis, f.flex[2] * k2 + i0 * (1.8 * osc(1, ph + 1.1) + 2) - pr * 1.0);
    b += 3;
  }
  if (tick) for (let f = 0; f < 5; f++) { const k = tick[f]; if (k) (f ? [10, 17, 11] : [4, 9, 14]).forEach((g, i) => add(2 + 3 * f + i, B[2 + 3 * f + i].axis, g * k)); }
  add(17, B[17].axis, 4 * linked('ring', p)); add(18, B[18].axis, 8 * curl('pinky', p));
  const t = curl('thumb', p), t1 = curl('thumb', p, .010), t2 = curl('thumb', p, .020), ti = 1 - Math.min(1, t);
  const reach = bump(.10, .42, p) + .7 * bump(.70, .98, p);            // the thumb opens out to make room, then comes in
  add(2, [0, 1, 0], THUMB.opp * t + ti * 1.5 * osc(1, .4) - 5 * reach);
  add(2, B[2].axis, THUMB.flex * t - 3 * reach);
  add(2, B[2].dir, THUMB.tw * t);
  add(3, B[3].palmar, THUMB.abd3 * t1);
  add(3, B[3].axis, THUMB.mcp * t1 + ti * 1.5 * osc(1, 1.4) - 4 * reach);
  add(3, B[3].dir, THUMB.tw3 * t1);
  add(4, B[4].axis, THUMB.ip * t2 + ti * (2 * osc(1, 2.) + 1) - 5 * reach);
  // hierarchy
  const Q = [], T = [], order = [0, 1, 17, 18, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
  for (const i of order) {
    const j = i === 0 ? sk.joints.wrist : B[i].head, pa = B[i].parent, q = loc[i];
    const r = qrot(q, j), tl = [j[0]-r[0], j[1]-r[1], j[2]-r[2]];           // rotate about the joint
    if (pa < 0) { Q[i] = q; T[i] = tl; }
    else { const m = qrot(Q[pa], tl); Q[i] = qmul(Q[pa], q); T[i] = [m[0]+T[pa][0], m[1]+T[pa][1], m[2]+T[pa][2]]; }
  }
  for (let i = 0; i < NB; i++) {
    let q = Q[i]; const t = T[i]; if (q[3] < 0) q = q.map(v => -v);
    const d = qmul([t[0]/2, t[1]/2, t[2]/2, 0], q), o = off + i * 8;
    out[o]=q[0]; out[o+1]=q[1]; out[o+2]=q[2]; out[o+3]=q[3]; out[o+4]=d[0]; out[o+5]=d[1]; out[o+6]=d[2]; out[o+7]=d[3];
  }
  return out;
}
export function skinPoint(dq, bone, v) {
  const o = bone * 8, q = [dq[o], dq[o+1], dq[o+2], dq[o+3]], d = [dq[o+4], dq[o+5], dq[o+6], dq[o+7]], r = qrot(q, v);
  const t = qmul(d, [-q[0], -q[1], -q[2], q[3]]); return [r[0]+2*t[0], r[1]+2*t[1], r[2]+2*t[2]];
}
/** Monotone curve through [theme second, hand second] keys, period LOOP (Fritsch-Carlson). */
export function handTime(keys) { if (!keys) return t => t; const n = keys.length, K = i => { const w = Math.floor(i / n), k = keys[i - w * n]; return [k[0] + w * LOOP, k[1] + w * LOOP]; }, d = i => { const a = K(i), b = K(i + 1); return (b[1] - a[1]) / (b[0] - a[0]); }, m = i => { const a = d(i - 1), b = d(i); return 2 * a * b / Math.max(a + b, 1e-9); };
  return t => { const w = Math.floor(t / LOOP), x = t - w * LOOP; let i = n - 1; while (i > 0 && keys[i][0] > x) i--; if (keys[0][0] > x) i = -1; const a = K(i), b = K(i + 1), h = b[0] - a[0], s = (x - a[0]) / h, s2 = s * s, s3 = s2 * s; return w * LOOP + a[1] * (2 * s3 - 3 * s2 + 1) + h * m(i) * (s3 - 2 * s2 + s) + b[1] * (3 * s2 - 2 * s3) + h * m(i + 1) * (s3 - s2); }; }
export function poseTable(sk, hand = t => t) {
  const a = new Float32Array(POSE_ROWS * NB * 8);
  for (let r = 0; r < POSE_ROWS; r++) poseDQ(sk, ((hand(r / POSE_ROWS * LOOP) / LOOP) % 1 + 1) % 1, a, r * NB * 8);
  return a;
}

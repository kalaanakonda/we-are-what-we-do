// Dynamic resolution controller, free of any GPU code so it can be driven with synthetic frame times (build/rd/autoscale_test.mjs).
// Aims at 60 fps whatever the display rate. One state per slide, steps of .05.
// Down: mean frame time over target, or more than 3% of frames late over 4 s. Up: frames on time, unless the next scale has failed before.
// A scale that failed is left alone for 5, 20, 120, then 300 s, so the picture does not swing between two sizes. Proof of spare time lifts that early: short frame intervals (above 60 Hz) or the true GPU time, gpu() (a 60 Hz display never shows a short frame). Each proof that turns out wrong makes the next one three times harder, and after three failures no proof counts until the rest is over.
const TARGET = 16.7, STEP = .05, REST = [5000, 20000, 120000, 300000], SHARE = .03, SPAN = 8 /* windows of 500 ms */, SETTLED = 60000, NEED = 8, CLEAN = 1000, AFTER = 15000, LONGEST = 240000;
const grow = s => 1 + .65 * (((s + STEP) / s) ** 2 - 1); // cost of one step up; about 65% of a frame scales with the pixels (17.2 ms at full size, 8.8 at a quarter)
const snap = s => Math.round(s / STEP) * STEP, id = s => Math.round(s / STEP);
export class AutoScale {
  constructor(floor = .6, start = .85) { this.floor = floor; this.start = start; this.st = {}; this.t = 0; this.select(0); }
  select(key) { this.cur = this.st[key] ||= { s: this.start, fail: {}, need: NEED, proof: 0, since: this.t, lifted: false, clean: this.t, wait: CLEAN, upAt: -1e9 }; this.clear(500); return this.cur.s; }
  clear(skip) { this.sum = this.n = this.ok = this.bad = this.late = 0; this.hist = []; this.debt = 0; this.skip = skip; }
  blocked(s) { const f = this.cur.fail[id(s)]; return !!f && f.until > this.t; }
  /** true when a GPU time would help: held down by an earlier failure, frames on time */
  get curious() { const c = this.cur; return c.s < .99 && this.blocked(c.s + STEP) && !this.bad && !(this.skip > 0); }
  prove(v) { const c = this.cur; c.proof = Math.max(0, c.proof + v); const f = c.fail[id(c.s + STEP)]; if (c.proof >= c.need && !(f?.n > 2)) { c.proof = 0; c.lifted = true; delete c.fail[id(c.s + STEP)]; } }
  /** GPU time of one frame in ms */
  gpu(ms) { if (this.curious) this.prove(ms * ((this.cur.s + STEP) / this.cur.s) ** 2 < TARGET * .87 ? 1 : -2); }
  /** late against 60 fps at any refresh rate: over 30 ms, or fallen 12 ms behind an even 60 fps. 8 + 25 ms at 120 Hz is two frames on time; repeated 25 ms frames are not. */
  isLate(raw) { this.debt = Math.max(-8.4, this.debt + raw - 16.67); if (raw < 30 && this.debt < 12) return false; this.debt = 0; return true; }
  move(k) { const c = this.cur; if (k > 0) c.upAt = this.t; else { c.wait = this.t - c.upAt < SETTLED ? Math.min(LONGEST, Math.max(AFTER, c.wait * 2)) : Math.max(AFTER, c.wait); c.upAt = -1e9; } c.clean = this.t; /* down at once; up only after a clean stretch: 1 s at first, 15 s after any step down, twice as long after each step up that did not last a minute */ const s = snap(Math.min(1, Math.max(this.floor, c.s + k * STEP)));
    if (k < 0) { for (let q = c.s; q > s + .01; q -= STEP) { const f = c.fail[id(q)] ||= { n: 0 }; f.until = this.t + REST[Math.min(3, f.n)]; if (q === c.s) f.n++; } if (c.lifted) c.need = Math.min(2000, c.need * 3); c.lifted = false; c.proof = 0; }
    if (Math.abs(s - c.s) < .01) return 0; c.s = s; c.since = this.t; this.clear(250); return s; }
  /** raw frame interval in ms -> new scale, or 0 when nothing changes */
  push(raw) {
    const c = this.cur; this.t += raw; if (raw > 200) { this.clear(300); return 0; } if (this.skip > 0) { this.skip -= raw; return 0; }
    this.sum += raw; this.n++; if (this.isLate(raw)) this.late++; if (this.sum < 500) return 0;
    const m = this.sum / this.n, h = this.hist; h.push([this.late, this.n]); if (h.length > SPAN) h.shift(); this.sum = this.n = this.late = 0; let L = 0, N = 0, busy = 0; for (const [l, n] of h) { L += l; N += n; busy += l > 0; }
    if (m > TARGET * 1.09) { this.ok = 0; if (++this.bad < 2 && m < TARGET * 1.3) return 0; return this.move(m > TARGET * 2.2 ? -3 : m > TARGET * 1.6 ? -2 : -1); }
    this.bad = 0; this.ok++; if (h.length === SPAN && L > N * SHARE && busy >= 4) return this.move(-1); // late frames in at least 4 windows: one hitch says nothing about the scale
    if (this.t - c.since > SETTLED) { delete c.fail[id(c.s)]; c.need = NEED; c.lifted = false; c.since = this.t; if (c.upAt > 0) { c.wait = Math.max(AFTER, c.wait / 2); c.upAt = -1e9; } } // held for a minute: earlier failures here were a passing load
    const calm = L <= N * SHARE * .5; if (!calm) c.clean = this.t; if (c.s > .99) return 0; const k = m < TARGET * .7 ? 2 : 1;
    if (this.blocked(c.s + STEP)) this.prove(calm && m < 16 && m * grow(c.s) < TARGET * .97 ? 4 : m < 16 ? -4 : 0);
    if (this.ok < 2 || !calm || this.blocked(c.s + STEP)) return 0; if (this.t - c.clean < c.wait) return 0; return this.move(k === 2 && c.s < .94 && !this.blocked(c.s + 2 * STEP) ? 2 : 1);
  }
}

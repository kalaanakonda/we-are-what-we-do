import xray from './themes/xray.js'; import grass from './themes/grass.js'; import bionic from './themes/bionic.js'; import nebula from './themes/nebula.js';
// All look-dev lives here. Colours are linear HDR. t in seconds inside one 24 s mask cycle (two hand loops).
export const CYCLE = 24;
export const THEMES = [xray, grass, bionic, nebula];
const lin = (t, a, b) => (t - a) / (b - a), cl = x => Math.min(1, Math.max(0, x));
export function fronts(T, t) {
  const o = { skin: -1, muscle: -1, grow: -1 };
  if (T.front) { const f = T.front, mend = r => { const x = 1 - cl(lin(t, ...r)), k = T.th[0] ? .35 : 1; return (1 - k) * x + k * x * x * (3 - 2 * x); }; // regrowth: nearly even speed after a burn; muscle (heal2) leads the skin (heal)
    // linear while burning so that particle birth times invert exactly
    const run = (r, m, h) => { const v = -.05 + 1.1 * Math.max(0, lin(t, ...r)); return t < r[0] ? -.05 : (Math.min(v, m) + .05) * h - .05; };
    o.skin = run(f.skin, f.max, mend(f.heal)); if (f.muscle) o.muscle = run(f.muscle, f.max2, mend(f.heal2 || f.heal)); }
  if (T.grow) o.grow = -.05 + 1.25 * Math.min(cl(lin(t, ...T.grow.in)), 1 - cl(lin(t, ...T.grow.out)));
  return o;
}

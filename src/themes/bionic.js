import { card } from './card.js';
// Power-up, a pure function of t (seconds in the 24 s cycle): [core level, supply, seconds since pulse 1, seconds since pulse 2]
const st = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); }, blink = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));
// The core's light on the palm: floats above the core and faces the palm (light facing outwards never reaches it). Full only while the core flares, a fifth afterwards; power(t) runs before the light is set in each frame, so this depends on t alone
const RED = [.034, .0008, .0004], glow = { pos: [.0550, .5120, .1800], nor: [.079, .106, -.991], col: RED, at: .56, wide: .5 };
const power = t => { const a = Math.max(0, t - 9), b = Math.max(0, t - 17.4);
  const core = t < 9 ? 2.5 * blink(t, 8.52, .045) + 4 * blink(t, 8.76, .05) : (1 - Math.exp(-a * 16)) * (1 + 13 * Math.exp(-a * 5)) * (.95 + .05 * Math.sin(a * 2.1)) + 3.5 * (1 - Math.exp(-b * 18)) * Math.exp(-b * 4);
  return [core * (1 - st(19.1, 19.4, t)), 1 - Math.min(1, Math.max(0, (t - 18.7) / .6)), t - 9.08, t - 17.45]; };
// Extra curl per finger, thumb first (rig.js poseDQ), t = theme seconds. After the red run and a rest, a self-test: little finger to thumb, each snaps in, holds and springs back, all still by 12.7
const snap = x => x <= 0 ? 0 : x < .16 ? st(0, .16, x) : (1 - st(.21, .43, x)) - (x > .40 && x < .60 ? .06 * Math.sin((x - .40) * 5 * Math.PI) ** 2 : 0);
const tick = t => { t = ((t % 24) + 24) % 24; return t < 11.2 || t > 13 ? null : [0, 1, 2, 3, 4].map(f => snap(t - 11.3 - .2 * (4 - f))); };
export default { id: 'bionic', tick, hand: [[0, 0], [1, 1], [5.4, 6.2], [7.2, 6.9], [8.75, 10.6], [9.2, 11.7]], /* [theme second, hand second], repeats every 12 s: snaps shut, holds, snaps open, stands still */ name: 'Endoskeleton', line: 'Chrome under burned skin', show: ['skin', 'bionic', 'flakes', 'points'],
    mask: [.60, .36, .03, .01], front: { skin: [1.2, 13.5], heal: [20.2, 23.95], max: .765 }, flakes: { life: 3.6, rise: .09, size: 1 },
    th: [1, 0, 0, 0], edge: [.55, .13, .025], bump: [1, 1, .92, 1], sss: [1, .34, .16], bounce: [.09, .09, .10],
    lights: [ { pos: [-2.3, 1.5, .9], at: [.02, .5, .05], col: [34, 29.5, 25.2], cone: [15, 24], size: .4 }, { pos: [1.8, 1.2, -1.0], at: [.02, .52, 0], col: [32, 31.5, 31], cone: [14, 23], size: .85 }, { pos: [-1.6, .5, -1.3], at: [0, .5, 0], col: [7.5, 8.2, 9.6], cone: [14, 23], size: .6 } ],
    env: { fill: .10, top: [.010, .012, .015], bot: [.003, .003, .0035], cards: [card([-.72, .20, .68], .10, 1.0, [4.6, 4.9, 5.4], .30), card([.10, .95, .35], 1.0, .13, [2.2, 2.3, 2.6], .10), card([.72, .30, .62], .26, .80, [2.5, 2.6, 2.8], .30), card([-.10, .50, -.86], .45, .35, [1.3, 1.45, 1.75], .30), card([-.34, .16, .92], .16, .95, [4.4, 4.6, 5.0], .26), card([.22, -.50, .84], .18, .40, [3.8, 3.9, 4.2], .20)] },
    power: t => { const p = power(t), k = Math.min(1, Math.max(0, (p[0] - 1) / 2)); glow.col = RED.map(c => c * (.22 + .78 * k * k * (3 - 2 * k))); return p; }, glow,
    fog: [.018, .30, .20, 1.0], fogAmb: [0, 0, 0], exposure: 1.15, bloom: .065, grade: [1, .99, .99], accent: '#ff3b28' };

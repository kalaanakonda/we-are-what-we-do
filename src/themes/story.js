// One hand, four layers: skin burns to muscle, muscle to the metal hand, the metal gives way to light, and skin closes over it. 36 s, three hand loops.
// Up to CUT it is the X-Ray slide on its own clock with metal in place of the bones; after it the Nebula slide, 12 s later than there, so the hand is in the same pose.
import * as THREE from 'three';
import xray from './xray.js'; import bionic from './bionic.js'; import nebula from './nebula.js';
const cl = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : a + (b - a) * k;
export const LEN = 36, CUT = 21.8, MELT = [22.0, 26.6];
/** when each layer takes over, for the numeral and the page */
export const LAYERS = [0, 5.4, 12.6, 23.4];
const dark = c => ({ ...c, col: [0, 0, 0] }), LOOKS = [xray, bionic, nebula], cardsOf = i => [0, 1, 2, 3, 4, 5].map(k => LOOKS[i].env.cards[k] || dark(LOOKS.map(L => L.env.cards[k]).find(Boolean)));
// the metal slide's own light once its hand is bare (CUE.bionic in engine.js): cards by the camera down, strips at the side hard, lamps small
const LAMP = [[.85, .4], [.30, .3], [1.2, 1]], CARD = [3.2, .60, .30, .9, .07, .10];
const look = i => { const L = LOOKS[i], m = i === 1; return { lights: m ? L.lights.map((l, k) => ({ ...l, col: l.col.map(c => c * LAMP[k][0]), size: l.size * LAMP[k][1] })) : L.lights, cards: m ? cardsOf(i).map((c, k) => ({ ...c, col: c.col.map(x => x * CARD[k]) })) : cardsOf(i), top: L.env.top, bot: L.env.bot, fog: L.fog, num: [L.exposure, L.bloom, ...L.grade, ...L.bounce] }; };
const blend = (A, B, k) => k <= 0 ? A : k >= 1 ? B : { lights: A.lights.map((a, i) => { const b = B.lights[i], o = {}; for (const n in a) o[n] = mix(a[n], b[n], k); return o; }), cards: A.cards.map((a, i) => { const b = B.cards[i]; return { dir: mix(a.dir, b.dir, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k), col: mix(a.col, b.col, k), edge: mix(a.edge, b.edge, k) }; }), top: mix(A.top, B.top, k), bot: mix(A.bot, B.bot, k), fog: mix(A.fog, B.fog, k), num: mix(A.num, B.num, k), sh: A.sh.map((v, i) => v.clone().lerp(B.sh[i], k)) };
const gain = (L, g) => g === 1 ? L : { ...L, lights: L.lights.map(l => ({ ...l, col: l.col.map(c => c * g) })), cards: L.cards.map(c => ({ ...c, col: c.col.map(x => x * g) })), top: L.top.map(x => x * g), bot: L.bot.map(x => x * g), sh: L.sh.map(v => v.clone().multiplyScalar(g)) };
const far = { heal: [90, 91], heal2: [90, 91] }, frontA = { ...xray.front, ...far, max2: 1.05 }, frontB = { skin: [-9, -8], heal: [19.5, 23.6], max: nebula.front.max };
// the core wakes as the fist lets go, burns, and goes out for a moment before the light breaks through
const power = s => { const p = bionic.power(s - 10.4), k = 1 - ss(21.2, 21.65, s); return [p[0] * k, k, p[2], p[3]]; };
const n = new THREE.Vector3(), up = new THREE.Vector3();
let LK = null, leg = -1;
function part(E, i) { // what cannot be blended changes while nothing shows it: skin and muscle are gone at CUT, the skin is whole at the loop point
  leg = i; const L = i ? nebula : xray, u = E.u; u.uMaskW.value.set(...L.mask); u.uSup.value.set(i ? 0 : 1, 0, 0, i ? 1 : 0); u.uLace.value = L.lace || 0; u.uTheme.value.set(...L.th); u.uEdge.value.set(...L.edge); u.uBump.value.set(...L.bump); E.pass.sss.uniforms.uSSS.value.set(...L.sss);
  const m = i ? MELT.map(x => x - 12) : xray.front.skin; u.uBirth.value.set(...m, i ? 3.4 : xray.flakes.life, i ? .13 : xray.flakes.rise); u.uBirth2.value.set(...(i ? [0, 0] : xray.front.muscle)); u.uFlake.value = 1;
  const c = nebula.core; u.uNeb.value.set(0, 0, c.radius, c.swirl); u.uNebA.value.set(...nebula.nebA); u.uNebB.value.set(...nebula.nebB); E.spanKey = i ? -1 : 0;
}
const base = { ...xray, id: 'story', name: 'Story', line: '', show: ['skin', 'muscle', 'bionic', 'flakes', 'points'], front: frontA, cycle: LEN, live: true, power: undefined };
// ---- scroll.html: lamps and studio turn with the camera, so the hand turns in a light that stays composed. E.rig = angle, E.at = place in the story (up to END)
export const END = 40; const PIV = [0, .03], NA = 48, turnP = (p, c, s) => { const x = p[0] - PIV[0], z = p[2] - PIV[1]; return [x * c + z * s + PIV[0], p[1], z * c - x * s + PIV[1]]; }, turnD = (d, c, s) => [d[0] * c + d[2] * s, d[1], d[2] * c - d[0] * s];
const turned = (E, K, i) => { const a = E.rig, c = Math.cos(a), s = Math.sin(a), f = ((a / TAU % 1) + 1) % 1 * NA, k = Math.floor(f), A = K.ring[k % NA], B = K.ring[(k + 1) % NA]; return { ...K, lights: K.lights.map(l => ({ ...l, pos: turnP(l.pos, c, s), at: turnP(l.at, c, s) })), cards: K.cards.map(q => ({ ...q, dir: turnD(q.dir, c, s) })), sh: A.map((v, j) => v.clone().lerp(B[j], f - k)) }; };
const TAU = Math.PI * 2;
/** the cold lamp behind the hand (the X-Ray slide's, for the bones): b = strength, keep = how much of the key stays */
const behind = (E, b, keep, rim, slide, edge) => L => { const c = Math.cos(E.rig), s = Math.sin(E.rig); return b <= .001 ? { 2: { col: L[2].col.map(x => x * edge) } } : { 0: { col: L[0].col.map(x => x * (1 - (1 - keep) * b)) }, 1: { col: L[1].col.map(x => x * (1 - .5 * b)) }, 2: { pos: turnP([-.72 + .48 * slide, 2.0, -2.25], c, s), at: turnP([.03, .53, .02], c, s), col: [315, 459, 666].map((x, i) => x * b), cone: [8.2, 15.2], size: .16 }, beam: b, rim: rim * b }; };
export default { ...base,
  reset() { leg = -1; LK = null; },
  ref(E) { return turnD([-.24, .05, .97], Math.cos(E.rig), Math.sin(E.rig)); },
  set(E, L, fog) { const u = E.u, f = E.pass.final.uniforms, F = E.pass.fog.uniforms; setCards(E, L.cards); u.uEnvTop.value.set(...L.top); u.uEnvBot.value.set(...L.bot); L.sh.forEach((v, k) => u.uSH.value[k].copy(v)); u.uBounceTint.value.set(...L.num.slice(5, 8));
    f.uLens.value.x = L.num[0]; f.uLens.value.y = L.num[1]; f.uGrade.value.set(...L.num.slice(2, 5)); F.uFog.value.set(...fog); },
  /** the settings of this moment */
  at(E, s) {
    if (!LK) LK = LOOKS.map((L, i) => { const k = look(i); { const c = cardsOf(i); setCards(E, c); E.projectSH({ env: { ...L.env, cards: c } }); } k.sh = E.u.uSH.value.map(v => v.clone());
      if (E.rig !== undefined) k.ring = Array.from({ length: NA }, (_, j) => { const a = j / NA * TAU, c = cardsOf(i).map(q => ({ ...q, dir: turnD(q.dir, Math.cos(a), Math.sin(a)) })); setCards(E, c); E.projectSH({ env: { ...L.env, cards: c } }); return E.u.uSH.value.map(v => v.clone()); }); return k; });
    const roll = E.rig !== undefined, K = roll ? LK.map((k, i) => turned(E, k, i)) : LK; if (roll) s = Math.min(E.at, END);
    if (s >= LEN && roll) { // skin again, and the cold lamp comes back for it
      if (leg !== 0) part(E, 0); const b = ss(LEN + .2, LEN + 2.8, s); this.set(E, K[0], [...K[0].fog.slice(0, 3), .22 + .78 * b]); E.u.uMelt.value.set(-1, 0, 0, 0); return { ...base, mt: .5, sh: K[0].sh, lights: K[0].lights, ref: this.ref(E), front: { ...frontA, skin: [90, 91], muscle: [92, 93] }, show: ['skin'], cue: behind(E, b, .55, 0, -.15 + .2 * ss(LEN, LEN + 4, s), 1 - ss(LEN, LEN + .2, s)) }; }
    const i = s < CUT ? 0 : 1; if (i !== leg) part(E, i);
    const mt = i ? s - 12 : s, m = i ? -.05 + 1.1 * Math.max(0, (s - MELT[0]) / (MELT[1] - MELT[0])) : -1, open = i ? ss(MELT[0], MELT[1] - .4, s) : 0;
    let L; if (s < 20) L = blend(K[0], K[1], ss(9.5, 14.5, s)); else if (s < 30) L = blend(K[1], K[2], ss(21.2, 24.2, s));
    else { const w = cl(1 - (mt - 19.5) / 4.1), q = cl(1 - w * 2.4); L = blend(gain(K[2], 1 + 1.3 * ss(0, 1, q)), K[0], ss(33.0, 35.9, s)); }   // closed skin is as bright here as at the start
    const back = roll ? ss(12.8, 15.2, s) * (1 - ss(20.2, 21.4, s)) : 0;   // while the bare metal hand is on, the lamp behind it carries the picture
    this.set(E, L, [L.fog[0] + (.062 - L.fog[0]) * back, L.fog[1], L.fog[2], L.fog[3] * (roll ? .22 + .78 * back : ss(0, 1.4, s)) * (1 - ss(21.0, 21.7, s))]); const u = E.u;   // lamp beams and gas never show together
    u.uMelt.value.set(m, i, 0, 0);
    const more = roll ? { ref: this.ref(E), cue: behind(E, back, .42, .24, ss(12.8, 21.4, s), 1 - ss(12.0, 12.8, s) + ss(21.4, 22.4, s)) } : {};
    return i ? { ...base, ...more, mt, sh: L.sh, lights: L.lights, front: frontB, show: ['skin', 'bionic', 'flakes', 'points'], core: nebula.core, gain: open, power: () => [0, 0, 99, -1], glow: { col: nebula.glow.col.map(c => c * open) }, see: { bionic: m < 1.02, skin: m > -.04, flakes: s < MELT[1] + 5.5 } }
      : { ...base, id: 'xray', ...more, mt, sh: L.sh, lights: L.lights, power, glow: bionic.glow, see: { bionic: s > xray.front.muscle[0] } };
  } };
function setCards(E, cards) { const u = E.u; cards.forEach((c, k) => { n.set(...c.dir).normalize(); if (Math.abs(n.y) > .95) up.set(0, 0, 1); else up.set(0, 1, 0); up.addScaledVector(n, -up.dot(n)).normalize(); u.uCardN.value[k].set(n.x, n.y, n.z, c.w); u.uCardU.value[k].set(up.x, up.y, up.z, c.h); u.uCardC.value[k].set(...c.col, c.edge); }); }

// scroll.html: the page's scroll position is the place in the story. The clock runs on by itself, so smoke, gas and the floating ash never freeze.
// ?s=place&shot=name saves one still
import * as THREE from 'three';
import { THEMES } from './themes.js';
import story, { LEN, END } from './themes/story.js';
import { Engine } from './engine.js';
import { AutoScale } from './autoscale.js';
import { Ink } from './ink.js';
import { React } from './react.js';
THEMES.push(story); const ME = THEMES.length - 1, Q = new URLSearchParams(location.search), $ = s => document.querySelector(s), canvas = $('#gl'), shot = Q.get('shot'), E = new Engine(canvas, { story: true }); window.__hand = E; E.as = new AutoScale(.55, .8);   // scrolling must stay fluid: on a busy machine the picture may get softer than on the other pages
if (shot) document.body.classList.add('bare', ...(Q.get('words') ? ['words'] : []));
const post = (url, body) => fetch(url, { method: 'POST', body }), errs = [], ce = console.error; console.error = (...a) => { errs.push(a.join(' ').slice(0, 3000)); ce(...a); };
const fail = m => shot && post('/shot?name=' + shot + '&err=1', m); addEventListener('error', e => fail(String(e.message))); addEventListener('unhandledrejection', e => fail(String(e.reason?.stack || e.reason)));
{ const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); t.needsUpdate = true; E.pass.final.uniforms.tBack.value = t; E.pass.final.uniforms.uInk = { value: 1 }; }   // the background is black, nothing else

/** smooth curve through [x, y] keys that never overshoots (Fritsch-Carlson) */
const curve = K => { const n = K.length, d = K.slice(1).map((k, i) => (k[1] - K[i][1]) / Math.max(1e-6, k[0] - K[i][0])), m = K.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  return x => { if (x <= K[0][0]) return K[0][1]; if (x >= K[n - 1][0]) return K[n - 1][1]; let i = n - 2; while (K[i][0] > x) i--; const h = K[i + 1][0] - K[i][0], s = (x - K[i][0]) / h, a = s * s, b = a * s; return K[i][1] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + s) + K[i + 1][1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a); }; };

const calm = matchMedia('(prefers-reduced-motion: reduce)');
// ---- camera, by place in the story: two turns round the hand. The palm faces us at the start, for the red core, for the light and at the end
const turn = curve([[0, -14], [5.7, 48], [10.2, 150], [16.2, 262], [20.3, 346], [26, 372], [30, 470], [32.4, 590], [36, 690], [END, 708]]);
const lift = curve([[0, 2], [5.7, 9], [10.2, -5], [16.2, 6], [20.3, 1], [26, 3], [30, -6], [32.4, 7], [END, 1]]), near = curve([[0, 1], [5.7, .84], [10.2, .88], [16.2, .82], [20.3, .80], [26, 1.04], [30, .92], [32.4, 1.02], [END, .98]]);
const beats = [...document.querySelectorAll('section')], AT = beats.map(b => +b.dataset.s), C = new THREE.Vector3(0, .53, .03), v = new THREE.Vector3(), R = new THREE.Vector3(), D = Math.PI / 180;
let W = 1, H = 1; const size = () => { W = innerWidth; H = canvas.clientHeight || innerHeight; E.resize(W, H, shot ? +Q.get('dpr') || 1 : Math.min(devicePixelRatio, 2)); };
// The camera is never still: a slow wander, by the clock, laid over the path. Scrolling moves along the path underneath, so nothing jumps or snaps back
const wander = c => calm.matches ? [0, 0, 0, 0] : [7 * Math.sin(c * .17) + 3 * Math.sin(c * .29 + 1.3), 2.6 * Math.sin(c * .23 + .6) + 1.1 * Math.sin(c * .41), .035 * Math.sin(c * .19 + 2), .018 * Math.sin(c * .31)];
function camera(s, clock) { const [wa, we, wd, ws] = wander(clock), wide = W > 820 && W > H * 1.3, a = W / H, d = (near(s) + wd) * (wide ? 2.5 : Math.max(3.0, 2.0 / a)), az = (turn(s) + wa) * D, el = (lift(s) + we) * D; E.rig = az + 12 * D + (E.react?.x || 0) * .22;   // the lamps follow the pointer a little too
  v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); R.set(Math.cos(az), 0, -Math.sin(az)); E.cam.position.copy(v).multiplyScalar(d).add(C); E.cam.lookAt(C);
  if (wide) E.cam.position.addScaledVector(R, ws * Math.min(1.35, a - .4) * d / 2.5); else E.cam.position.y -= .20 * d / 3; }   // the hand stands in the middle, on a phone a little higher
const hand = s => s < LEN ? s : LEN + 1.2 * (1 - Math.exp(-(s - LEN) / 1.2));   // at the end the open hand comes to rest
let was = null; function draw(s, dt, clock) { E.at = s; E.clock = clock; camera(s, clock); E.live = dt; ink?.ring(C, ringAt(s, clock)); const t = hand(s), ds = was === null ? 0 : t - was; was = t; E.render(t, ds || 1e-5); }

// ---- the words: one line round the hand, a ring on the camera's own circle. The scroll pulls it forward; each sentence comes from the right, is read in front and runs on behind the hand
let ink = null; const lines = beats.flatMap(b => [...b.querySelectorAll('h1, h2, p')].map(e => e.textContent)), LAST = (lines.length - 1) / 2;
function ringAt(s, clock) { const wide = W > 820 && W > H * 1.3, a = W / H, d = near(s) * (wide ? 2.5 : Math.max(3.0, 2.0 / a)), hw = d * Math.tan(13 * D) * a, z = d / 2.5; return { az: (turn(s) + wander(clock)[0] * .85) * D, tilt: (14 - (lift(s) + wander(clock)[1]) * .9) * D, ...(wide ? { R: Math.min(.60, hw * .64) * z, k: .036 * z, y: -.125 * z } : { R: Math.min(.60, hw * .84), k: Math.min(.036 * z, hw * .078), y: -.34 * z }) }; }
// scroll -> beat (0, 1, 2 ...) -> place in the story. At every sentence (two to a beat) both slow down, so there is time to read
const beatAt = () => { const max = document.documentElement.scrollHeight - innerHeight, x = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) * LAST * 2 : 0, i = Math.min(LAST * 2 - 1, Math.floor(x)), f = x - i; return (i + f + (f * f * (3 - 2 * f) - f) * .55) / 2; }, story_ = curve(AT.map((s, i) => [i, s])), beatOf = curve(AT.map((s, i) => [s, i]));

await E.load(p => $('#bar').style.transform = `scaleX(${p})`); E.rig = 0; E.at = 0; E.clock = 0; ink = E.front = new Ink(E, lines); ink.curve = curve; E.setTheme(ME); size();
if (shot) { // &pen=seconds: how long the current text has been written (default: finished), &mx= &my= pointer at -1..1
  const s = Q.has('b') ? story_(+Q.get('b')) : +Q.get('s') || 0, n = +Q.get('n') || 60, c = +(Q.get('c') || 40), R = E.react = new React(E); if (Q.has('mx')) R.m = [+Q.get('mx'), +Q.get('my') || 0]; ink.beat = Q.has('b') ? +Q.get('b') : beatOf(s);
  for (let i = 0; i < n; i++) { ink.step(1 / 60, true); if (Q.has('sx') && i > n - 26 && i < n - 6) { const t = (i - n + 25) / 19; R.m = [+Q.get('sx') + .28 * t, +Q.get('sy') + .04 * Math.sin(t * 9)]; } if (Q.has('pen')) ink.items[Math.round(ink.beat * 2)].own.uPen.value = +Q.get('pen'); R.step(1 / 60); draw(s, 1 / 60, c + i / 60); if (i % 8 === 7) await new Promise(r => setTimeout(r)); }
  const b = await new Promise(r => { draw(s, 0, c + n / 60); canvas.toBlob(r, 'image/png'); }); if (errs.length) await fail(errs.join('\n---\n')); else await post('/shot?name=' + shot, b); }
else {
  for (const s of [1, 5, 9, 12, 16, 20.4, 21.9, 24, 28, 31, 34, 37, 39]) { draw(s, 1 / 60, 1); await new Promise(r => setTimeout(r)); }   // everything once behind the loading line, so no part of the story has to compile
  E.react = new React(E); let beat = beatAt(), last = 0, clock = 0, avg = 16; E.reset = 2; was = null; addEventListener('resize', () => { if (innerWidth !== W || Math.abs((canvas.clientHeight || innerHeight) - H) > 1) size(); });
  const loop = now => { requestAnimationFrame(loop); const raw = last ? now - last : 16, dt = Math.min(.05, raw / 1000); last = now; clock += calm.matches ? 0 : dt;
    const to = beatAt(), step = (to - beat) * (1 - Math.exp(-dt * (calm.matches ? 30 : 5))); beat += Math.max(-2.2 * dt, Math.min(2.2 * dt, step)); if (Math.abs(to - beat) < 1e-5) beat = to;
    const s = story_(beat), b = calm.matches ? 0 : .14 * Math.sin(clock * .7) * Math.min(1, (END - s) / 2, s / 2);   // at rest the scene breathes a little back and forth
    ink.beat = beat; ink.step(clock > 1 || calm.matches ? dt : 0, calm.matches); E.react.step(dt); draw(s + b, dt, clock); if (raw < 200) avg += (raw - avg) * .04; E.autoScale(raw); E.fps = 1000 / avg; E.place = s; E.beat = beat; };
  requestAnimationFrame(loop); document.body.classList.add('ready');
}
// ---- over the name in the tab the mouse pointer becomes "Visit on X"
{ const me = $('.me'), tip = $('#tip'), put = e => { if (e.pointerType !== 'mouse') return; tip.style.translate = `calc(${e.clientX}px - 50%) calc(${e.clientY + 4}px - 100%)`; tip.classList.add('on'); }; me.addEventListener('pointerenter', put); me.addEventListener('pointermove', put); me.addEventListener('pointerleave', () => tip.classList.remove('on')); }

import './style.css';
import { BOARDS, clues, FIRST_CLUES, FIRST_PICTURE, isOpen, nextUp, PICTURES_AFTER, solveOn, stars } from './engine';
import { getPrefs, setMusic, setPlaying, setSfx, sfx, unlock } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('scene');
const g = cv.getContext('2d')!;
const KEY = 'light-flip';
const store = {
  get stars(): number[] { try { const v = JSON.parse(localStorage.getItem(`${KEY}.stars`) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
  set stars(v: number[]) { localStorage.setItem(`${KEY}.stars`, JSON.stringify(v)); },
  get best(): number[] { try { const v = JSON.parse(localStorage.getItem(`${KEY}.best`) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
  set best(v: number[]) { localStorage.setItem(`${KEY}.best`, JSON.stringify(v)); },
};
const solvedCount = () => store.stars.filter(Boolean).length;
const upNext = () => nextUp(store.stars, Number(localStorage.getItem(`${KEY}.last`) || 0));
const label = (i: number) => i < FIRST_PICTURE ? `level ${i + 1}` : BOARDS[i].name;

type State = 'menu' | 'play' | 'paused' | 'won';
let state = 'menu' as State;
let li = 0, B = BOARDS[0], w = 3, h = 3;
let hover = -1;                       // the lamp under the mouse, to show what a press would flip
let grid = new Uint8Array(9);
let history: number[] = [];
let hinted = false, hintCell = -1;
let clue: number[] = [], numbered = false, marking = false;   // number clues, on the bigger squares
let marks = new Set<number>();         // lamps the player has crossed off
/** Lamps pressed an odd number of times: the ones that count. */
const pressed = (i: number) => history.filter(k => k === i).length % 2 === 1;
const around = (i: number) => B.reach[i].filter(pressed).length;
let cursor = 4, showCursor = false;
let glow = new Float32Array(9);       // eases each lamp between off (0) and on (1)
const ripples: { i: number; t: number }[] = [];
let W = 0, H = 0, dpr = 1, C = 60, ox = 0, oy = 0, clock = 0, last = performance.now();
let winTimer = 0;
const firstLamp = solveOn(BOARDS[0].reach, BOARDS[0].reach.map((_, i) => BOARDS[0].on.includes(i) ? 1 : 0))![0];   // glows on level 1 until the first press

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  layout();
}
function layout() {
  const under = H > 520 ? 48 : 0;    // room for the tip under the lamps; on a sideways phone it sits beside them
  C = Math.floor(Math.min((W - 24) / w, (H - 150 - under) / h, 110));
  ox = Math.round(W / 2 - (C * w) / 2);
  oy = Math.round(64 + (H - 64 - 70 - under - C * h) / 2);
  const t = $('tip').style;
  if (under) { t.left = '50%'; t.top = `${oy + C * h + 16}px`; t.width = 'max-content'; t.maxWidth = `${Math.min(W - 24, 520)}px`; t.transform = 'translateX(-50%)'; }
  else { t.left = `${ox + C * w + 20}px`; t.top = `${oy}px`; t.width = 'auto'; t.maxWidth = `${W - (ox + C * w) - 32}px`; t.transform = 'none'; }
}
addEventListener('resize', resize);

// ---------- drawing ----------
function draw(dt: number) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1b1236'); bg.addColorStop(1, '#0d0920');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // faint stars
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + 0.15 * Math.sin(clock + i)})`; g.fillRect((i * 97) % W, (i * 61) % H, 2, 2); }
  const lit = grid.reduce((a, b) => a + b, 0);
  // warm glow behind the board, brighter with more lamps on
  const gl = g.createRadialGradient(W / 2, oy + (C * h) / 2, 0, W / 2, oy + (C * h) / 2, C * Math.max(w, h));
  gl.addColorStop(0, `rgba(255, 210, 110, ${0.05 + 0.18 * lit / (w * h)})`); gl.addColorStop(1, 'rgba(255,210,110,0)');
  g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.04)'; rr(ox - 10, oy - 10, C * w + 20, C * h + 20, 22); g.fill();
  const aim = state !== 'play' ? -1 : hover >= 0 ? hover : showCursor ? cursor : -1;
  const pad = Math.max(3, C * 0.08);
  // lamps beside a number that's already met don't need pressing
  const spare = new Set<number>(); if (numbered) clue.forEach((n, i) => { if (n >= 0 && around(i) === n) for (const j of B.reach[i]) if (!pressed(j)) spare.add(j); });
  for (let i = 0; i < w * h; i++) {
    if (B.kind[i] === '.') continue;
    glow[i] += ((grid[i] ? 1 : 0) - glow[i]) * Math.min(1, dt * 14);
    const x = ox + (i % w) * C + pad, y = oy + Math.floor(i / w) * C + pad, s = C - pad * 2, v = glow[i];
    if (v > 0.02) { g.shadowColor = `rgba(255, 210, 100, ${v * 0.9})`; g.shadowBlur = C * 0.4 * v; }
    const lg = g.createLinearGradient(x, y, x, y + s);
    lg.addColorStop(0, mix('#33285c', '#fff3b0', v)); lg.addColorStop(1, mix('#241b46', '#ffc94a', v));
    g.fillStyle = lg; rr(x, y, s, s, s * 0.24); g.fill();
    g.shadowBlur = 0;
    // a little filament mark on lit lamps, a dim ring on dark ones (so on/off doesn't rely on colour alone)
    g.strokeStyle = v > 0.5 ? 'rgba(180, 110, 0, 0.45)' : 'rgba(255,255,255,0.12)'; g.lineWidth = Math.max(2, s * 0.05);
    if (numbered) {
      g.save();
      if (clue[i] >= 0) {
        const have = around(i), met = have === clue[i];
        g.fillStyle = have > clue[i] ? (v > 0.5 ? '#c01f3a' : '#ff7d8f') : met ? (v > 0.5 ? '#0b7a3c' : '#7dffb0') : v > 0.5 ? '#5a3200' : '#ffffff';
        g.font = `900 ${s * 0.56}px ui-rounded, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(clue[i]), x + s / 2, y + s * 0.54);
      }
      const mx = x + s * 0.82, my = y + s * 0.18, k = s * 0.075;
      if (pressed(i)) { g.fillStyle = v > 0.5 ? '#0a6fb0' : '#6fd3ff'; g.beginPath(); g.arc(mx, my, s * 0.09, 0, 7); g.fill(); }
      else if (marks.has(i) || spare.has(i)) { g.strokeStyle = marks.has(i) ? (v > 0.5 ? '#7a2b00' : '#ffffff') : v > 0.5 ? 'rgba(90,50,0,0.5)' : 'rgba(255,255,255,0.42)'; g.lineWidth = Math.max(2, s * 0.05); g.lineCap = 'round'; g.beginPath(); g.moveTo(mx - k, my - k); g.lineTo(mx + k, my + k); g.moveTo(mx + k, my - k); g.lineTo(mx - k, my + k); g.stroke(); g.lineCap = 'butt'; }
      g.restore();
    }
    if (numbered && clue[i] >= 0) { /* the number takes the middle of the lamp */ }
    else if (B.kind[i] !== 'o') {   // special lamps show which way they reach
      const m = (px: number, py: number) => [x + s * px, y + s * py] as const, arm = B.kind[i] === 'x' ? [[0.24, 0.24], [0.76, 0.24], [0.24, 0.76], [0.76, 0.76]] : [[0.14, 0.5], [0.86, 0.5]];
      g.strokeStyle = v > 0.5 ? '#9a4d00' : '#b9a8ff'; g.lineWidth = Math.max(3, s * 0.08); g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
      for (const [ax, ay] of arm) {
        const dx = Math.sign(ax - 0.5), dy = Math.sign(ay - 0.5), k = 0.15;
        g.moveTo(...m(0.5, 0.5)); g.lineTo(...m(ax, ay));
        if (dy) { g.moveTo(...m(ax - dx * k, ay)); g.lineTo(...m(ax, ay)); g.lineTo(...m(ax, ay - dy * k)); }
        else { g.moveTo(...m(ax - dx * k, ay - k)); g.lineTo(...m(ax, ay)); g.lineTo(...m(ax - dx * k, ay + k)); }
      }
      g.stroke(); g.lineCap = 'butt'; g.lineJoin = 'miter';
    } else if (v > 0.5) { g.beginPath(); g.moveTo(x + s * 0.35, y + s * 0.55); g.lineTo(x + s * 0.45, y + s * 0.42); g.lineTo(x + s * 0.55, y + s * 0.58); g.lineTo(x + s * 0.65, y + s * 0.45); g.stroke(); }
    else { g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.16, 0, 7); g.stroke(); }
    if (aim >= 0 && B.reach[aim].includes(i)) { g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; rr(x - 1, y - 1, s + 2, s + 2, s * 0.25); g.stroke(); }
    if ((i === hintCell || (li === 0 && !store.stars[0] && !history.length && i === firstLamp)) && state === 'play') { const p = 0.5 + 0.5 * Math.sin(clock * 6); g.strokeStyle = `rgba(120, 220, 255, ${0.5 + p * 0.5})`; g.lineWidth = 4; rr(x - 3, y - 3, s + 6, s + 6, s * 0.26); g.stroke(); }
    if (showCursor && i === cursor && state === 'play') { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.setLineDash([6, 5]); rr(x - 5, y - 5, s + 10, s + 10, s * 0.28); g.stroke(); g.setLineDash([]); }
  }
  for (const r of ripples) {
    const x = ox + (r.i % w) * C + C / 2, y = oy + Math.floor(r.i / w) * C + C / 2;
    g.strokeStyle = `rgba(255, 240, 200, ${Math.max(0, 0.6 - r.t)})`; g.lineWidth = 3;
    g.beginPath(); g.arc(x, y, Math.max(0, C * (0.3 + r.t * 1.6)), 0, 7); g.stroke();
  }
}
function rr(x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map(k => parseInt(a.slice(k, k + 2), 16)), pb = [1, 3, 5].map(k => parseInt(b.slice(k, k + 2), 16));
  return `rgb(${pa.map((v, k) => Math.round(v + (pb[k] - v) * t)).join(',')})`;
}

function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; clock += dt;
  for (const r of ripples) r.t += dt * 1.6;
  while (ripples.length && ripples[0].t > 1) ripples.shift();
  draw(dt);
  requestAnimationFrame(frame);
}

// ---------- play ----------
const flip = (i: number) => { for (const j of B.reach[i]) grid[j] ^= 1; };
function doPress(i: number, record = true) {
  if (state !== 'play' || winTimer || B.kind[i] === '.') return;
  if (marking) return toggleMark(i);
  flip(i); marks.delete(i);
  if (record) history.push(i);
  ripples.push({ i, t: 0 });
  sfx('flip', i);
  if (hintCell === i) hintCell = -1;
  hud();
  if (!grid.some(Boolean)) { winTimer = window.setTimeout(win, 550); setPlaying(false); }
}
function toggleMark(i: number) {
  if (state !== 'play' || winTimer || !numbered || i < 0 || pressed(i)) return;
  if (!marks.delete(i)) marks.add(i);
  sfx('click'); hud();
}
function setMarking(on: boolean) { marking = on && numbered; $('mark').setAttribute('aria-pressed', String(marking)); showTip(); }
function undo() {
  if (state !== 'play' || winTimer || !history.length) return;
  const i = history.pop()!; flip(i); ripples.push({ i, t: 0.3 }); sfx('undo'); hintCell = -1; hud();
}
function restart() {
  if (state !== 'play' || winTimer || !history.length) return;
  load(li, false); sfx('undo');
}
function hint() {
  if (state !== 'play' || winTimer) return;
  const sol = solveOn(B.reach, grid);
  if (!sol || !sol.length) return;
  hintCell = sol.includes(cursor) && showCursor ? cursor : sol[Math.floor(sol.length / 2)];
  hinted = true; sfx('hint'); hud();
}
function hud() {
  $('h-level').textContent = li >= FIRST_PICTURE ? B.name : W < 460 ? `Lv ${li + 1}` : `${li + 1} · ${B.name}`;
  $('h-lbl').hidden = li >= FIRST_PICTURE;
  $('h-presses').textContent = String(history.length);
  $('h-par').textContent = String(B.par);
  $<HTMLButtonElement>('undo').disabled = !history.length;
  $<HTMLButtonElement>('reset').disabled = !history.length;
  $('hint').textContent = !hinted ? '💡 Hint' : W < 460 && numbered ? '💡 ★★ max' : '💡 Hint (★★ max)';
  showTip();
}
function load(i: number, fresh = true) {
  clearTimeout(winTimer); winTimer = 0;
  li = i; B = BOARDS[i]; w = B.w; h = B.h; hover = -1;
  grid = new Uint8Array(w * h); for (const k of B.on) grid[k] = 1;
  if (fresh || glow.length !== w * h) { glow = new Float32Array(w * h); grid.forEach((v, k) => (glow[k] = v)); }
  history = []; hintCell = -1; if (fresh) { hinted = false; marks = new Set(); }
  clue = clues(i); numbered = clue.some(v => v >= 0); marking = false;
  $('mark').hidden = !numbered; $('mark').setAttribute('aria-pressed', 'false');
  const mid = (k: number) => Math.hypot(k % w - (w - 1) / 2, Math.floor(k / w) - (h - 1) / 2);
  cursor = [...B.kind.keys()].filter(k => B.kind[k] !== '.').sort((a, b) => mid(a) - mid(b))[0];
  layout(); hud();
}
/** One line under the lamps, on the boards where there's something new to know. */
function tipText() {
  const p = history.length, solved = !!store.stars[li], first = li < FIRST_PICTURE;
  const shown = grid.reduce((a, b) => a + b, 0), bottom = grid.slice(0, w * (h - 1)).every(v => !v);
  if (!shown) return '';
  if (marking) return 'Tap a lamp you know to leave alone. Tap Mark again to go back to pressing.';
  if (numbered) {
    if (p > B.par + 3) return 'Stuck? Start where a number leaves no choice, such as a 0. Red means too many.';
    if (solved) return '';
    if (li === FIRST_CLUES) return p ? 'A blue dot is a lamp you pressed. A small ✕ is one a number has ruled out.' : 'New: the number is how many presses are needed on that lamp and the ones it touches.';
    if (li === FIRST_CLUES + 1) return 'Only one lamp left that can reach a lit one? Then press it. If it is dark, leave it.';
    if (li === FIRST_CLUES + 2) return 'Sure a lamp should be left alone? Use Mark to cross it off.';
    return '';
  }
  if (first && (li || solved) && p > B.par + 3) return bottom ? 'Only the bottom row left? Press a lamp in the top row and work down again.' : 'Stuck? Work down the rows: press the lamp just below each lit one.';
  if (solved) return '';
  if (li === 0) return p ? `Not that one. Tap ${p > 1 ? 'Restart' : 'Undo'}, then tap the lamp with the blue ring.` : 'Tap a lamp: it flips, and so do the lamps beside it. Turn them all off!';
  if (li === 1) return p < B.par ? 'Par is the fewest presses. Match it for ★★★.' : 'Pressing a lamp again takes that press back.';
  if (li === 2 && !p) return 'Order never matters, so start with any lamp you are sure of.';
  if (B.name === 'Key') return 'Gaps have no lamp, so there is less to flip near them.';
  if (B.name === 'Heart') return 'A mirror picture has a mirror answer: work out one half!';
  if (B.name === 'Kite') return 'Arrows to the corners? That lamp flips its corners instead.';
  if (B.name === 'Sword') return 'Side arrows? That lamp flips its whole row.';
  return '';
}
function showTip() { const t = state === 'play' || state === 'paused' ? tipText() : ''; $('tip').textContent = t; $('tip').hidden = !t; }
function start(i: number) {
  load(i); state = 'play'; hideAll(); $('hud').hidden = false; $('tools').hidden = false; setPlaying(true);
  banner(i < FIRST_PICTURE ? `Level ${i + 1} · ${B.name}` : B.name); showTip();
  localStorage.setItem(`${KEY}.last`, String(i));
}
function win() {
  winTimer = 0;
  if (state !== 'play' || grid.some(Boolean)) return;
  state = 'won'; sfx('win');
  const p = history.length, L = B, s = stars(p, L.par, hinted), hadPictures = isOpen(FIRST_PICTURE, store.stars);
  const st = store.stars, bs = store.best, prevStars = st[li] || 0, prev = bs[li] || 0;
  if (s > prevStars) { st[li] = s; store.stars = st; }
  if (!prev || p < prev) { bs[li] = p; store.best = bs; }
  $('end-title').textContent = solvedCount() === BOARDS.length ? 'Every light is out!' : 'Lights off!';
  $('end-stars').innerHTML = '★'.repeat(s) + `<i>${'★'.repeat(3 - s)}</i>`;
  for (let k = 0; k < s; k++) setTimeout(() => sfx('star', k), 500 + k * 180);
  $('end-text').textContent = `${p} ${p === 1 ? 'press' : 'presses'}. Par is ${L.par}.` +
    (s === 3 ? ' Perfect!' : hinted && p <= L.par + 3 ? ' Solve it without a hint for ★★★.' : ` Finish in ${s === 2 ? L.par : L.par + 3} presses for ${s === 2 ? '★★★' : '★★'}.`) +
    (prev && p < prev ? ` New best (was ${prev}).` : '');
  const opened = !hadPictures && isOpen(FIRST_PICTURE, store.stars), next = afterThis();
  if (opened) $('end-text').textContent += ' Picture boards are open!';
  $('end-pics').hidden = !opened;
  $('end-next').hidden = next < 0;
  $('end-next').textContent = next < 0 ? '' : next < FIRST_PICTURE ? (li < FIRST_PICTURE ? 'Next level' : `Back to level ${next + 1}`) : next === FIRST_PICTURE ? 'Open the pictures' : `Next: ${BOARDS[next].name}`;
  $('end-retry').textContent = s === 3 ? 'Play again' : 'Try for fewer presses';
  $('tools').hidden = true; $('tip').hidden = true;
  show('end');
}
/** The board after this one in its set, or else whatever is still unsolved. */
function afterThis() { const i = li + 1; return i < BOARDS.length && i !== FIRST_PICTURE && isOpen(i, store.stars) ? i : nextUp(store.stars, li); }
function pause() { if (state !== 'play' || winTimer) return; state = 'paused'; setPlaying(false); show('paused'); (document.activeElement as HTMLElement | null)?.blur(); }
function resume() { if (state !== 'paused') return; state = 'play'; hideAll(); setPlaying(true); }
const OVERLAYS = ['menu', 'levels', 'how', 'paused', 'end'];
function show(id: string) { for (const o of OVERLAYS) $(o).hidden = o !== id; $(id).querySelector<HTMLElement>('.btn.primary, .level:not(:disabled)')?.focus({ preventScroll: true }); }
function hideAll() { for (const o of OVERLAYS) $(o).hidden = true; }
function banner(text: string) {
  const b = $('banner');
  if (oy < 120) return;   // no room above the lamps (landscape phones): the HUD already shows the level
  b.style.top = `${Math.max(66, oy - 58)}px`; b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
function syncToggles() { const p = getPrefs(); $('music-btn').setAttribute('aria-pressed', String(p.music)); $('sfx-btn').setAttribute('aria-pressed', String(p.sfx)); }
function openMenu() {
  clearTimeout(winTimer); winTimer = 0;
  state = 'menu'; setPlaying(false); $('hud').hidden = true; $('tools').hidden = true; $('tip').hidden = true;
  load(solvedCount() ? FIRST_PICTURE + 1 : 9);   // a board glows behind the menu
  const done = solvedCount(), total = store.stars.reduce((a, b) => a + (b || 0), 0);
  $('records').textContent = done ? `Solved ${done}/${BOARDS.length} · ${total}/${BOARDS.length * 3} ★` : '';
  $('play').textContent = done ? (upNext() < 0 ? 'Play again' : `Continue: ${label(upNext())}`) : 'Play';
  syncToggles(); show('menu');
}
/** A small drawing of a board's shape, with its lit lamps, for the level list. */
const thumb = (L: typeof B) => `<svg class="thumb" viewBox="0 0 ${L.w} ${L.h}" aria-hidden="true">${L.kind.map((k, i) => k === '.' ? '' : `<rect x="${i % L.w + 0.08}" y="${Math.floor(i / L.w) + 0.08}" width=".84" height=".84" rx=".2" fill="${L.on.includes(i) ? '#ffd966' : '#6a58b0'}"/>`).join('')}</svg>`;
function openLevels() {
  if (state === 'paused') { state = 'menu'; $('hud').hidden = true; $('tools').hidden = true; $('tip').hidden = true; }
  const st = store.stars, bs = store.best;
  const pics = isOpen(FIRST_PICTURE, st);
  $('level-grid').innerHTML = BOARDS.map((L, i) => {
    const ok = isOpen(i, st), s = st[i] || 0, pic = i >= FIRST_PICTURE;
    const head = i === FIRST_PICTURE ? `<h3>Pictures${pics ? '' : ` <em>open after ${PICTURES_AFTER} solved levels</em>`}</h3>` : '';
    return head + `<button class="level" type="button" data-i="${i}" ${ok ? '' : 'disabled'}>${pic ? `${thumb(L)}<em>${L.name}</em>` : `<b>${i + 1}</b><em>${L.name}</em>`}${ok ? `<span class="st">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>${bs[i] ? `<em>best ${bs[i]}</em>` : ''}` : '<span class="lock">🔒</span>'}</button>`;
  }).join('');
  $('level-grid').querySelectorAll<HTMLButtonElement>('.level').forEach(b => b.addEventListener('click', () => { unlock(); sfx('click'); start(Number(b.dataset.i)); }));
  show('levels');
}

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play', () => start(Math.max(0, upNext())));
click('levels-btn', openLevels);
click('levels-back', openMenu);
click('how-btn', () => show('how'));
click('how-close', openMenu);
click('pause', pause);
click('resume', resume);
click('levels-pause', openLevels);
click('quit', openMenu);
click('end-next', () => start(Math.max(0, afterThis())));
click('end-pics', () => start(FIRST_PICTURE));
click('end-retry', () => start(li));
click('end-levels', openLevels);
click('music-btn', () => { setMusic(!getPrefs().music); syncToggles(); });
click('sfx-btn', () => { setSfx(!getPrefs().sfx); syncToggles(); });
$('undo').addEventListener('click', () => { unlock(); undo(); });
$('reset').addEventListener('click', () => { unlock(); restart(); });
$('mark').addEventListener('click', () => { unlock(); setMarking(!marking); $('mark').blur(); });
cv.addEventListener('contextmenu', e => { e.preventDefault(); if (numbered) toggleMark(lampAt(e as PointerEvent)); });
$('hint').addEventListener('click', () => { unlock(); hint(); });

cv.addEventListener('pointerdown', e => {
  unlock();
  if (state !== 'play' || e.button > 0) return;
  const i = lampAt(e); if (i < 0) return;
  showCursor = false; cursor = i;
  doPress(cursor);
});
function lampAt(e: PointerEvent) {
  const c = Math.floor((e.clientX - ox) / C), r = Math.floor((e.clientY - oy) / C);
  return c < 0 || r < 0 || c >= w || r >= h || B.kind[r * w + c] === '.' ? -1 : r * w + c;
}
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { hover = state === 'play' ? lampAt(e) : -1; cv.style.cursor = hover >= 0 ? 'pointer' : ''; } });
cv.addEventListener('pointerleave', () => { hover = -1; });
/** Move the keyboard cursor to the next lamp that way: over gaps, or to the nearest lamp in a later row or column. */
function step(dx: number, dy: number) {
  const x = cursor % w, y = Math.floor(cursor / w);
  let best = -1, cost = Infinity;
  B.kind.forEach((k, i) => {
    const ax = i % w - x, ay = Math.floor(i / w) - y, along = ax * dx + ay * dy, side = Math.abs(dx ? ay : ax);
    if (k !== '.' && along > 0 && (!side || !dx) && along + side * 3 < cost) { best = i; cost = along + side * 3; }
  });
  if (best >= 0) cursor = best;
}
addEventListener('keydown', e => {
  unlock();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') return pause(); if (state === 'paused') return resume(); if (!$('how').hidden) return openMenu(); if (!$('levels').hidden) return openMenu(); }
  if (state === 'won' && (e.code === 'Enter' || e.code === 'Space') && document.activeElement === document.body) { e.preventDefault(); ($('end-next').hidden ? $('end-retry') : $('end-next')).click(); return; }
  if (state !== 'play') return;
  const mv: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  if (mv[e.code]) { e.preventDefault(); const [dx, dy] = mv[e.code]; if (showCursor) step(dx, dy); showCursor = true; hover = -1; return; }
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); showCursor = true; doPress(cursor); return; }
  if (e.code === 'KeyZ' || e.code === 'KeyU' || e.code === 'Backspace') { e.preventDefault(); undo(); }
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyH') hint();
  if (e.code === 'KeyX' && showCursor) toggleMark(cursor);
});
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
(window as unknown as Record<string, unknown>).__flip = {
  get state() { return state; }, get level() { return li; }, get grid() { return grid; }, get presses() { return history.length; }, get clue() { return clue; }, get marks() { return [...marks]; },
  get layout() { return { C, ox, oy, w, h }; }, solution: () => solveOn(B.reach, grid), start,
};

resize(); openMenu();
requestAnimationFrame(frame);

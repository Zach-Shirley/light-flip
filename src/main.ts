import './style.css';
import { LEVELS, press, solve, stars } from './engine';
import { getPrefs, setMusic, setPlaying, setSfx, sfx, unlock } from './audio';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>('scene');
const g = cv.getContext('2d')!;
const KEY = 'light-flip';
const SKIP = 3;   // how many unsolved levels you can play ahead
const store = {
  get stars(): number[] { try { const v = JSON.parse(localStorage.getItem(`${KEY}.stars`) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
  set stars(v: number[]) { localStorage.setItem(`${KEY}.stars`, JSON.stringify(v)); },
  get best(): number[] { try { const v = JSON.parse(localStorage.getItem(`${KEY}.best`) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } },
  set best(v: number[]) { localStorage.setItem(`${KEY}.best`, JSON.stringify(v)); },
};
const solvedCount = () => store.stars.filter(Boolean).length;
const firstUnsolved = () => { const s = store.stars; let i = 0; while (i < LEVELS.length && s[i]) i++; return Math.min(LEVELS.length - 1, i); };
const isOpen = (i: number) => { const s = store.stars; let unsolvedBefore = 0; for (let k = 0; k < i; k++) if (!s[k]) unsolvedBefore++; return unsolvedBefore < SKIP; };

type State = 'menu' | 'play' | 'paused' | 'won';
let state = 'menu' as State;
let li = 0, n = 3;
let grid = new Uint8Array(9);
let history: number[] = [];
let hinted = false, hintCell = -1;
let cursor = 4, showCursor = false;
let glow = new Float32Array(9);       // eases each lamp between off (0) and on (1)
const ripples: { i: number; t: number }[] = [];
let W = 0, H = 0, dpr = 1, C = 60, ox = 0, oy = 0, clock = 0, last = performance.now();
let winTimer = 0;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  layout();
}
function layout() {
  C = Math.floor(Math.min((W - 24) / n, (H - 150) / n, 110));
  ox = Math.round(W / 2 - (C * n) / 2);
  oy = Math.round(64 + (H - 64 - 70 - C * n) / 2);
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
  const gl = g.createRadialGradient(W / 2, oy + (C * n) / 2, 0, W / 2, oy + (C * n) / 2, C * n);
  gl.addColorStop(0, `rgba(255, 210, 110, ${0.05 + 0.18 * lit / (n * n)})`); gl.addColorStop(1, 'rgba(255,210,110,0)');
  g.fillStyle = gl; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.04)'; rr(ox - 10, oy - 10, C * n + 20, C * n + 20, 22); g.fill();
  const pad = Math.max(3, C * 0.08);
  for (let i = 0; i < n * n; i++) {
    glow[i] += ((grid[i] ? 1 : 0) - glow[i]) * Math.min(1, dt * 14);
    const x = ox + (i % n) * C + pad, y = oy + Math.floor(i / n) * C + pad, s = C - pad * 2, v = glow[i];
    if (v > 0.02) { g.shadowColor = `rgba(255, 210, 100, ${v * 0.9})`; g.shadowBlur = C * 0.4 * v; }
    const lg = g.createLinearGradient(x, y, x, y + s);
    lg.addColorStop(0, mix('#33285c', '#fff3b0', v)); lg.addColorStop(1, mix('#241b46', '#ffc94a', v));
    g.fillStyle = lg; rr(x, y, s, s, s * 0.24); g.fill();
    g.shadowBlur = 0;
    // a little filament mark on lit lamps, a dim ring on dark ones (so on/off doesn't rely on colour alone)
    g.strokeStyle = v > 0.5 ? 'rgba(180, 110, 0, 0.45)' : 'rgba(255,255,255,0.12)'; g.lineWidth = Math.max(2, s * 0.05);
    if (v > 0.5) { g.beginPath(); g.moveTo(x + s * 0.35, y + s * 0.55); g.lineTo(x + s * 0.45, y + s * 0.42); g.lineTo(x + s * 0.55, y + s * 0.58); g.lineTo(x + s * 0.65, y + s * 0.45); g.stroke(); }
    else { g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.16, 0, 7); g.stroke(); }
    if (i === hintCell && state === 'play') { const p = 0.5 + 0.5 * Math.sin(clock * 6); g.strokeStyle = `rgba(120, 220, 255, ${0.5 + p * 0.5})`; g.lineWidth = 4; rr(x - 3, y - 3, s + 6, s + 6, s * 0.26); g.stroke(); }
    if (showCursor && i === cursor && state === 'play') { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.setLineDash([6, 5]); rr(x - 5, y - 5, s + 10, s + 10, s * 0.28); g.stroke(); g.setLineDash([]); }
  }
  for (const r of ripples) {
    const x = ox + (r.i % n) * C + C / 2, y = oy + Math.floor(r.i / n) * C + C / 2;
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
function doPress(i: number, record = true) {
  if (state !== 'play' || winTimer) return;
  press(grid, n, i);
  if (record) history.push(i);
  ripples.push({ i, t: 0 });
  sfx('flip', i);
  if (hintCell === i) hintCell = -1;
  hud();
  if (!grid.some(Boolean)) { winTimer = window.setTimeout(win, 550); setPlaying(false); }
}
function undo() {
  if (state !== 'play' || winTimer || !history.length) return;
  const i = history.pop()!; press(grid, n, i); ripples.push({ i, t: 0.3 }); sfx('undo'); hintCell = -1; hud();
}
function restart() {
  if (state !== 'play' || winTimer || !history.length) return;
  load(li, false); sfx('undo');
}
function hint() {
  if (state !== 'play' || winTimer) return;
  const sol = solve(n, grid);
  if (!sol || !sol.length) return;
  hintCell = sol.includes(cursor) && showCursor ? cursor : sol[Math.floor(sol.length / 2)];
  hinted = true; sfx('hint'); hud();
}
function hud() {
  $('h-level').textContent = W < 460 ? `Lv ${li + 1}` : `${li + 1} · ${n}×${n}`;
  $('h-presses').textContent = String(history.length);
  $('h-par').textContent = String(LEVELS[li].par);
  $<HTMLButtonElement>('undo').disabled = !history.length;
  $<HTMLButtonElement>('reset').disabled = !history.length;
  $('hint').textContent = hinted ? '💡 Hint (★★ max)' : '💡 Hint';
}
function load(i: number, fresh = true) {
  clearTimeout(winTimer); winTimer = 0;
  li = i; const L = LEVELS[i]; n = L.n;
  grid = new Uint8Array(n * n); for (const k of L.on) grid[k] = 1;
  if (fresh || glow.length !== n * n) { glow = new Float32Array(n * n); grid.forEach((v, k) => (glow[k] = v)); }
  history = []; hintCell = -1; if (fresh) hinted = false;
  cursor = Math.floor((n * n) / 2);
  layout(); hud();
}
function start(i: number) {
  load(i); state = 'play'; hideAll(); $('hud').hidden = false; $('tools').hidden = false; setPlaying(true);
  banner(`Level ${i + 1} · ${n}×${n}`);
  localStorage.setItem(`${KEY}.last`, String(i));
}
function win() {
  winTimer = 0;
  if (state !== 'play' || grid.some(Boolean)) return;
  state = 'won'; sfx('win');
  const p = history.length, L = LEVELS[li], s = stars(p, L.par, hinted);
  const st = store.stars, bs = store.best, prevStars = st[li] || 0, prev = bs[li] || 0;
  if (s > prevStars) { st[li] = s; store.stars = st; }
  if (!prev || p < prev) { bs[li] = p; store.best = bs; }
  $('end-title').textContent = li === LEVELS.length - 1 && solvedCount() === LEVELS.length ? 'Every light is out!' : 'Lights off!';
  $('end-stars').innerHTML = '★'.repeat(s) + `<i>${'★'.repeat(3 - s)}</i>`;
  for (let k = 0; k < s; k++) setTimeout(() => sfx('star', k), 500 + k * 180);
  $('end-text').textContent = `${p} ${p === 1 ? 'press' : 'presses'}. Par is ${L.par}.` +
    (s === 3 ? ' Perfect!' : hinted && p <= L.par + 3 ? ' Solve it without a hint for ★★★.' : ` Finish in ${s === 2 ? L.par : L.par + 3} presses for ${s === 2 ? '★★★' : '★★'}.`) +
    (prev && p < prev ? ` New best (was ${prev}).` : '');
  $('end-next').hidden = li >= LEVELS.length - 1;
  $('end-retry').textContent = s === 3 ? 'Play again' : 'Try for fewer presses';
  $('tools').hidden = true;
  show('end');
}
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
  state = 'menu'; setPlaying(false); $('hud').hidden = true; $('tools').hidden = true;
  load(Math.min(LEVELS.length - 1, 9));   // a 5×5 board glows behind the menu
  const done = solvedCount(), total = store.stars.reduce((a, b) => a + (b || 0), 0);
  $('records').textContent = done ? `Solved ${done}/${LEVELS.length} · ${total}/${LEVELS.length * 3} ★` : '';
  $('play').textContent = done ? (done === LEVELS.length ? 'Play again' : `Continue: level ${firstUnsolved() + 1}`) : 'Play';
  syncToggles(); show('menu');
}
function openLevels() {
  if (state === 'paused') { state = 'menu'; $('hud').hidden = true; $('tools').hidden = true; }
  const st = store.stars, bs = store.best;
  $('level-grid').innerHTML = LEVELS.map((L, i) => {
    const ok = isOpen(i) || !!st[i], s = st[i] || 0;
    return `<button class="level" type="button" data-i="${i}" ${ok ? '' : 'disabled'}><b>${i + 1}</b><em>${L.n}×${L.n}</em>${ok ? `<span class="st">${'★'.repeat(s)}<i>${'★'.repeat(3 - s)}</i></span>${bs[i] ? `<em>best ${bs[i]}</em>` : ''}` : '<span class="lock">🔒</span>'}</button>`;
  }).join('');
  $('level-grid').querySelectorAll<HTMLButtonElement>('.level').forEach(b => b.addEventListener('click', () => { unlock(); sfx('click'); start(Number(b.dataset.i)); }));
  show('levels');
}

const click = (id: string, fn: () => void) => $(id).addEventListener('click', () => { unlock(); sfx('click'); fn(); });
click('play', () => start(solvedCount() === LEVELS.length ? 0 : firstUnsolved()));
click('levels-btn', openLevels);
click('levels-back', openMenu);
click('how-btn', () => show('how'));
click('how-close', () => { localStorage.setItem(`${KEY}.seenHow`, '1'); openMenu(); });
click('pause', pause);
click('resume', resume);
click('levels-pause', openLevels);
click('quit', openMenu);
click('end-next', () => start(Math.min(LEVELS.length - 1, li + 1)));
click('end-retry', () => start(li));
click('end-levels', openLevels);
click('music-btn', () => { setMusic(!getPrefs().music); syncToggles(); });
click('sfx-btn', () => { setSfx(!getPrefs().sfx); syncToggles(); });
$('undo').addEventListener('click', () => { unlock(); undo(); });
$('reset').addEventListener('click', () => { unlock(); restart(); });
$('hint').addEventListener('click', () => { unlock(); hint(); });

cv.addEventListener('pointerdown', e => {
  unlock();
  if (state !== 'play') return;
  const c = Math.floor((e.clientX - ox) / C), r = Math.floor((e.clientY - oy) / C);
  if (c < 0 || r < 0 || c >= n || r >= n) return;
  showCursor = false; cursor = r * n + c;
  doPress(cursor);
});
addEventListener('keydown', e => {
  unlock();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') return pause(); if (state === 'paused') return resume(); if (!$('how').hidden) { localStorage.setItem(`${KEY}.seenHow`, '1'); return openMenu(); } if (!$('levels').hidden) return openMenu(); }
  if (state === 'won' && (e.code === 'Enter' || e.code === 'Space') && document.activeElement === document.body) { e.preventDefault(); ($('end-next').hidden ? $('end-retry') : $('end-next')).click(); return; }
  if (state !== 'play') return;
  const r = Math.floor(cursor / n), c = cursor % n;
  const mv: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
  if (mv[e.code]) { e.preventDefault(); const [dx, dy] = mv[e.code]; if (showCursor) cursor = Math.max(0, Math.min(n - 1, r + dy)) * n + Math.max(0, Math.min(n - 1, c + dx)); showCursor = true; return; }
  if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); showCursor = true; doPress(cursor); return; }
  if (e.code === 'KeyZ' || e.code === 'KeyU' || e.code === 'Backspace') { e.preventDefault(); undo(); }
  if (e.code === 'KeyR') restart();
  if (e.code === 'KeyH') hint();
});
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
(window as unknown as Record<string, unknown>).__flip = {
  get state() { return state; }, get level() { return li; }, get grid() { return grid; }, get presses() { return history.length; },
  get layout() { return { C, ox, oy, n }; }, solution: () => solve(n, grid), start,
};

resize();
if (!localStorage.getItem(`${KEY}.seenHow`)) { openMenu(); show('how'); } else openMenu();
requestAnimationFrame(frame);

// Light Flip rules: a square grid of lamps. Pressing a lamp flips it and the lamps
// directly above, below, left and right of it (on becomes off, off becomes on).
// Switch every lamp off. Each level is made by pressing random lamps from all-off,
// so it can always be solved; linear algebra over on/off (mod 2) finds the fewest presses.

import { PICTURES } from './pictures';
import { cluesFor } from './clues';

export interface Level { n: number; on: number[]; par: number }

/** Any board: w × h squares, some of them gaps, and for each lamp the list of lamps a press there flips. */
export interface Layout { w: number; h: number; kind: string[]; reach: number[][]; on: number[]; par: number; name: string }

/** Read a picture map ('.' gap, 'o' lamp, 'x' corner lamp, '-' row lamp; capitals and '=' start lit). */
export function readMap(map: string[]) {
  const h = map.length, w = map[0].length, all = [...map.join('')];
  const kind = all.map(c => c === '=' ? '-' : c.toLowerCase()), on = [...all.keys()].filter(i => 'OX='.includes(all[i]));
  const reach = kind.map((k, i) => {
    if (k === '.') return [];
    const r = Math.floor(i / w), c = i % w, out = [i];
    if (k === '-') { for (let x = 0; x < w; x++) if (x !== c && kind[r * w + x] !== '.') out.push(r * w + x); return out; }
    for (const [dx, dy] of k === 'x' ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const x = c + dx, y = r + dy;
      if (x >= 0 && y >= 0 && x < w && y < h && kind[y * w + x] !== '.') out.push(y * w + x);
    }
    return out;
  });
  return { w, h, kind, on, reach };
}
const square = (n: number) => readMap(Array(n).fill('o'.repeat(n)));

export function press(grid: Uint8Array, n: number, i: number) {
  const r = Math.floor(i / n), c = i % n;
  grid[i] ^= 1;
  if (r > 0) grid[i - n] ^= 1;
  if (r < n - 1) grid[i + n] ^= 1;
  if (c > 0) grid[i - 1] ^= 1;
  if (c < n - 1) grid[i + 1] ^= 1;
}

/** Fewest presses that switch every lamp off on a full square, or null if it can't be done. */
export const solve = (n: number, on: ArrayLike<number>) => solveOn(square(n).reach, on);

/** The same for any board, given what each press flips. */
export function solveOn(reach: number[][], on: ArrayLike<number>): number[] | null {
  const N = reach.length;
  // rows: one equation per lamp; columns: one unknown per press, plus the lamp's state
  const m: Uint8Array[] = Array.from({ length: N }, () => new Uint8Array(N + 1));
  reach.forEach((hit, j) => { for (const i of hit) m[i][j] = 1; });
  for (let i = 0; i < N; i++) m[i][N] = on[i] ? 1 : 0;
  const pivotCol: number[] = [];
  let rank = 0;
  for (let col = 0; col < N && rank < N; col++) {
    let p = -1;
    for (let r = rank; r < N; r++) if (m[r][col]) { p = r; break; }
    if (p < 0) continue;
    [m[rank], m[p]] = [m[p], m[rank]];
    for (let r = 0; r < N; r++) if (r !== rank && m[r][col]) for (let k = col; k <= N; k++) m[r][k] ^= m[rank][k];
    pivotCol.push(col); rank++;
  }
  for (let r = rank; r < N; r++) if (m[r][N]) return null;   // no solution
  const free = [...Array(N).keys()].filter(c => reach[c].length && !pivotCol.includes(c));   // gaps are never pressed
  let best: number[] | null = null;
  // try every setting of the free presses (at most 2^4 for these boards) and keep the shortest
  for (let mask = 0; mask < 1 << free.length; mask++) {
    const x = new Uint8Array(N);
    free.forEach((c, k) => { x[c] = (mask >> k) & 1; });
    for (let r = rank - 1; r >= 0; r--) {
      const pc = pivotCol[r];
      let v = m[r][N];
      for (const c of free) if (m[r][c] && x[c]) v ^= 1;
      x[pc] = v;
    }
    const presses = [...x.keys()].filter(i => x[i] && reach[i].length);
    if (!best || presses.length < best.length) best = presses;
  }
  return best;
}

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

/** Make a level: press `k` different random lamps from all-off. */
export function makeLevel(n: number, k: number, seed: number): Level {
  const r = rng(seed), g = new Uint8Array(n * n), picked = new Set<number>();
  while (picked.size < k) picked.add(Math.floor(r() * n * n));
  for (const i of picked) press(g, n, i);
  if (!g.some(Boolean)) return makeLevel(n, k, seed + 7);   // presses cancelled out: try again
  const on = [...g.keys()].filter(i => g[i]);
  return { n, on, par: solve(n, g)!.length };
}

// 30 levels: grids grow from 3×3 to 7×7, with more scrambling presses as they go
const PLAN: [number, number][] = [
  [3, 1], [3, 2], [3, 3], [3, 4], [4, 3], [4, 4],
  [4, 5], [4, 6], [5, 4], [5, 5], [5, 6], [5, 7],
  [5, 8], [5, 9], [5, 10], [6, 6], [6, 7], [6, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [7, 8], [7, 9],
  [7, 10], [7, 11], [7, 12], [7, 13], [7, 14], [7, 16],
];
// ...then ordered by par (the real difficulty), smaller grids first on ties
export const LEVELS: Level[] = PLAN.map(([n, k], i) => makeLevel(n, k, 1000 + i * 31)).sort((a, b) => a.par - b.par || a.n - b.n);

export function stars(presses: number, par: number, hinted: boolean) {
  const s = presses <= par ? 3 : presses <= par + 3 ? 2 : 1;
  return hinted ? Math.min(2, s) : s;
}

/** Every board in the game: the 30 squares first (0-29, as saved from the start), then the pictures. */
export const FIRST_PICTURE = LEVELS.length;
export const BOARDS: Layout[] = [
  ...LEVELS.map(L => ({ ...square(L.n), on: L.on, par: L.par, name: `${L.n}×${L.n}` })),
  ...PICTURES.map(p => ({ ...readMap(p.map), par: p.par, name: p.name })),
];
/** From this square on, some lamps carry a number: how many presses the answer has on that lamp and the ones it touches. */
export const FIRST_CLUES = 6;
const made = new Map<number, number[]>();
/** The numbers on board i, one per lamp, -1 for none. */
export function clues(i: number): number[] {
  const B = BOARDS[i];
  if (i < FIRST_CLUES || i >= FIRST_PICTURE) return B.kind.map(() => -1);
  if (!made.has(i)) { const lit = B.kind.map((_, k) => B.on.includes(k) ? 1 : 0); made.set(i, cluesFor(B.reach, lit, solveOn(B.reach, lit)!, rng, i)); }
  return made.get(i)!;
}
/** Solving this many squares opens the pictures. */
export const PICTURES_AFTER = 5;
const AHEAD = 3;   // how many unsolved boards you can play ahead
/** May this board be played, given the stars so far? Squares and pictures each open a few at a time. */
export function isOpen(i: number, stars: ArrayLike<number>) {
  if (stars[i]) return true;
  const from = i < FIRST_PICTURE ? 0 : FIRST_PICTURE;
  if (from) { let squares = 0; for (let k = 0; k < FIRST_PICTURE; k++) if (stars[k]) squares++; if (squares < PICTURES_AFTER) return false; }
  let unsolved = 0; for (let k = from; k < i; k++) if (!stars[k]) unsolved++;
  return unsolved < AHEAD;
}
/** The next board to play: carry on in the set you last played, then the other one. */
export function nextUp(stars: ArrayLike<number>, last: number) {
  const find = (a: number, b: number) => { for (let i = a; i < b; i++) if (!stars[i] && isOpen(i, stars)) return i; return -1; };
  const squares = find(0, FIRST_PICTURE), pics = find(FIRST_PICTURE, BOARDS.length);
  const first = last >= FIRST_PICTURE ? pics : squares, second = last >= FIRST_PICTURE ? squares : pics;
  return first >= 0 ? first : second;
}

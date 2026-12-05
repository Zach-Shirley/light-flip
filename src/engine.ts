// Light Flip rules: a square grid of lamps. Pressing a lamp flips it and the lamps
// directly above, below, left and right of it (on becomes off, off becomes on).
// Switch every lamp off. Each level is made by pressing random lamps from all-off,
// so it can always be solved; linear algebra over on/off (mod 2) finds the fewest presses.

export interface Level { n: number; on: number[]; par: number }

export function press(grid: Uint8Array, n: number, i: number) {
  const r = Math.floor(i / n), c = i % n;
  grid[i] ^= 1;
  if (r > 0) grid[i - n] ^= 1;
  if (r < n - 1) grid[i + n] ^= 1;
  if (c > 0) grid[i - 1] ^= 1;
  if (c < n - 1) grid[i + 1] ^= 1;
}

/** Fewest presses that switch every lamp off, or null if it can't be done. */
export function solve(n: number, on: ArrayLike<number>): number[] | null {
  const N = n * n;
  // rows: one equation per lamp; columns: one unknown per press, plus the lamp's state
  const m: Uint8Array[] = [];
  for (let i = 0; i < N; i++) {
    const row = new Uint8Array(N + 1);
    const r = Math.floor(i / n), c = i % n;
    row[i] = 1;
    if (r > 0) row[i - n] = 1;
    if (r < n - 1) row[i + n] = 1;
    if (c > 0) row[i - 1] = 1;
    if (c < n - 1) row[i + 1] = 1;
    row[N] = on[i] ? 1 : 0;
    m.push(row);
  }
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
  const free = [...Array(N).keys()].filter(c => !pivotCol.includes(c));
  let best: number[] | null = null;
  // try every setting of the free presses (at most 2^4 for these sizes) and keep the shortest
  for (let mask = 0; mask < 1 << free.length; mask++) {
    const x = new Uint8Array(N);
    free.forEach((c, k) => { x[c] = (mask >> k) & 1; });
    for (let r = rank - 1; r >= 0; r--) {
      const pc = pivotCol[r];
      let v = m[r][N];
      for (const c of free) if (m[r][c] && x[c]) v ^= 1;
      x[pc] = v;
    }
    const presses = [...x.keys()].filter(i => x[i]);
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

import { describe, it, expect } from 'vitest';
import { BOARDS, FIRST_PICTURE, isOpen, LEVELS, makeLevel, nextUp, press, readMap, solve, solveOn, stars } from '../src/engine';
import { PICTURES } from '../src/pictures';

describe('light flip', () => {
  it('a press flips the lamp and its four neighbours (fewer at edges)', () => {
    const g = new Uint8Array(9); press(g, 3, 4); expect([...g]).toEqual([0, 1, 0, 1, 1, 1, 0, 1, 0]);
    const h = new Uint8Array(9); press(h, 3, 0); expect([...h]).toEqual([1, 1, 0, 1, 0, 0, 0, 0, 0]);
  });
  it('pressing twice undoes it', () => { const g = new Uint8Array(16); press(g, 4, 5); press(g, 4, 5); expect(g.some(Boolean)).toBe(false); });
  it('every level starts with lamps on, and its par solution switches them all off', () => {
    for (const L of LEVELS) {
      const g = new Uint8Array(L.n * L.n); for (const i of L.on) g[i] = 1;
      expect(L.on.length).toBeGreaterThan(0);
      const sol = solve(L.n, g)!;
      expect(sol.length).toBe(L.par);
      for (const i of sol) press(g, L.n, i);
      expect(g.some(Boolean)).toBe(false);
    }
  });
  it('the solver finds the fewest presses (checked by brute force on 3×3 and 4×4)', () => {
    for (let s = 0; s < 20; s++) for (const n of [3, 4]) {
      const L = makeLevel(n, 2 + (s % 5), 77 + s);
      const N = n * n; let best = Infinity;
      for (let mask = 0; mask < 1 << N; mask++) {
        const g = new Uint8Array(N); for (const i of L.on) g[i] = 1;
        let c = 0; for (let i = 0; i < N; i++) if (mask >> i & 1) { press(g, n, i); c++; }
        if (!g.some(Boolean)) best = Math.min(best, c);
      }
      expect(L.par).toBe(best);
    }
  });
  it('some 4×4 and 5×5 patterns have no solution, and the solver says so', () => {
    const g = new Uint8Array(25); g[0] = 1;   // a single corner lamp on 5×5 can't be switched off alone
    expect(solve(5, g)).toBeNull();
  });
  it('levels start small and are ordered by par', () => {
    expect(LEVELS[0].n).toBe(3); expect(LEVELS.some(L => L.n === 7)).toBe(true);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].par).toBeGreaterThanOrEqual(LEVELS[i - 1].par);
  });
  it('stars', () => { expect(stars(5, 5, false)).toBe(3); expect(stars(8, 5, false)).toBe(2); expect(stars(9, 5, false)).toBe(1); expect(stars(5, 5, true)).toBe(2); });
});

describe('pictures', () => {
  const lamps = (B: (typeof BOARDS)[number]) => B.reach.map((_, i) => B.on.includes(i) ? 1 : 0);
  it('gaps are never flipped, corner lamps flip corners and row lamps flip their row', () => {
    const m = readMap(['oo.', 'oxo', '-.o']);
    expect(m.reach[2]).toEqual([]); expect([...m.reach[0]].sort()).toEqual([0, 1, 3]);
    expect([...m.reach[4]].sort()).toEqual([0, 4, 6, 8]); expect([...m.reach[6]].sort()).toEqual([6, 8]);
  });
  it('the squares kept their places, and every picture is solved in exactly its par', () => {
    expect(FIRST_PICTURE).toBe(30); expect(BOARDS.length).toBe(48);
    LEVELS.forEach((L, i) => { expect(BOARDS[i].on).toEqual(L.on); expect(BOARDS[i].par).toBe(L.par); });
    for (const p of PICTURES) {
      expect(new Set(p.map.map(r => r.length)).size, p.name).toBe(1);
      const B = BOARDS.find(b => b.name === p.name)!, g = lamps(B), sol = solveOn(B.reach, g)!;
      expect(sol.length, p.name).toBe(p.par);
      for (const i of sol) for (const j of B.reach[i]) g[j] ^= 1;
      expect(g.some(Boolean), p.name).toBe(false);
    }
  });
  it('the tip is true: a mirror picture has a mirror answer', () => {
    for (const p of PICTURES) {
      const B = BOARDS.find(b => b.name === p.name)!, flip = (i: number) => Math.floor(i / B.w) * B.w + B.w - 1 - i % B.w;
      if (!p.map.every(r => [...r].reverse().join('') === r)) continue;
      const sol = solveOn(B.reach, lamps(B))!; expect(sol.map(flip).sort(), p.name).toEqual([...sol].sort());
    }
  });
  it('pictures open after five squares, three at a time, and Continue stays in the set last played', () => {
    const s: number[] = []; expect(isOpen(2, s)).toBe(true); expect(isOpen(3, s)).toBe(false);
    for (let i = 0; i < 4; i++) s[i] = 1; expect(isOpen(30, s)).toBe(false);
    s[4] = 1; expect(isOpen(30, s) && isOpen(32, s)).toBe(true); expect(isOpen(33, s)).toBe(false);
    expect(nextUp(s, 4)).toBe(5); expect(nextUp(s, 30)).toBe(30);
    for (let i = 0; i < 30; i++) s[i] = 1; expect(nextUp(s, 29)).toBe(30);
    for (let i = 30; i < 48; i++) s[i] = 1; expect(nextUp(s, 47)).toBe(-1);
  });
});

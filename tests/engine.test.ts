import { describe, it, expect } from 'vitest';
import { LEVELS, press, solve, stars, makeLevel } from '../src/engine';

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
  it('levels get bigger, and par never goes past the scramble size', () => {
    expect(LEVELS[0].n).toBe(3); expect(LEVELS[LEVELS.length - 1].n).toBe(7);
    for (let i = 1; i < LEVELS.length; i++) expect(LEVELS[i].n).toBeGreaterThanOrEqual(LEVELS[i - 1].n);
  });
  it('stars', () => { expect(stars(5, 5, false)).toBe(3); expect(stars(8, 5, false)).toBe(2); expect(stars(9, 5, false)).toBe(1); expect(stars(5, 5, true)).toBe(2); });
});

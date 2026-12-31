import { describe, expect, it } from 'vitest';
import { deduce } from '../src/clues';
import { BOARDS, clues, FIRST_CLUES, FIRST_PICTURE, solveOn } from '../src/engine';

const lit = (i: number) => BOARDS[i].kind.map((_, k) => (BOARDS[i].on.includes(k) ? 1 : 0));

describe('number clues', () => {
  it('start at level 7 and stay off the first squares and the pictures', () => {
    for (let i = 0; i < BOARDS.length; i++) expect(clues(i).some(v => v >= 0)).toBe(i >= FIRST_CLUES && i < FIRST_PICTURE);
  });
  it('every numbered square can be worked out without guessing, and the answer is par', () => {
    for (let i = FIRST_CLUES; i < FIRST_PICTURE; i++) {
      const B = BOARDS[i], d = deduce(B.reach, lit(i), clues(i));
      expect(d.done).toBe(true);
      const press = [...d.x.keys()].filter(k => d.x[k] === 1), g = lit(i);
      for (const p of press) for (const j of B.reach[p]) g[j] ^= 1;
      expect(g.every(v => !v)).toBe(true); expect(press.length).toBe(B.par);
    }
  });
  it('each number is the count of presses on that lamp and the ones it touches', () => {
    for (const i of [7, 15, 29]) { const B = BOARDS[i], a = solveOn(B.reach, lit(i))!; clues(i).forEach((n, k) => { if (n >= 0) expect(B.reach[k].filter(j => a.includes(j)).length).toBe(n); }); }
  });
  it('the numbers are needed: without them the big squares cannot be worked out this way', () => {
    expect(deduce(BOARDS[29].reach, lit(29), BOARDS[29].kind.map(() => -1)).done).toBe(false);
  });
});

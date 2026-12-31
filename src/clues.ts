// Number clues for the bigger squares. A number says how many presses the shortest answer has on that lamp and the
// lamps touching it. Clues are taken away one by one for as long as the board can still be worked out without guessing,
// using only the reasoning a player can do: count around a number, and "a lit lamp needs an odd number of presses near it".

/** Work a board out from its clues. Gives each lamp 1 (press), 0 (leave) or -1 (can't tell), and how many passes it took. */
export function deduce(reach: number[][], lit: ArrayLike<number>, clue: ArrayLike<number>) {
  const x = new Int8Array(reach.length).fill(-1);
  let rounds = 0;
  for (let changed = true; changed;) {
    changed = false; rounds++;
    for (let i = 0; i < reach.length; i++) {
      const open = reach[i].filter(j => x[j] < 0), have = reach[i].filter(j => x[j] === 1).length;
      if (!open.length) continue;
      let v = -1;
      if (clue[i] >= 0 && clue[i] === have) v = 0;                                  // the number is already met
      else if (clue[i] >= 0 && clue[i] - have === open.length) v = 1;               // every lamp left is needed
      else if (open.length === 1) v = (have + lit[i]) % 2;                          // one left: odd for lit, even for dark
      if (v >= 0) { for (const j of open) x[j] = v; changed = true; }
    }
  }
  return { x, rounds, done: !x.includes(-1) };
}

/** The clue on each lamp (-1 for none). */
export function makeClues(reach: number[][], lit: ArrayLike<number>, answer: number[], rnd: () => number): number[] {
  const need = new Set(answer), full = reach.map(r => r.filter(j => need.has(j)).length), clue = [...full];
  const order = [...clue.keys()];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  for (const i of order) { clue[i] = -1; if (!deduce(reach, lit, clue).done) clue[i] = full[i]; }
  return clue;
}

/** A good set of clues for a board: the best of a few tries (few zeros, short chains), topped up so there is more than one way in. */
export function cluesFor(reach: number[][], lit: ArrayLike<number>, answer: number[], rng: (seed: number) => () => number, seed: number): number[] {
  const need = new Set(answer), full = reach.map(r => r.filter(j => need.has(j)).length), want = Math.round(reach.length / 6);
  let best: number[] = [], top = Infinity;
  for (let t = 0; t < 24; t++) {
    const rnd = rng(seed * 977 + t * 31 + 5), c = makeClues(reach, lit, answer, rnd);
    const spots = [...c.keys()].sort(() => rnd() - 0.5);
    // extra numbers go where there is something to count, and not right beside another number
    for (const i of spots) if (c.filter(v => v >= 0).length < want && c[i] < 0 && full[i] >= 1 && !reach[i].some(j => c[j] >= 0)) c[i] = full[i];
    const score = deduce(reach, lit, c).rounds + 2 * Math.max(0, c.filter(v => v === 0).length - 1);
    if (score < top) { top = score; best = c; }
  }
  return best;
}

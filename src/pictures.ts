// Boards cut into pictures. '.' is a gap, 'o' a lamp, 'x' a corner lamp, '-' a row lamp; a capital (or '=') starts lit.
// Each start was made by pressing a mirror-image set of lamps, so the shortest answer is a mirror picture too
// (except Key and Mug, which aren't the same on both sides). The tests solve every one again.
export interface Picture { name: string; par: number; map: string[] }
export const PICTURES: Picture[] = [
  { name: 'Key', par: 3, map: ['OOO....', 'O.Ooooo', 'OoO.o.o'] },
  { name: 'Heart', par: 3, map: ['.oo.oo.', 'ooOoOoo', 'oOOoOOo', '.oOOOo.', '..OOO..', '...O...'] },
  { name: 'Mug', par: 3, map: ['oOooO..', 'OOOOOOo', 'oOoOO.o', 'ooOOOoo', 'oooOo..'] },
  { name: 'Crown', par: 4, map: ['o..o..o', 'oO.o.Oo', 'OOOOOOO', 'oOoooOo'] },
  { name: 'Tree', par: 4, map: ['...o...', '..oOo..', '.oOoOo.', '..OoO..', '.OOOOO.', 'oOoooOo', '...o...'] },
  { name: 'Fish', par: 4, map: ['..ooo.o', '.OoOOOO', 'OOoOOoo', '.OoOOOO', '..ooo.o'] },
  { name: 'Kite', par: 3, map: ['..x..', '.ooo.', 'OOoOO', '.OoO.', '..X..', '..o..'] },
  { name: 'Ring', par: 5, map: ['.ooooo.', 'Oo...oO', 'O.....O', 'o.....o', 'OO...OO', '.oOOOo.'] },
  { name: 'Boat', par: 5, map: ['...o...', '...Oo..', '...OoO.', '...o...', 'oOooOOo', '.oOOOO.'] },
  { name: 'Cat', par: 5, map: ['o.....o', 'OO...OO', 'oOoOoOo', 'oo.O.oo', 'oOoOoOo', '.OOoOO.'] },
  { name: 'Snowflake', par: 5, map: ['O..O..O', '.X.O.X.', '..oOo..', 'oOOoOOo', '..OoO..', '.x.o.x.', 'o..o..o'] },
  { name: 'Butterfly', par: 6, map: ['OO...OO', 'Oxo.oxO', '.ooooo.', '..OoO..', '.OoooO.', 'oXO.OXo', 'Oo...oO'] },
  { name: 'Sword', par: 4, map: ['..o..', '..O..', '..o..', '..o..', 'O=O=O', '..o..', '..o..'] },
  { name: 'Umbrella', par: 6, map: ['..oOO..', '.OOooo.', 'OoooOOo', '...O...', '...O...', '.O.o...', '.Ooo...'] },
  { name: 'House', par: 6, map: ['...o...', '..OoO..', '.oOoOo.', 'oOOoOOo', '.oo.oo.', '.OO.OO.'] },
  { name: 'Rocket', par: 6, map: ['...O...', '..oOo..', '..O.O..', '..oOo..', '.ooOoo.', 'OO.o.OO'] },
  { name: 'Robot', par: 7, map: ['..OoO..', '..x.x..', '..oOo..', 'O=OOO=O', 'O.oOo.O', '..o.o..', '.oo.oo.'] },
  { name: 'Castle', par: 7, map: ['O.o.o.O', 'oooOooo', '.X-O-X.', '.oOoOo.', '.oO.Oo.', '.OO.OO.'] },
];

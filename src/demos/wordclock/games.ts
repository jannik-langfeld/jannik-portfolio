/** Same games and modes as on the clock, minus the ones that need a second phone or a private screen. */
export const GAMES = [
  { key: 'snake', mode: '1p' }, { key: 'tetris', mode: '1p' }, { key: 'pong', mode: 'bot' }, { key: 'tron', mode: 'bot' },
  { key: 'vier', mode: 'bot' }, { key: 'reaktion', mode: '1p' }, { key: 'flatter', mode: '1p' }, { key: 'herz', mode: '1p' },
  { key: 'mauer', mode: '1p' }, { key: 'lauf', mode: '1p' },
] as const;
export type GameKey = (typeof GAMES)[number]['key'];

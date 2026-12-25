/** Rules of the LEGO Mindstorms mini game. Pure, so tests can check that every level is solvable. */
export type Command = 'F' | 'L' | 'R';
export interface Pose { x: number; y: number; dir: number } // dir: 0 up, 1 right, 2 down, 3 left
export interface Level { start: Pose; goal: [number, number]; walls: [number, number][] }

export const COLS = 6, ROWS = 5, MAX_COMMANDS = 14;

export const levels: Level[] = [
  { start: { x: 0, y: 4, dir: 1 }, goal: [3, 2], walls: [[1, 2], [4, 3], [2, 1]] },
  { start: { x: 0, y: 4, dir: 0 }, goal: [5, 4], walls: [[1, 4], [1, 3], [3, 2], [3, 1], [4, 4]] },
  { start: { x: 0, y: 0, dir: 1 }, goal: [3, 2], walls: [[2, 1], [3, 1], [4, 1], [2, 2], [4, 3], [1, 3], [2, 3]] },
];

/** Applies one command. Returns null if the robot would hit a wall or leave the field. */
export function step(level: Level, p: Pose, c: Command): Pose | null {
  if (c !== 'F') return { ...p, dir: p.dir + (c === 'R' ? 1 : -1) };
  const d = ((p.dir % 4) + 4) % 4;
  const x = p.x + [0, 1, 0, -1][d], y = p.y + [-1, 0, 1, 0][d];
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS || level.walls.some(([a, b]) => a === x && b === y)) return null;
  return { ...p, x, y };
}

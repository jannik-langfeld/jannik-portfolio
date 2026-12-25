/** Loads the original wordclock firmware (compiled to WebAssembly) and gives it a clock, randomness and an LED strip. */
export const Mode = { clock: 0, effect: 1, custom: 2 } as const;
export const Key = { up: 0, down: 1, left: 2, right: 3, a: 4, b: 5 } as const;
/** Order of the enum in scripts/demos/wordclock/bridge.cpp */
const SETTINGS = ['mode', 'color', 'color2', 'colorMode', 'speed', 'effect', 'transition', 'transMs', 'quarter',
  'threeQuarter', 'twenty', 'prefix', 'scroll', 'brightness'] as const;
export type Setting = (typeof SETTINGS)[number];

export interface GameState {
  ph: 'idle' | 'lobby' | 'count' | 'play' | 'pause' | 'over';
  g?: string;
  cd?: number;
  p: { s?: number }[];
  x?: Record<string, unknown>;
  res?: { winner: number; big?: number; record?: boolean };
}

interface Exports {
  memory: WebAssembly.Memory;
  _initialize(): void;
  init(seed: number): void;
  step(): void;
  frame(): number;
  ledCount(): number;
  brightness(): number;
  letterLed(row: number, col: number, half: number): number;
  dotLed(k: number): number;
  gridRow(row: number): number;
  inboxPtr(): number;
  inboxSize(): number;
  wordsAt(hour: number, minute: number): number;
  set(key: number, value: number): void;
  setScrollText(): void;
  replay(): void;
  test(mode: number, color: number, index: number, speed: number): void;
  gameMessage(): void;
  gameKey(key: number, down: number): void;
  milliamps(): number;
  maxMilliamps(): number;
}

export interface Host {
  /** Running time in ms. Stops while the demo is off screen, so games and transitions pause too. */
  millis(): number;
  /** Wall-clock time to show, in seconds; minutes since midnight × 60 is enough. */
  daySeconds(): number;
  random?(): number;
  onState?(state: GameState): void;
}

const ROWS = 10;
/** The firmware treats anything before Nov 2023 as "no time yet"; this is a midnight after that. */
const BASE_DAY = 20000 * 86400;

export async function loadWordclock(source: Promise<Response> | BufferSource, host: Host) {
  const text = new TextDecoder();
  let x!: Exports;
  const view = () => new DataView(x.memory.buffer);
  const str = (ptr: number) => {
    const mem = new Uint8Array(x.memory.buffer);
    return text.decode(mem.subarray(ptr, mem.indexOf(0, ptr)));
  };
  const imports = {
    env: {
      millis: () => host.millis() >>> 0,
      esp_random: () => ((host.random ?? Math.random)() * 2 ** 32) >>> 0,
      onState: (ptr: number, len: number) =>
        host.onState?.(JSON.parse(text.decode(new Uint8Array(x.memory.buffer, ptr, len)))),
    },
    wasi_snapshot_preview1: {
      clock_time_get: (_id: number, _precision: bigint, out: number) => {
        view().setBigUint64(out, BigInt(BASE_DAY + Math.floor(host.daySeconds())) * 1_000_000_000n, true);
        return 0;
      },
      // The C library links these for printf; the demo never writes to a file.
      fd_close: () => 8, fd_seek: () => 8, fd_write: () => 8,
    },
  };
  const bytes = source instanceof Promise ? await (await source).arrayBuffer() : source;
  const { instance } = await WebAssembly.instantiate(bytes, imports);
  x = instance.exports as unknown as Exports;
  x._initialize();
  x.init((imports.env.esp_random() & 0xffff) || 1);

  const send = (value: string) => {
    let data = new TextEncoder().encode(value);
    const max = x.inboxSize() - 1;
    if (data.length > max) data = data.slice(0, max);
    const box = new Uint8Array(x.memory.buffer, x.inboxPtr(), max + 1);
    box.set(data);
    box[data.length] = 0;
  };
  const game = (msg: Record<string, unknown>) => { send(JSON.stringify(msg)); x.gameMessage(); };
  const letters = Array.from({ length: ROWS }, (_, r) => Array.from(str(x.gridRow(r))));

  return {
    letters,
    /** [left LED, right LED] behind each letter, row by row */
    leds: letters.flatMap((row, r) => row.map((_, c) => [x.letterLed(r, c, 0), x.letterLed(r, c, 1)] as const)),
    dots: [0, 1, 2, 3].map((k) => x.dotLed(k)),
    ledCount: x.ledCount(),
    maxMilliamps: x.maxMilliamps(),
    step: () => x.step(),
    /** RGB bytes in strip order, before brightness */
    frame: () => new Uint8Array(x.memory.buffer, x.frame(), x.ledCount() * 3),
    brightness: () => x.brightness(),
    milliamps: () => x.milliamps(),
    words(minuteOfDay: number) {
      return str(x.wordsAt(Math.floor(minuteOfDay / 60), minuteOfDay % 60)).split(';').filter(Boolean).map((w) => {
        const [r, c, n] = w.split(',').map(Number) as [number, number, number];
        return letters[r]!.slice(c, c + n).join('');
      });
    },
    set: (key: Setting, value: number) => x.set(SETTINGS.indexOf(key), value),
    scrollText(value: string) { send(value); x.setScrollText(); },
    replay: () => x.replay(),
    /** mode: 0 off, 1 chase, 2 rows, 3 letters, 4 RGBW */
    test: (mode: number, color = 0xffb46e, speed = 60) => x.test(mode, color, 0, speed),
    startGame(key: string, mode: string) {
      game({ t: 'g.home' });
      game({ t: 'g.open', game: key, mode, name: 'Demo' });
      game({ t: 'g.ready', on: true });
    },
    stopGame: () => game({ t: 'g.home' }),
    key: (key: number, down: boolean) => x.gameKey(key, down ? 1 : 0),
  };
}
export type Wordclock = Awaited<ReturnType<typeof loadWordclock>>;

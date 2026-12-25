/** Draws a frame of the LED strip: the lettered front, or the bare strip behind it. */
import type { Wordclock } from './engine';

const COLS = 11, ROWS = 10;
// Same proportions as the panel in the clock's own web app
const GRID = { x: 0.06, y: 0.06, w: 0.88, h: 0.8 };
const DOTS = { x: 0.42, y: 0.932, w: 0.16 };

export function createPainter(clock: Wordclock, front: HTMLCanvasElement, strip: HTMLCanvasElement) {
  const f = front.getContext('2d')!, s = strip.getContext('2d')!;
  const glow = document.createElement('canvas');
  glow.width = COLS * 2 + 4; glow.height = ROWS + 2; // dark margin, so the light fades out softly
  const g = glow.getContext('2d')!;
  const image = g.createImageData(COLS * 2, ROWS);
  const letters = clock.letters.flat();
  const dotOf = new Map(clock.dots.map((led, k) => [led, k]));
  const cellOf = new Map(clock.leds.flatMap(([a, b], i) => [[a, i * 2], [b, i * 2 + 1]] as const));
  let size = 0;

  /** Centre of LED i as a fraction of the panel */
  const ledPos = (i: number): [number, number] => {
    const dot = dotOf.get(i);
    if (dot !== undefined) return [DOTS.x + (DOTS.w * (dot + 0.5)) / 4, DOTS.y];
    const n = cellOf.get(i)!, cell = n >> 1;
    return [GRID.x + (GRID.w * ((cell % COLS) * 2 + (n & 1) + 0.5)) / (COLS * 2), GRID.y + (GRID.h * (Math.floor(cell / COLS) + 0.5)) / ROWS];
  };
  const positions = Array.from({ length: clock.ledCount }, (_, i) => ledPos(i));

  function resize() {
    const next = Math.round(front.clientWidth * Math.min(devicePixelRatio || 1, 2));
    if (!next || next === size) return;
    size = front.width = front.height = strip.width = strip.height = next;
  }

  /** Screens cannot show 5 % LED brightness legibly, so dark settings are lifted; ratios between LEDs stay true. */
  const level = () => { const b = clock.brightness(); return b ? 0.4 + 0.6 * Math.sqrt(b / 255) : 0; };

  function drawFront() {
    const px = clock.frame(), k = level(), cw = (GRID.w * size) / COLS, ch = (GRID.h * size) / ROWS;
    f.fillStyle = '#0b0b0d'; f.fillRect(0, 0, size, size);
    f.font = `800 ${ch * 0.66}px "Arial Black", "Helvetica Neue", system-ui, sans-serif`;
    f.textAlign = 'center'; f.textBaseline = 'middle';
    const at = (i: number) => [px[i * 3]! * k, px[i * 3 + 1]! * k, px[i * 3 + 2]! * k] as const;
    const css = (c: readonly number[]) => `rgb(${c.map((v) => Math.round(v + 30 * (1 - Math.max(...c) / 255))).join(' ')})`;
    clock.leds.forEach(([a, b], i) => {
      const A = at(a), B = at(b), x = (GRID.x * size) + (i % COLS) * cw, y = GRID.y * size + (Math.floor(i / COLS) + 0.5) * ch;
      const j = Math.floor(i / COLS) * COLS * 2 * 4 + (i % COLS) * 8;
      image.data.set([...A, 255, ...B, 255], j);
      if (Math.max(...A, ...B) < 6) f.fillStyle = '#1d1d21';
      else if (A.every((v, n) => Math.abs(v - B[n]!) < 3)) f.fillStyle = css(A);
      else {
        const grad = f.createLinearGradient(x + cw * 0.2, 0, x + cw * 0.8, 0);
        grad.addColorStop(0, css(A)); grad.addColorStop(1, css(B));
        f.fillStyle = grad;
      }
      f.fillText(letters[i]!, x + cw / 2, y + ch * 0.04);
    });
    // Light spilling over the front: the tiny LED image, scaled up softly
    g.fillRect(0, 0, glow.width, glow.height);
    g.putImageData(image, 2, 1);
    f.globalCompositeOperation = 'lighter'; f.globalAlpha = 0.2; f.imageSmoothingQuality = 'high';
    f.drawImage(glow, GRID.x * size - cw, GRID.y * size - ch, GRID.w * size + cw * 2, GRID.h * size + ch * 2);
    f.globalCompositeOperation = 'source-over'; f.globalAlpha = 1;
    clock.dots.forEach((led) => {
      const c = at(led), [x, y] = positions[led]!;
      f.fillStyle = Math.max(...c) < 6 ? '#1d1d21' : css(c);
      f.beginPath(); f.arc(x * size, y * size, size * 0.0095, 0, 7); f.fill();
    });
  }

  function drawStrip() {
    const px = clock.frame(), k = level(), r = size * 0.0125;
    s.clearRect(0, 0, size, size);
    s.strokeStyle = '#4d3b25'; s.lineWidth = size * 0.035; s.lineJoin = 'round';
    s.beginPath();
    positions.forEach(([x, y], i) => (i ? s.lineTo(x * size, y * size) : s.moveTo(x * size, y * size)));
    s.stroke();
    s.globalCompositeOperation = 'lighter';
    positions.forEach(([x, y], i) => {
      const c = [px[i * 3]! * k, px[i * 3 + 1]! * k, px[i * 3 + 2]! * k];
      if (Math.max(...c) < 6) return;
      s.fillStyle = `rgb(${c.map(Math.round).join(' ')} / .22)`;
      s.beginPath(); s.arc(x * size, y * size, r * 2.6, 0, 7); s.fill();
    });
    s.globalCompositeOperation = 'source-over';
    positions.forEach(([x, y], i) => {
      const c = [px[i * 3]! * k, px[i * 3 + 1]! * k, px[i * 3 + 2]! * k];
      s.fillStyle = '#d9d5cb'; s.fillRect(x * size - r, y * size - r, r * 2, r * 2);
      s.fillStyle = Math.max(...c) < 6 ? '#8d8a80' : `rgb(${c.map(Math.round).join(' ')})`;
      s.beginPath(); s.arc(x * size, y * size, r * 0.78, 0, 7); s.fill();
    });
    s.fillStyle = '#b9a58a'; s.font = `600 ${size * 0.019}px ui-monospace, monospace`; s.textAlign = 'center';
    for (const i of [0, 21, 22, 219, 220, 223]) {
      const [x, y] = positions[i]!;
      s.fillText(String(i + 1), x * size, y * size - r * 1.9);
    }
  }
  return { resize, drawFront, drawStrip };
}

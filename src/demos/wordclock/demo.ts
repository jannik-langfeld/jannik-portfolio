import { loadWordclock, Key, Mode, type GameState, type Wordclock } from './engine';
import { createPainter } from './draw';
import { GAMES, type GameKey } from './games';
import { gloss, strings } from './strings';
import type { Lang } from '../../i18n/ui';
import wasmUrl from './wordclock.wasm?url';

type Pad = [label: string, key: number, symbol: string][];
const KEYBOARD: Record<string, number> = {
  ArrowUp: Key.up, ArrowDown: Key.down, ArrowLeft: Key.left, ArrowRight: Key.right, ' ': Key.a, Enter: Key.b,
};

export function mountAll() {
  document.querySelectorAll<HTMLElement>('[data-wordclock]').forEach((root) => {
    // Load the firmware only when the visitor gets close
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      near.disconnect();
      mount(root).catch((error) => {
        console.error('wordclock demo:', error);
        root.querySelector('[data-status]')!.textContent = strings[root.dataset.lang as Lang].failed;
      });
    }, { rootMargin: '400px' });
    near.observe(root);
  });
}

async function mount(root: HTMLElement) {
  const t = strings[root.dataset.lang as Lang], en = root.dataset.lang === 'en';
  const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const $$ = <T extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const status = $('[data-status]'), face = $('[data-face]'), slider = $<HTMLInputElement>('[data-time]');

  // ---- time: the firmware's clock only runs while the demo is visible
  let running = 0, last = 0, pinned: number | null = null;
  const minuteNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const minute = () => pinned ?? minuteNow();

  let game: GameState = { ph: 'idle', p: [] }, playing: (typeof GAMES)[number] | null = null;
  const clock: Wordclock = await loadWordclock(fetch(wasmUrl), {
    millis: () => running, daySeconds: () => minute() * 60, onState: (s) => { game = s; onGame(); },
  });
  const painter = createPainter(clock, $<HTMLCanvasElement>('[data-front]'), $<HTMLCanvasElement>('[data-strip]'));
  if (calm.matches) clock.set('transition', 0);

  // ---- clock tab
  let shown = '';
  const describe = () => {
    const m = minute(), words = clock.words(m), key = m + words.join();
    if (key === shown) return;
    shown = key;
    const digital = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const rest = m % 5 ? ` + ${m % 5}` : '';
    $('[data-digital]').textContent = digital;
    $('[data-phrase]').textContent = words.join(' ') + rest;
    $('[data-gloss]').textContent = en
      ? `${t.literal} “${words.map((w) => gloss[w] ?? w).join(' ')}”.${words.includes('HALB') ? ` ${t.half}` : ''}` : '';
    face.setAttribute('aria-label', `${t.faceLabel}: ${words.join(' ')}${rest} (${digital})`);
    slider.setAttribute('aria-valuetext', digital);
    if (pinned === null) slider.value = String(m);
  };
  const press = (group: HTMLElement[], on: HTMLElement | null) => group.forEach((b) => b.setAttribute('aria-pressed', String(b === on)));

  slider.addEventListener('input', () => { pinned = Number(slider.value); press([$('[data-now]')], null); });
  $('[data-now]').addEventListener('click', (e) => { pinned = null; press([e.currentTarget as HTMLElement], e.currentTarget as HTMLElement); });
  $$('[data-dialect]').forEach((b, _, all) => b.addEventListener('click', () => {
    const on = Number(b.dataset.dialect);
    clock.set('quarter', on); clock.set('threeQuarter', on); clock.set('twenty', on);
    pinned = 3 * 60 + 15; // the moment the difference shows
    slider.value = String(pinned);
    press([$('[data-now]')], null);
    press(all, b);
  }));
  $$('[data-transition]').forEach((b, _, all) => b.addEventListener('click', () => {
    clock.set('transition', Number(b.dataset.transition)); clock.replay(); press(all, b);
  }));
  $$('[data-color], [data-colormode]').forEach((b, _, all) => b.addEventListener('click', () => {
    clock.set('colorMode', Number(b.dataset.colormode ?? 0));
    if (b.dataset.color) clock.set('color', parseInt(b.dataset.color, 16));
    press(all, b);
  }));

  // ---- effects tab
  const effects = $$('[data-effect]');
  const showEffect = (b: HTMLElement) => { clock.set('effect', Number(b.dataset.effect)); clock.set('mode', Mode.effect); press(effects, b); };
  effects.forEach((b) => b.addEventListener('click', () => showEffect(b)));
  $<HTMLInputElement>('[data-speed]').addEventListener('input', (e) => clock.set('speed', Number((e.target as HTMLInputElement).value)));
  $<HTMLFormElement>('[data-ticker]').addEventListener('submit', (e) => {
    e.preventDefault();
    clock.scrollText($<HTMLInputElement>('[data-ticker] input').value.trim() || t.textDefault);
    clock.set('scroll', 1); clock.set('mode', Mode.custom); press(effects, null);
  });

  // ---- games tab
  const pad = $('[data-pad]'), stop = $('[data-stop]'), again = $('[data-again]'), gameButtons = $$('[data-game]');
  const n = t.keyNames, [up, down, left, right] = t.keys as [string, string, string, string];
  const arrows: Pad = [[left, Key.left, '←'], [up, Key.up, '↑'], [down, Key.down, '↓'], [right, Key.right, '→']];
  const sides: Pad = [[left, Key.left, '←'], [right, Key.right, '→']];
  const pads: Record<GameKey, Pad> = {
    snake: arrows, tron: arrows, pong: [[up, Key.up, '↑'], [down, Key.down, '↓']],
    tetris: [...sides, [n.turn, Key.up, '↻'], [down, Key.down, '↓'], [n.drop, Key.b, '⤓']],
    vier: [...sides, [n.drop, Key.a, '⤓']], herz: sides, mauer: [...sides, [n.start, Key.a, '▲']],
    reaktion: [[n.hold, Key.a, '●']], flatter: [[n.flap, Key.a, '♥']],
    lauf: [[n.jump, Key.up, '↑'], [n.duck, Key.down, '↓']],
  };
  const held = new Set<number>();
  const push = (key: number, on: boolean) => {
    if (on === held.has(key)) return;
    if (on) held.add(key); else held.delete(key);
    clock.key(key, on);
    pad.querySelectorAll<HTMLElement>(`[data-key="${key}"]`).forEach((b) => b.classList.toggle('down', on));
  };
  const releaseAll = () => [...held].forEach((k) => push(k, false));

  function start(entry: (typeof GAMES)[number]) {
    releaseAll();
    playing = entry;
    clock.startGame(entry.key, entry.mode);
    press(gameButtons, gameButtons.find((b) => b.dataset.game === entry.key) ?? null);
    pad.replaceChildren(...pads[entry.key].map(([label, key, symbol]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.dataset.key = String(key); b.setAttribute('aria-label', label);
      const icon = document.createElement('span'); icon.textContent = symbol; icon.setAttribute('aria-hidden', 'true');
      const small = document.createElement('small'); small.textContent = label;
      b.append(icon, small);
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); push(key, true); });
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => push(key, false));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
      return b;
    }));
    pad.hidden = stop.hidden = again.hidden = false;
    face.focus({ preventScroll: true });
    // On phones the game list can push the clock off screen: bring clock and buttons back together
    const top = face.getBoundingClientRect().top;
    if (top < 64 || pad.getBoundingClientRect().bottom > innerHeight) {
      window.scrollBy({ top: top - 96, behavior: calm.matches ? 'auto' : 'smooth' });
    }
  }
  function quit() {
    releaseAll();
    playing = null;
    clock.stopGame();
    press(gameButtons, null);
    pad.hidden = stop.hidden = again.hidden = true;
    status.textContent = t.gamesIntro;
  }
  let said = '';
  function onGame() {
    if (!playing) return;
    if (game.ph === 'idle') return quit(); // the firmware returns to the clock by itself after a result
    const vsBot = playing.mode === 'bot', scores = game.p.map((p) => p.s ?? 0);
    const score = vsBot ? `${scores[0] ?? 0} : ${scores[1] ?? 0}` : String(scores[0] ?? 0);
    let line = '';
    if (game.ph === 'count' || game.ph === 'lobby') line = `${t.hints[playing.key]} ${t.getReady}`;
    else if (game.ph === 'over') {
      const w = game.res?.winner ?? -1, big = `${game.res?.big ?? score}${playing.key === 'reaktion' ? ' ms' : ''}`;
      line = w === 0 ? t.won : w === 1 ? t.lost : w === 2 ? t.draw : `${t.result}: ${big}`;
    } else line = playing.key === 'reaktion' || playing.key === 'vier' ? t.hints[playing.key] : `${t.hints[playing.key]} ${t.score}: ${score}`;
    if (line !== said) status.textContent = said = line;
  }
  gameButtons.forEach((b) => b.addEventListener('click', () => start(GAMES.find((g) => g.key === b.dataset.game)!)));
  stop.addEventListener('click', quit);
  again.addEventListener('click', () => playing && start(playing));
  root.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if (!playing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { quit(); return; }
    // Space and Enter keep working on ordinary buttons; pad buttons and the clock itself take game keys
    const onControl = target.closest('input, button') && !target.closest('[data-pad]');
    if (onControl && (e.key === ' ' || e.key === 'Enter' || target.matches('input, [role="tab"]'))) return;
    const own = target.closest<HTMLElement>('[data-key]');
    const key = own && (e.key === ' ' || e.key === 'Enter') ? Number(own.dataset.key) : KEYBOARD[e.key];
    if (key === undefined) return;
    e.preventDefault();
    if (!e.repeat) push(key, true);
  });
  root.addEventListener('keyup', (e) => {
    const own = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
    const key = own && (e.key === ' ' || e.key === 'Enter') ? Number(own.dataset.key) : KEYBOARD[e.key];
    if (key !== undefined && held.has(key)) { e.preventDefault(); push(key, false); }
  });
  root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget as Node | null)) releaseAll(); });

  // ---- inside tab
  const tests = $$('[data-test]');
  const showTest = (b: HTMLElement) => { clock.test(Number(b.dataset.test)); press(tests, b); };
  tests.forEach((b) => b.addEventListener('click', () => showTest(b)));
  $<HTMLInputElement>('[data-brightness]').addEventListener('input', (e) => clock.set('brightness', Number((e.target as HTMLInputElement).value)));
  const amps = (ma: number) => (ma / 1000).toLocaleString(root.dataset.lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  $('[data-ampnote]').textContent = t.currentNote.replace('{max}', amps(clock.maxMilliamps));

  // ---- tabs
  const tabs = $$('[role="tab"]');
  let tab = 'clock';
  function select(name: string, focus = false) {
    if (tab === 'games' && name !== 'games') quit();
    if (tab === 'inside' && name !== 'inside') showTest(tests[0]!);
    tab = name;
    root.classList.toggle('open', name === 'inside');
    tabs.forEach((b) => {
      const on = b.dataset.tab === name;
      b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus();
      $(`#${b.getAttribute('aria-controls')}`).hidden = !on;
    });
    if (name !== 'effects') { clock.set('mode', Mode.clock); }
    else if (!calm.matches) showEffect(effects.find((b) => b.getAttribute('aria-pressed') === 'true') ?? effects[4]!);
    status.textContent = name === 'games' ? t.gamesIntro : name === 'inside' ? t.insideIntro : '';
    said = '';
  }
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => select(b.dataset.tab!));
    b.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (step) { e.preventDefault(); select(tabs[(i + step + tabs.length) % tabs.length]!.dataset.tab!, true); }
    });
  });

  // ---- the clock follows the pointer a little
  const stage = $('[data-stage]'), body = $('[data-body]');
  stage.addEventListener('pointermove', (e) => {
    if (calm.matches || e.pointerType !== 'mouse') return;
    const r = stage.getBoundingClientRect();
    body.style.transform = `rotateY(${(((e.clientX - r.left) / r.width - 0.5) * 14).toFixed(2)}deg) rotateX(${((0.5 - (e.clientY - r.top) / r.height) * 10).toFixed(2)}deg)`;
  });
  stage.addEventListener('pointerleave', () => { body.style.transform = ''; });

  // ---- main loop: only while visible
  let visible = false, handle = 0, ampsAt = 0;
  const loop = (now: number) => {
    running += Math.min(now - last, 60);
    last = now;
    clock.step();
    painter.resize();
    if (tab === 'inside') painter.drawStrip(); else painter.drawFront();
    describe();
    if (tab === 'inside' && now - ampsAt > 200) {
      ampsAt = now;
      const ma = Math.min(clock.milliamps(), clock.maxMilliamps);
      $('[data-amps]').textContent = `≈ ${amps(ma)} A`;
      $('[data-ampbar]').style.width = `${(ma / clock.maxMilliamps) * 100}%`;
    }
    handle = requestAnimationFrame(loop);
  };
  const update = () => {
    const on = visible && !document.hidden;
    if (on && !handle) { last = performance.now(); handle = requestAnimationFrame(loop); }
    if (!on && handle) { cancelAnimationFrame(handle); handle = 0; releaseAll(); }
  };
  new IntersectionObserver((e) => { visible = e[e.length - 1]!.isIntersecting; update(); }).observe(root);
  document.addEventListener('visibilitychange', update);

  $('[data-controls]').hidden = false;
  root.classList.add('ready');
  select('clock');
}

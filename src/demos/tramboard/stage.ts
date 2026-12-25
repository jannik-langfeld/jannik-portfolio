/**
 * The original interactive 3D model from the device's own web page, made of the parts Jannik printed.
 * The firmware's picture sits in the display window and can be tapped and swiped there.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
type Point = { x: number; y: number };
export interface StageEvents { touch(down: boolean, p: Point): void; moved(): void }
export interface Stage { render(now: number): boolean; view(close: boolean, smooth: boolean): void; turn(step: number): void; light(rgb: [number, number, number]): void; screen(brightness: number): void; dispose(): void }

// [part, vertices, material] in the order of halte.bin (Int16, 1/100 mm, Z up)
const PARTS: [string, number, string][] = [['body', 24894, 'black'], ['sockel', 7908, 'sock'], ['mast', 780, 'orange'], ['front', 6264, 'white'], ['back', 7596, 'white'],
  ['accent', 36, 'orange'], ['screen', 36, 'glass'], ['hbase', 2820, 'white'], ['hring', 1536, 'orange'], ['hletter', 1668, 'ink'], ['bezel', 1272, 'ink'], ['leds', 228, 'led']];
const SCREEN = { x: 48.85, y: -10, z: 112, w: 42.7, h: 22.7 }; // active display area in the case, mm

const loadScript = (src: string) => new Promise<void>((ok, fail) => {
  const el = document.createElement('script');
  el.src = src; el.onload = () => ok(); el.onerror = () => fail(new Error(src));
  document.head.append(el);
});

export async function createStage(host: HTMLElement, picture: HTMLCanvasElement, base: string, on: StageEvents): Promise<Stage> {
  const w = window as any;
  if (!w.THREE) await loadScript(`${base}three.min.js`);
  const T = w.THREE;
  const data = new Int16Array(await (await fetch(`${base}halte.bin`)).arrayBuffer());
  const R = new T.WebGLRenderer({ antialias: true, alpha: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.outputEncoding = T.sRGBEncoding;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const el: HTMLCanvasElement = R.domElement;
  host.append(el);
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 20, 2000);
  const root = new T.Group(); root.rotation.x = -Math.PI / 2; scene.add(root); // model Z up → three Y up
  const mat = (color: number, roughness: number, emissive = 0) => {
    const m = new T.MeshStandardMaterial({ color, roughness, metalness: 0, emissive });
    m.color.convertSRGBToLinear(); m.emissive.convertSRGBToLinear(); return m;
  };
  const mats: Record<string, any> = { black: mat(0x1d1d20, .85), sock: mat(0x121213, .9), orange: mat(0xff6a00, .55), white: mat(0xf1f1ec, .5), ink: mat(0x0b0b0c, .6), glass: mat(0x050508, .15), led: mat(0xfff2dd, .4, 0xffa040) };
  let off = 0;
  for (const [name, n, m] of PARTS) {
    const f = new Float32Array(n * 3);
    for (let i = 0; i < f.length; i++) f[i] = data[off + i] / 100;
    off += n * 3;
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(f, 3)); geo.computeVertexNormals();
    const mesh = new T.Mesh(geo, mats[m]); mesh.castShadow = mesh.receiveShadow = name !== 'leds';
    if (name === 'screen') mesh.position.y = .2; // glass and bezel share a plane, avoid flicker
    root.add(mesh);
  }
  const tex = new T.CanvasTexture(picture); tex.encoding = T.sRGBEncoding; tex.minFilter = T.LinearFilter; tex.anisotropy = R.capabilities.getMaxAnisotropy();
  const lit = new T.MeshBasicMaterial({ map: tex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const display = new T.Mesh(new T.PlaneGeometry(SCREEN.w, SCREEN.h), lit);
  display.rotation.x = Math.PI / 2; display.position.set(SCREEN.x, SCREEN.y, SCREEN.z); root.add(display);
  const floor = new T.Mesh(new T.CircleGeometry(420, 64), new T.ShadowMaterial({ opacity: .45 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const cx = cv.getContext('2d')!, gr = cx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 256, 256);
  const glowMat = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  const glow = new T.Mesh(new T.PlaneGeometry(190, 130), glowMat);
  glow.rotation.x = -Math.PI / 2; glow.position.set(12, .1, 23); scene.add(glow);
  scene.add(new T.HemisphereLight(0xffffff, 0x404048, .85));
  const key = new T.DirectionalLight(0xffffff, .85); key.position.set(-160, 260, 220); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .4;
  Object.assign(key.shadow.camera, { left: -150, right: 150, top: 180, bottom: -150 }); scene.add(key);
  const rim = new T.DirectionalLight(0xffa060, .35); rim.position.set(200, 120, -200); scene.add(rim);

  // Camera orbit: yaw, pitch, distance and target ease towards their goals.
  type Pose = { yaw: number; pitch: number; dist: number; x: number; y: number; z: number };
  const goal: Pose = { yaw: -.38, pitch: .24, dist: 360, x: 26, y: 62, z: 0 }, pose: Pose = { ...goal };
  let close = false, dirty = true, last = 0;
  const frame = () => {
    const half = (cam.fov * Math.PI) / 360, wide = Math.tan(half) * cam.aspect;
    goal.dist = close ? Math.max(26 / Math.tan(half), 32 / wide) + 10 : Math.max(95 / Math.tan(half), 78 / wide) + 20;
  };
  const size = () => {
    const wpx = host.clientWidth, hpx = host.clientHeight;
    if (!wpx || !hpx) return;
    R.setSize(wpx, hpx, false); cam.aspect = wpx / hpx; cam.updateProjectionMatrix(); frame(); pose.dist = goal.dist; dirty = true;
  };
  const observer = new ResizeObserver(size); observer.observe(host); size();

  const ray = new T.Raycaster();
  const hit = (e: PointerEvent): Point | null => {
    const r = el.getBoundingClientRect();
    ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: 1 - ((e.clientY - r.top) / r.height) * 2 }, cam);
    const h = ray.intersectObjects(root.children)[0];
    return h?.object === display ? { x: h.uv.x * 320, y: (1 - h.uv.y) * 170 } : null;
  };
  let mode: 'none' | 'finger' | 'turn' = 'none', px = 0, py = 0, spot: Point = { x: 0, y: 0 };
  el.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button) return;
    px = e.clientX; py = e.clientY;
    const p = hit(e);
    mode = p ? 'finger' : 'turn';
    el.setPointerCapture(e.pointerId);
    if (p) { spot = p; on.touch(true, p); }
  });
  el.addEventListener('pointermove', (e) => {
    if (mode === 'none') { if (e.pointerType === 'mouse') el.style.cursor = hit(e) ? 'pointer' : 'grab'; return; }
    if (!e.isPrimary) return;
    if (mode === 'finger') { const p = hit(e); if (p) { spot = p; on.touch(true, p); } return; }
    goal.yaw -= (e.clientX - px) * .008;
    if (e.pointerType === 'mouse') goal.pitch = Math.min(1.1, Math.max(-.05, goal.pitch + (e.clientY - py) * .006));
    px = e.clientX; py = e.clientY; dirty = true; on.moved();
  });
  el.addEventListener('pointerup', () => { if (mode === 'finger') on.touch(false, spot); mode = 'none'; });
  // The browser took over for scrolling: lift the finger outside every button.
  el.addEventListener('pointercancel', () => { if (mode === 'finger') on.touch(false, { x: -1, y: -1 }); mode = 'none'; });

  let colour = '';
  return {
    render(now) {
      const k = last ? 1 - Math.exp(-(now - last) / 130) : 1; last = now;
      for (const n of Object.keys(goal) as (keyof Pose)[]) {
        const d = goal[n] - pose[n];
        if (Math.abs(d) > 1e-3) { pose[n] += d * k; dirty = true; }
      }
      const c = Math.cos(pose.pitch);
      cam.position.set(pose.x + Math.sin(pose.yaw) * c * pose.dist, pose.y + Math.sin(pose.pitch) * pose.dist, pose.z + Math.cos(pose.yaw) * c * pose.dist);
      cam.lookAt(pose.x, pose.y, pose.z);
      tex.needsUpdate = true;
      R.render(scene, cam);
      const moving = dirty; dirty = false;
      return moving;
    },
    view(c, smooth) {
      close = c;
      const turns = Math.round(goal.yaw / (2 * Math.PI)) * 2 * Math.PI;
      Object.assign(goal, c ? { yaw: turns, pitch: 0, x: SCREEN.x, y: SCREEN.z, z: 10 } : { yaw: turns - .38, pitch: .24, x: 26, y: 62, z: 0 });
      frame(); if (!smooth) Object.assign(pose, goal); dirty = true;
    },
    turn(step) { goal.yaw += step; dirty = true; },
    light([r, g, b]) {
      if (colour === `${r},${g},${b}`) return;
      colour = `${r},${g},${b}`;
      // The firmware caps the LEDs at 30 %, in the room that still looks bright.
      glowMat.color.setRGB(Math.min(1, r / 60), Math.min(1, g / 60), Math.min(1, b / 60));
      mats.led.emissive.setRGB(r / 77, g / 77, b / 77);
    },
    screen(b) { const v = .12 + .88 * Math.min(1, b / 100); lit.color.setRGB(v, v, v); },
    dispose() { observer.disconnect(); R.dispose(); el.remove(); },
  };
}

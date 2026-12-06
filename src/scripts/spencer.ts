import * as THREE from 'three';

const story = document.querySelector<HTMLElement>('[data-story]');
const canvas = document.querySelector<HTMLCanvasElement>('[data-canvas]');
const sceneEl = document.querySelector<HTMLElement>('[data-scene]');
if (story && canvas && sceneEl) {
  try {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
    const model = new THREE.Group(); scene.add(model);
    const metal = new THREE.MeshStandardMaterial({ color: 0x9caea9, metalness: .8, roughness: .32 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x141d1d, metalness: .55, roughness: .48 });
    const body = new THREE.MeshPhysicalMaterial({ color: 0x738b82, metalness: .72, roughness: .27, transparent: true, opacity: .9, side: THREE.DoubleSide });
    const glow = new THREE.MeshStandardMaterial({ color: 0x8bfbd2, emissive: 0x4edda7, emissiveIntensity: 1.6 });
    const groups: {group: THREE.Group; offset: THREE.Vector3}[] = [];
    function part(offset: [number,number,number]) { const group = new THREE.Group(); model.add(group); groups.push({group,offset:new THREE.Vector3(...offset)}); return group; }
    function box(g: THREE.Group, size: [number,number,number], pos: [number,number,number], mat: THREE.Material, rotation = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(...size), mat); m.position.set(...pos); m.rotation.z=rotation; g.add(m); return m; }
    function bar(g: THREE.Group, a: THREE.Vector3, b: THREE.Vector3, radius: number, mat: THREE.Material) { const d = new THREE.Vector3().subVectors(b,a); const m = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,d.length(),10),mat); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); g.add(m); }
    const frame = part([0,-.2,0]);
    for (const z of [-.65,.65]) { bar(frame,new THREE.Vector3(-1.65,.35,z),new THREE.Vector3(1.65,.35,z),.045,metal); bar(frame,new THREE.Vector3(-1.15,.35,z),new THREE.Vector3(-.6,.8,z),.035,metal); }
    for (const x of [-1.5,-.4,1.4]) bar(frame,new THREE.Vector3(x,.35,-.65),new THREE.Vector3(x,.35,.65),.04,metal);
    box(frame,[2.8,.07,1.15],[0,.32,0],dark);
    const wheels=part([0,-.55,0]);
    for (const x of [-1.35,1.35]) for (const z of [-.88,.88]) { const tire=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.3,32),dark); tire.rotation.x=Math.PI/2;tire.position.set(x,.43,z);wheels.add(tire); const rim=new THREE.Mesh(new THREE.CylinderGeometry(.24,.24,.315,24),metal); rim.rotation.x=Math.PI/2;rim.position.copy(tire.position);wheels.add(rim); const hub=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,.33,16),glow);hub.rotation.x=Math.PI/2;hub.position.copy(tire.position);wheels.add(hub); }
    const shell=part([0,1.35,0]);
    box(shell,[1.15,.16,1.18],[1.08,.72,0],body,-.12); box(shell,[.65,.18,1.22],[-1.28,.72,0],body,.12);
    for(const z of [-.68,.68]) box(shell,[1.7,.17,.14],[-.05,.64,z],body);
    const cabin=part([0,.85,0]);
    box(cabin,[.65,.12,.68],[-.35,.61,0],dark); box(cabin,[.12,.8,.68],[-.68,1.0,0],dark,-.18);
    bar(cabin,new THREE.Vector3(.55,.45,0),new THREE.Vector3(.8,1.12,0),.035,metal);
    const steering=new THREE.Mesh(new THREE.TorusGeometry(.24,.025,10,40),metal);steering.position.set(.82,1.1,0); steering.rotation.y=Math.PI/2;steering.rotation.z=.3;cabin.add(steering);
    const system=part([0,.45,0]);box(system,[.72,.24,.65],[.28,.5,0],dark); for(let z=-.24;z<=.24;z+=.12) box(system,[.58,.025,.025],[.28,.64,z],glow);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.6,2.61,120),new THREE.MeshBasicMaterial({color:0x91f0cd,transparent:true,opacity:.22,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.02;scene.add(ring);
    const grid=new THREE.GridHelper(16,32,0x31534a,0x182b27);grid.position.y=-.04;scene.add(grid);
    scene.add(new THREE.HemisphereLight(0xc5ffef,0x111515,1.5));const key=new THREE.DirectionalLight(0xe4fff6,3);key.position.set(1,6,4);scene.add(key);const light=new THREE.PointLight(0x64ffca,55,15);light.position.set(-3,2,-3);scene.add(light);
    const progressEl=document.querySelector<HTMLElement>('[data-progress]');const percent=document.querySelector<HTMLElement>('[data-percent]');const state=document.querySelector<HTMLElement>('[data-state]');
    let progress=0, raf=0;
    function resize(){const rect=canvas!.getBoundingClientRect();renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();render();}
    function render(){const p=progress;const exploded=THREE.MathUtils.smoothstep(p,.54,.88); const xray=THREE.MathUtils.smoothstep(p,.2,.48);groups.forEach(({group,offset})=>group.position.copy(offset).multiplyScalar(exploded));body.opacity=.9-xray*.7;body.depthWrite=body.opacity>.5;model.rotation.y=-.4+p*1.6; const mobile=window.innerWidth<700;camera.position.set(mobile?6.7:5.7,mobile?4.1:3.3,mobile?8.5:7);camera.lookAt(0,.5,0);light.position.x=-3+6*p;renderer.render(scene,camera);}
    function update(){raf=0;const rect=story!.getBoundingClientRect();const distance=story!.offsetHeight-window.innerHeight;progress=reduced?0:THREE.MathUtils.clamp(-rect.top/Math.max(1,distance),0,1);if(progressEl)progressEl.style.width=`${progress*100}%`;if(percent)percent.textContent=`${String(Math.round(progress*100)).padStart(2,'0')}%`;if(state)state.textContent=progress<.34?'01   FORM':progress<.68?'02   X-RAY':'03   EXPLODED';render();}
    function schedule(){if(!raf)raf=requestAnimationFrame(update)}
    window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',resize);sceneEl.classList.add('ready');resize();update();
  } catch (error) { console.warn('3D preview unavailable; showing static concept.', error); }
}

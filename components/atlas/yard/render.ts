import {
  BufferGeometry, Color, DirectionalLight, HemisphereLight, InterleavedBuffer, InterleavedBufferAttribute,
  Mesh, MeshStandardMaterial, OrthographicCamera, PCFSoftShadowMap, Scene, WebGLRenderer,
} from 'three';
import { district, works, type Site } from './model';
import { yardMesh } from './mesh';

export type Move = 'left' | 'right' | 'closer' | 'further' | 'reset';

function geometry(data: Float32Array) {
  const shape = new BufferGeometry();
  const buffer = new InterleavedBuffer(data,9);
  for (const [i,name] of ['position','normal','color'].entries()) {
    shape.setAttribute(name,new InterleavedBufferAttribute(buffer,3,i*3));
  }
  return shape;
}

export function harbour(canvas: HTMLCanvasElement, inspect: () => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene();
  scene.background = new Color(0xb9dada);
  const camera = new OrthographicCamera(-1,1,1,-1,.1,360);
  const daylight = new HemisphereLight(0xfff9ec,0xb7d2ef,1.94);
  const sun = new DirectionalLight(0xffebcc,2.52);
  sun.position.set(-46,74,37);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera, { left: -68, right:68, top:63, bottom:-63, near:2, far:196 });
  sun.shadow.normalBias = .07;
  sun.shadow.bias = -.00025;
  scene.add(daylight,sun);
  const material = new MeshStandardMaterial({ vertexColors:true, roughness: .86 });
  const base = new Mesh(new BufferGeometry(), material);
  const site = new Mesh(new BufferGeometry(), material);
  for (const mesh of [base,site]) {
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  let angle = 29, tilt = 33, zoom = 1, raf = 0, disposed = false;
  let previous: Site | undefined;
  function paint() {
    raf = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || !previous || disposed) return;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
      renderer.setSize(w,h,false);
    }
    const radius = Math.max(26,38*h/w) / zoom;
    camera.top = radius;
    camera.bottom = -radius;
    camera.right = radius*w/h;
    camera.left = -camera.right;
    const a=angle*Math.PI/180, t=tilt*Math.PI/180;
    camera.position.set(145*Math.sin(a)*Math.cos(t),145*Math.sin(t)+2,145*Math.cos(a)*Math.cos(t));
    camera.lookAt(0,2,0);
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  const draw = () => { if (!raf && !disposed) raf=requestAnimationFrame(paint); };
  function move(action: Move) {
    if (action==='reset') { angle=29; tilt=33; zoom=1; }
    if (action==='left') angle-=25;
    if (action==='right') angle+=25;
    if (action==='closer') zoom=Math.min(2.4,zoom*1.25);
    if (action==='further') zoom=Math.max(.56,zoom/1.25);
    draw();
  }
  const resize = new ResizeObserver(draw);
  resize.observe(canvas);
  let start: { x:number; y:number; angle:number; tilt:number; id:number } | undefined;
  function down(e: PointerEvent) {
    if (e.button!==0 || !e.isPrimary) return;
    start={ x:e.clientX, y:e.clientY, angle, tilt, id:e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  }
  function drag(e: PointerEvent) {
    if (!start || e.pointerId!==start.id) return;
    angle=start.angle-(e.clientX-start.x)*.34;
    if(e.pointerType!=='touch') tilt=Math.max(22,Math.min(76,start.tilt+(e.clientY-start.y)*.25));
    draw();
  }
  function up(e: PointerEvent) {
    if (!start || e.pointerId!==start.id) return;
    if (e.type==='pointerup' && Math.hypot(e.clientX-start.x,e.clientY-start.y)<5) inspect();
    start=undefined;
  }
  canvas.addEventListener('pointerdown',down);
  canvas.addEventListener('pointermove',drag);
  canvas.addEventListener('pointerup',up);
  canvas.addEventListener('pointercancel',up);
  return {
    move,
    show(next: Site) {
      if (previous?.city!==next.city) {
        base.geometry.dispose();
        base.geometry=geometry(yardMesh(district(next.city)));
      }
      if (previous?.city!==next.city || previous.progress!==next.progress || previous.status!==next.status) {
        site.geometry.dispose();
        site.geometry=geometry(yardMesh(works(next)));
      }
      previous=next;
      draw();
    },
    dispose() {
      disposed=true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      canvas.removeEventListener('pointerdown',down);
      canvas.removeEventListener('pointermove',drag);
      canvas.removeEventListener('pointerup',up);
      canvas.removeEventListener('pointercancel',up);
      base.geometry.dispose();
      site.geometry.dispose();
      material.dispose();
      sun.shadow.dispose();
      renderer.dispose();
    },
  };
}

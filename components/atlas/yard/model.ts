import type { FreightCity, FreightProject } from '@/lib/types/world';

type Point = [number, number, number];
export type Part = {
  shape: 'block' | 'pipe' | 'crown';
  at: Point;
  size: Point;
  colour: number;
  axis?: Point;
};
export type Site = { city: FreightCity; progress: number; status: FreightProject['status'] };
const ink = 0x273c48, iron = 0x46606a, glass = 0x275467, teal = 0x258789, gold = 0xffb324;
const ivory = 0xffedc4, red = 0xc45135, wood = 0x975340, concrete = 0xb5b7a3, rust = 0x994234;
const boxes = [teal, gold, red, ivory, 0x5482a4, 0xb7452e];
const leaves = [0x458268, 0x789641, 0x476d49, 0xafb84f, 0xe6a13b];

// Metres in a local right-handed frame. Both clients receive the exact same
// triangles. A decoration here never changes the economic state of a place.
function kit() {
  const parts: Part[] = [];
  function box(x: number, y: number, z: number, w: number, h: number, d: number, colour: number) {
    parts.push({ shape: 'block', at: [x,y,z], size: [w,h,d], colour });
  }
  function pipe(x: number, y: number, z: number, width: number, height: number, colour: number) {
    parts.push({ shape: 'pipe', at: [x,y,z], size: [width,height,width], colour });
  }
  function beam(a: Point, b: Point, width: number, colour: number) {
    const axis: Point = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
    parts.push({ shape: 'block', at: [a[0]+axis[0]/2,a[1]+axis[1]/2,a[2]+axis[2]/2],
      size: [width,Math.hypot(...axis),width], colour, axis });
  }
  function tree(x: number, z: number, i: number) {
    const r = 1 + (i*7%5)*.16;
    pipe(x,1.3,z,.29,2.6,wood);
    parts.push({ shape: 'crown', at: [x,r+1.6,z], size: [r, r*1.35, r], colour: leaves[i%5] });
    parts.push({ shape: 'crown', at: [x+.58,r+1.1,z+.47], size: [r*.7,r*.83,r*.7], colour: leaves[(i*3+1)%4] });
  }
  function cargo(x: number, y: number, z: number, colour: number) {
    box(x,y+1,z,5.6,2,2.3,colour);
    for (let i=0;i<8;i++) box(x-2.45+i*.7,y+1,z+1.16,.09,1.8,.08,colour);
    for (const offset of [-.54,.54]) box(x+2.81,y+1,z+offset,.05,1.7,.07,ivory);
  }
  function track(z: number, start=-53, length=106) {
    box(start+length/2,.095,z,length,.16,2.9,0x72695f);
    for (let x=start+.5;x<start+length;x+=1.25) box(x,.22,z,.27,.12,2.5,0x4e3b2e);
    for (const r of [-.78,.78]) box(start+length/2,.33,z+r,length,.17,.14,0xb7c1bd);
  }
  function train(z: number, x: number, count: number) {
    for(let i=0;i<count;i++) {
      const px=x-i*6.2;
      box(px,.7,z,6,.45,2.62,ink);
      box(px,.97,z,5.94,.09,2.64,gold);
      if (i) cargo(px,1,z,boxes[(i+2)%boxes.length]);
      else {
        box(px,2,z,5.75,2,2.46,red);
        box(px+1.5,3,z,2.3,1.1,2.5,ivory);
        box(px+1.55,3.04,z,2.29,.68,2.56,glass);
        box(px+1.5,3.67,z,2.65,.24,2.65,iron);
        for (let j=0;j<6;j++) box(px-2.4+j*.38,2.3,z+1.24,.15,.7,.08,ink);
        for (const s of [-1,1]) box(px+2.9,1.8,z+s*.85,.12,.32,.38,ivory);
      }
    }
  }
  function mill(x: number, z: number, w: number, d: number, h: number, colour: number) {
    box(x,h/2,z,w,h,d,colour);
    box(x,h+.22,z,w+.45,.45,d+.45,iron);
    box(x,h+.5,z,w-.65,.18,d-.65,0x8a9e97);
    box(x-w*.26,h+1.12,z,3.2,1.18,2.6,concrete);
    for(let i=0;i<3;i++) box(x+w*.16+i*1.18,h+.8,z,.85,.58,d*.7,0x516e72);
    for(let i=0;i<Math.floor(w/2.1);i++) {
      const px=x-w/2+1.25+i*2.08;
      box(px-.94,h/2,z+d/2,.23,h,.32,colour);
      for(let f=1;f<=Math.floor(h/2.5);f++) {
        box(px,h+1-f*2.5,z+d/2,1.24,1.35,.13,(f*7+i)%9===0?0xffcc79:glass);
        box(px,h+.27-f*2.5,z+d/2,1.4,.15,.26,concrete);
      }
    }
    for (const side of [-1,1]) for(let i=1;i<d/2;i++) {
      box(x+side*w/2,h-1.6,z-d/2+i*2,.1,1.32,1.25,glass);
    }
  }
  function crane(x: number, z: number, dir: number, lift: number) {
    const end = x+dir*9;
    for(const s of [-1,1]) {
      beam([x+s*2.4,.3,z-1],[x+s*.62,lift,z],.41,gold);
      beam([x+s*2.4,.3,z+1.25],[x+s*.62,lift,z],.41,gold);
      box(x+s*2.4,.38,z,.8,.68,4,iron);
    }
    for (let i=0;i<4;i++) {
      const l=i*lift/4, width=2.3-i*.43;
      beam([x-width,l,z+1-i*.25],[x+width-.43,l+lift/4,z+.75-i*.25],.18,gold);
    }
    box(x,lift,z,3.7,.56,2.6,ink);
    box(x+dir,lift+1,z,1.95,1.7,2.12,gold);
    box(x+dir,lift+1.15,z,2,1,2.18,glass);
    box(x+dir*2.5,lift+2.25,z,15,.74,.92,gold);
    box(x-dir*4,lift+1.45,z,2.1,1.5,1.4,iron);
    for(const s of [-1,1]) {
      beam([x+s*1.2,lift+2,z],[x,lift+5,z],.28,gold);
      beam([x,lift+5,z],[x+dir*(s===1?9:-4),lift+2.5,z],.13,ink);
      beam([end,lift+2,z+s*.32],[end,4.2,z+s*.32],.075,ink);
    }
    box(end,4.2,z,1.5,.45,1.2,gold);
  }
  return { parts, box, tree, mill, pipe, track, cargo, train, crane, beam };
}

export function district(city: FreightCity) {
  const { parts, box, tree, mill, pipe, track, cargo, train, crane } = kit();
  const port = city === 'duisburg';
  box(0,-2.3,0,108,3.2,76,ink);
  box(0,-.4,-9,108,.8,58,0xbcb59d);
  box(0,.01,-15,108,.1,5,0x555f60);
  for(let i=-51;i<52;i+=4) box(i,.085,-15,1.9,.05,.13,ivory);
  for(let i=0;i<6;i++) mill(-45+i*18,-26,15,12,6+(i*5%7),[rust,wood,teal,red][i%4]);
  for(let i=0;i<3;i++) {
    const x=-25+i*4.5;
    pipe(x,10,-33,2.4,20,rust);
    for(let j=0;j<3;j++) pipe(x,14+j*2.4,-33,2.48,1.15,ivory);
    pipe(x,20,-33,2.68,.64,iron);
  }
  for(const s of [-1,1]) {
    mill(s*43,-4,14,13,7,s===1?iron:wood);
    for(let i=0;i<4;i++) {
      cargo(s*32,.1,-9+i*2.62,boxes[i+1]);
      if(i!==1) cargo(s*32,2.1,-9+i*2.62,boxes[5-i]);
    }
    for(let i=0;i<8;i++) tree(s*(27+i*3.4),6+(i%2),i);
  }
  for(let i=0;i<18;i++) tree(-43+i*5,-18.7,i);
  track(10);
  if(port) {
    box(0,-.78,29,108,.36,18,0x29849a);
    box(0,-.34,19.65,108,1.28,.6,iron);
    for(let i=0;i<28;i++) {
      box(i*3.9-52,.36,19.35,2.05,.17,.74,i%2?gold:ink);
      pipe(i*3.9-52,.45,19.1,.65,.82,ink);
    }
    for(let i=0;i<85;i++) box((i*37%101)-51,-.58,20.8+i*7%17,1+i%3,.05,.14,0x73bdc3);
    crane(-25,16,1,11);
    crane(30,16,-1,12);
    box(3,.13,26.8,29,1.38,6.1,ink);
    box(3,.8,26.8,28.6,.18,6.25,red);
    for(let i=0;i<4;i++) for (let j=0;j<2;j++) cargo(-8+i*5.8,.9,25.55+j*2.5,boxes[(i*3+j)%6]);
    box(15,2.45,26.8,3.4,3.2,5.45,ivory);
    box(15,3.68,26.8,3.45,.82,5.57,glass);
    box(15,4.28,26.8,3.87,.4,5.93,ivory);
    pipe(16,5.56,26, .62,2.65,ink);
  } else {
    box(0,-.4,29,108,.8,18,0x829e69);
    track(14); track(18); track(22);
    train(18,15,8);
    for(let i=0;i<27;i++) tree(i*4-52,26+i%2*4,i);
    mill(29,31,16,8,7,rust);
    mill(-31,32,14,7,6,teal);
  }
  return parts;
}

export function works({ city, status, progress }: Site) {
  const { parts, box, tree, track, cargo, train, crane, beam } = kit();
  const open = status === 'open';
  const trim = open ? 0x2defaf : gold;
  box(0,.06,-2,52,.09,19.5,0x8c9469);
  for(const s of [-1,1]) {
    box(s*26,.18,-2,.28,.22,19.6,trim);
    box(0,.18,s*9.75-2,52,.22,.28,trim);
  }
  if(progress>0) {
    box(26*(progress-1),.14,-2,51.8*progress,.07,19.2,0xd1c7b1);
    track(5.1,-25,50*progress);
  }
  const count = Math.floor(progress*8);
  const wall = city === 'duisburg' ? teal : red;
  for(let i=0;i<8;i++) {
    const x=-19.25+5.5*i;
    if(i<count) {
      box(x,3.27,-4,5.48,6.2,10.5,wall);
      box(x,2.81,1.31,4,5.4,.19,ink);
      box(x,3.77,1.42,3.83,3.25,.12,iron);
      for(let j=0;j<4;j++) box(x,2.25+j*.86,1.5,3.84,.12,.08,concrete);
      box(x,5.69,1.54,4.4,.39,.61,gold);
      box(x,6.6,-4,5.48,.46,11.3,0xd1e4dc);
      for(let j=0;j<3;j++) box(x-1.8+j*1.8,6.94,-4,1.46,.24,8.94,glass);
      for(let j=0;j<3;j++) box(x,7.08,-7+j*3,5.4,.05,.12,iron);
    } else if(progress>0 && i<count+2) {
      for(const s of [-1,1]) {
        box(x,3.3,-4+s*5,.39,6.4,.37,red);
        beam([x,6.4,-4+s*5],[x,7.5,-4],.34,red);
      }
    } else {
      tree(x-1,-5-i%3,i);
      tree(x+1,-1.7+i%2,i+1);
      box(x,.33,1.67,4,.34,.86,0x95978b);
    }
  }
  if(status==='building') {
    const x=Math.min(17,-17+progress*34);
    crane(x,3.1,x>4?-1:1,12);
    cargo(x<-7?15:-16,.2,3.66,gold);
  }
  if(open) train(5.1,19,7);
  return parts;
}

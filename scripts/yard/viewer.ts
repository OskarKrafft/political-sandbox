import { harbour, type Move } from '../../components/atlas/yard/render';
import type { comparison } from '../../components/atlas/yard/record';

declare const __RECORDING__: { frames: ReturnType<typeof comparison> };
const frames = __RECORDING__.frames;
const el = (id: string) => document.getElementById(id)!;
const canvas = document.querySelector('canvas')!;
let city = 0, index = 0, en = false;
const controls: [Move,string,string][] = [
  ['left','↶','↶'],['right','↷','↷'],['further','−','−'],['closer','+','+'],['reset','Zurücksetzen','Reset'],
];
const api = (() => {
  try { return harbour(canvas,() => {}); }
  catch {
    canvas.replaceWith('3D benötigt WebGL 2. / This viewer needs WebGL 2.');
    return null;
  }
})();
function show() {
  const f = frames[city*5+index];
  const choose = (a: string,b: string) => en ? b : a;
  const n = (v: number) => v.toLocaleString(en?'en-GB':'de-DE',{maximumFractionDigits:2});
  const steps = en ? ['Today','40% grant','Minimum grant','Without bill','After 24 months'] :
    ['Heute','40 % Förderung','Mindestförderung','Ohne Entwurf','Nach 24 Monaten'];
  document.documentElement.lang = en?'en':'de';
  el('brand').textContent=choose('Mehrheiten','Majorities');
  el('lang').textContent=choose('English','Deutsch');
  el('title').textContent=city ? choose('Güterhof Leipzig','Leipzig freight yard') : choose('Hafenbahn Duisburg','Duisburg port railway');
  el('port').setAttribute('aria-pressed',String(!city));
  el('rail').setAttribute('aria-pressed',String(!!city));
  steps.forEach((name,i)=>{
    const button = el('steps').children[i];
    button.textContent=(i+1)+' · '+name;
    button.setAttribute('aria-pressed',String(i===index));
  });
  const status = { idle:['Kein Auftrag','No orders'], refused:['Betreiber lehnt ab','Operator declines'],
    budget:['Haushalt fehlt','Budget pending'], building:['Im Bau','Under construction'], open:['In Betrieb','Open for freight'] }[f.status][Number(en)];
  const time = f.months ? choose('Vorschau · Monat ','Preview · month ')+f.months : steps[0];
  el('caption').textContent=time+' · '+status;
  el('percent').textContent=Math.floor(f.progress*100)+' %';
  el('progress').style.width=f.progress*100+'%';
  canvas.setAttribute('aria-label',[el('title').textContent, time, status, el('percent').textContent].join(' · '));
  el('info').textContent = (f.proposed ? n(f.grantPct)+choose(' % Zuschuss','% grant') : choose('Geltendes Recht','Current law'))
    +' · '+choose('Bund ','Federal ')+n(f.federal)+choose(' Mio. €','m €')+' · '+choose('Betreiber ','Operator ')+n(f.operator)+choose(' Mio. €','m €');
  el('gesture').textContent = choose('Ziehen zum Drehen · Tasten 1–5 für Szenen','Drag to orbit · Keys 1–5 for scenes');
  el('note').textContent = choose('Fiktives Projekt. Der Entwurf erhöht die Bundesmittel um 12 Mrd. € pro Jahr. Beide Orte teilen sich 2 % des Zuwachses zu gleichen Teilen. Die Vorschau setzt einen gültigen Haushalt und heutige Zinsen voraus.',
    'Fictional project. The bill adds €12bn a year to federal spending. Both sites share 2% of the increase equally. The preview assumes an approved budget and unchanged interest rates.');
  controls.forEach(([,de,eng],i)=>{ el('controls').children[i].textContent=choose(de,eng); });
  api?.show(f);
}
for (let i=0;i<5;i++) {
  const button = document.createElement('button');
  button.onclick = () => { index=i; show(); };
  el('steps').append(button);
}
controls.forEach(([move])=>{
  const button = document.createElement('button');
  button.onclick = () => api?.move(move);
  button.title=move;
  el('controls').append(button);
});
el('lang').onclick=()=>{ en=!en; show(); };
el('port').onclick=()=>{ city=0; show(); };
el('rail').onclick=()=>{ city=1; show(); };
window.addEventListener('keydown',e=>{ if(/^[1-5]$/.test(e.key)){index=Number(e.key)-1; show();} });
show();

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';
import type { harbour } from './render';
import type { Site } from './model';
import { FreightScene } from '../FreightScene';

type Viewer = ReturnType<typeof harbour>;

function Canvas({ city, status, progress, label, inspect, failed }: Site & {
  label: string; inspect: () => void; failed: () => void;
}) {
  const t = useTranslations('Freight');
  const canvas = useRef<HTMLCanvasElement>(null);
  const api = useRef<Viewer | null>(null);
  const [ready,setReady] = useState(false);
  useEffect(() => {
    const target = canvas.current!;
    let active = true;
    const fallback = () => { if (active) failed(); };
    target.addEventListener('webglcontextlost',fallback);
    import('./render').then(({ harbour }) => {
      if (!active) return;
      api.current = harbour(target,inspect);
      setReady(true);
    }).catch(fallback);
    return () => {
      active=false;
      target.removeEventListener('webglcontextlost',fallback);
      api.current?.dispose();
      api.current=null;
    };
  },[failed,inspect]);
  useEffect(() => {
    if (ready) api.current?.show({city,progress,status});
  },[ready,city,progress,status]);
  return <>
    <div className="relative">
      <canvas ref={canvas} role="img" aria-label={label} className="block aspect-[720/428] w-full cursor-grab active:cursor-grabbing"
        style={{ touchAction: 'pan-y pinch-zoom' }} />
      {!ready && <p role="status" className="absolute inset-0 grid place-items-center">{t('loading')}</p>}
    </div>
    <div className="flex items-center justify-between gap-1 border-b border-border px-1">
      {([['left',ChevronLeft],['right',ChevronRight],['further',Minus],['closer',Plus],['reset',RotateCcw]] as const).map(([name,Icon]) =>
        <button key={name} type="button" className="grid size-11 place-items-center rounded-lg hover:bg-muted"
          title={t(name)} aria-label={t(name)} onClick={() => api.current?.move(name)}><Icon size={18}/></button>)}
    </div>
  </>;
}

export function YardView({ city, progress, status, label, inspect }: Site & { label: string; inspect: () => void }) {
  const t = useTranslations('Freight');
  const [mode,setMode] = useState<'2d'|'3d'|'fallback'>('2d');
  const failed = useCallback(() => setMode('fallback'),[]);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-1 p-2 sm:px-3">
      <div>
        <h3 className="text-base font-semibold sm:text-lg">{t(city)}</h3>
        <p className="text-xs text-muted-foreground">{t('fiction')}</p>
      </div>
      <div className="flex gap-1">
        {(['2d','3d'] as const).map(key =>
          <button type="button" key={key} aria-pressed={key==='3d' ? mode==='3d' : mode!=='3d'} onClick={() => setMode(key)}
            className="size-11 rounded-xl bg-muted font-semibold aria-pressed:bg-primary aria-pressed:text-primary-foreground">{key.toUpperCase()}</button>)}
      </div>
    </div>
    {mode==='3d' ? <Canvas city={city} progress={progress} status={status} label={label} inspect={inspect} failed={failed} /> :
      <FreightScene city={city} building={status==='building'} progress={progress} label={label}/>}
    {mode==='fallback' && <p role="status" className="p-3 text-xs">{t('fallback')}</p>}
    <button type="button" onClick={inspect} className="min-h-11 w-full border-b border-border px-3 text-left font-semibold text-primary">
      {t('inspect')} →
    </button>
  </>;
}

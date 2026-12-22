"use client";

import { useMemo, type ReactNode } from 'react';
import { seatLayout } from '@/components/landing/MajorityHemicycle';
import type { Look } from '@/lib/look';

/** Prototype: the start page's first screen in the three directions (lib/look.ts). The field and the examples are the real ones. */
export function LookHero({ look, form, examples, lead }: { look: Exclude<Look, 'heute'>; form: ReactNode; examples: ReactNode; lead: string }) {
  if (look === 'plenum') return (
    <div data-slot="hero" className="relative">
      <Chamber />
      <h1 id="idea-title" className="relative">Jede Idee braucht eine Mehrheit.</h1>
      <div className="relative mt-6 max-w-2xl">{form}{examples}<p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">{lead}</p></div>
    </div>
  );
  if (look === 'plakat') return (
    <div data-slot="hero" className="relative">
      <h1 id="idea-title" aria-label="Jede Idee braucht eine Mehrheit.">
        <span aria-hidden="true" className="strip-row"><span className="strip strip-1">Jede</span><span className="strip strip-4">Idee</span></span>
        <span aria-hidden="true" className="strip strip-2">braucht</span>
        <span aria-hidden="true" className="strip strip-3">eine</span>
        <span aria-hidden="true" className="strip strip-5">Mehrheit.</span>
      </h1>
      <div className="relative mt-7 max-w-2xl">{form}{examples}<p className="mt-6 max-w-xl text-base leading-relaxed">{lead}</p></div>
    </div>
  );
  return (
    <div data-slot="hero" className="sheet relative max-w-2xl">
      <div className="form-head"><span>Vorlage</span><span>Az. 1/2025</span></div>
      <div className="form-row"><span className="form-label">Betr.</span><h1 id="idea-title">Jede Idee braucht eine <em data-slot="accent">Mehrheit.</em></h1></div>
      <div className="form-row"><span className="form-label">Vorschlag</span><div className="min-w-0 flex-1">{form}{examples}</div></div>
      <div className="form-row"><span className="form-label">Verfahren</span><p className="text-[15px] leading-relaxed">{lead}</p></div>
      <ul className="cosign" aria-label="Wer mitzeichnen muss">
        {['Koalition', 'Bundestag', 'Bundesrat', 'Karlsruhe'].map(body => <li key={body}><span>{body}</span></li>)}
      </ul>
    </div>
  );
}

/** The Bundestag's 630 seats; the 316 that make a majority are taken, the gold line of the logo runs through the middle. */
function Chamber() {
  const seats = useMemo(() => seatLayout(630), []);
  return (
    <svg data-slot="chamber" viewBox="0 0 720 404" aria-hidden="true" className="relative left-1/2 w-[136vw] max-w-[1120px] -translate-x-1/2">
      {seats.map((seat, index) => <circle key={index} cx={seat.x} cy={seat.y} r={6.7} className={index < 316 ? 'seat-taken' : 'seat-free'} />)}
      <line x1={360} x2={360} y1={8} y2={300} stroke="var(--color-majority)" strokeWidth={7} strokeLinecap="round" />
    </svg>
  );
}

/** Prototype: the head of Lage in the three directions. `numbers` is the game's own strip of key numbers. */
export function LookLageHead({ look, title, month, of, party, numbers, action }: {
  look: Exclude<Look, 'heute'>; title: string; month: number; of: number; party: string; numbers: ReactNode; action: ReactNode;
}) {
  const left = of - month;
  if (look === 'plenum') return (
    <header data-slot="lage-head">
      <h1>{title}</h1>
      <Term month={month} of={of} />
      <p className="mt-1.5 text-sm text-muted-foreground">Monat {month} von {of}, noch {left} bis zur Wahl</p>
      <div className="mt-5">{numbers}</div>
      <div className="mt-4 md:hidden">{action}</div>
    </header>
  );
  if (look === 'plakat') {
    const [name, year] = title.split(' ');
    return (
      <header data-slot="lage-head">
        <p className="poster-line">{party}. Noch {left} Monate bis zur Wahl.</p>
        <h1>{name} <span>{year}</span></h1>
        {numbers}
        <div className="mt-4 md:hidden">{action}</div>
      </header>
    );
  }
  return (
    <header data-slot="lage-head" className="sheet">
      <div className="form-head"><span>Lagevortrag</span><span>Bl. {month} von {of}</span></div>
      <h1>{title}</h1>
      <p className="typed">Wiedervorlage: Bundestagswahl, in {left} Monaten</p>
      <div className="mt-4">{numbers}</div>
      <div className="mt-4 md:hidden">{action}</div>
    </header>
  );
}

/** The term as one row of the chamber: a seat per month, the months governed are taken. */
function Term({ month, of }: { month: number; of: number }) {
  return (
    <svg viewBox="0 0 350 40" className="mt-3 w-full max-w-md" aria-hidden="true">
      {Array.from({ length: of }, (_, index) => {
        const x = (index + 0.5) / of;
        return <circle key={index} cx={x * 350} cy={6 + 26 * (2 * x - 1) ** 2} r={2.7} className={index < month ? 'seat-taken' : 'seat-free'} />;
      })}
    </svg>
  );
}

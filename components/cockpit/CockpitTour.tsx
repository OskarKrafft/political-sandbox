"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { prefersReducedMotion } from '@/lib/motion';

interface TourStep {
  /** The element's `data-tour` name; a step whose element is not on screen is left out. */
  target: string;
  title: string;
  text: string;
}

const STEPS: TourStep[] = [
  {
    target: 'kpis', title: 'Deine Anzeigen',
    text: 'Hier siehst du, wie es dir geht: Umfrage, Zustimmung zur Regierung, deine Parteibasis und – in einer Koalition – wie fest sie hält und wie zufrieden dein Partner ist. Der Balken zeigt, wo es gefährlich wird. Tipp auf eine Anzeige, und sie erklärt sich.',
  },
  {
    target: 'agenda', title: 'Was diesen Monat ansteht',
    text: 'Jeden Monat liegt hier, was ansteht, und woher es kommt. Manches kommt ohne dich aus: Dann entscheidet deine Partei vernünftig, und du kannst eingreifen, musst aber nicht. Alles andere wartet auf dich.',
  },
  {
    target: 'move', title: 'Dein Zug',
    text: 'Einmal im Monat setzt du einen Akzent: eine Karte, die deine Berater vorschlagen, oder ein eigener Vorschlag in deinen Worten. Ob er durchkommt, entscheiden der Partner, der Bundestag und der Bundesrat – jeder nach eigenen Interessen.',
  },
  {
    target: 'areas', title: 'Die Bereiche',
    text: 'Hier liegt die Tiefe, wenn du sie willst: der Kalender, deine Vorhaben, die Analyse mit „Warum?“, das jede Bewegung einer Zahl auf ihre Ursachen zurückführt, dein Team und die Presse.',
  },
  {
    target: 'glance', title: 'Die Lage auf einen Blick',
    text: 'Daneben steht, was als Nächstes ansteht, was die Presse schreibt und was dein Team dir vorschlägt. Ein Tipp auf „Kalender“, „Presse“ oder „Team“ führt weiter.',
  },
  {
    target: 'end', title: 'Monat beenden',
    text: 'Fertig? Dann beende den Monat. Die Welt rechnet weiter, und die Monatsbilanz zeigt, was deine Züge bewirkt haben – und warum.',
  },
];

/**
 * In opposition, two steps (persona run 8: six steps before the first
 * political move were too many for a player who came to press the
 * government; run 12: still too long a way in). The move now carries the
 * coalition's state itself („Was möchtest du erreichen?“), so the tour shows the
 * move and the month's end.
 */
const OPPOSITION_STEPS: TourStep[] = [
  {
    target: 'move', title: 'Dein Zug',
    text: 'Die Regierung hat die Mehrheit, aber wie du Opposition machst, entscheidest du. Unter „Was möchtest du erreichen?“ liegen deine Züge: für eigene Ideen werben, mit einer Regierungspartei ins Gespräch kommen, einen Antrag stellen oder die Regierung zur Rede stellen. Dort steht auch, wie die Regierung gerade dasteht. Tippe einen Zug an, um zu sehen, was er bringt; gespielt wird er erst danach.',
  },
  {
    target: 'end', title: 'Monat beenden',
    text: 'Einen Zug pro Monat, dann beendest du ihn. Die Welt rechnet weiter, und die Bilanz zeigt, was dein Zug bewirkt hat.',
  },
];

/**
 * The tour that starts by itself: three steps (the gauges, the move, the end of the month). Persona run 8
 * (December 4): five of six personas named the six-step tour before the first move as what slowed them most.
 * The full tour stays one tap away („Rundgang starten“ in the rules).
 */
const SHORT = new Set(['kpis', 'move', 'end']);

const PAD = 8;
const CARD_WIDTH = 360;

/** The element a step points at: the visible one, if several carry the name (the header's and the phone's button). */
function targetOf(name: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`));
  return all.find(element => { const box = element.getBoundingClientRect(); return box.width > 0 && box.height > 0; }) ?? null;
}

/**
 * A short tour of the cockpit on the first month (October 28: the game should
 * introduce its dynamics nicely). A spotlight moves from the gauges to the
 * month's decisions, the move, the dossiers, the situation and the end of the
 * month, each with two or three sentences. Skippable at every step, shown once
 * per browser, restartable from "Spielregeln". Nothing in the world depends on it.
 */
export function CockpitTour({ open, onClose, opposition = false, short = false, decision = null }: {
  open: boolean;
  onClose: () => void;
  opposition?: boolean;
  short?: boolean;
  /** A decision that already waits: the last step points to it instead of the end of the month (persona run 9). */
  decision?: string | null;
}) {
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [cardHeight, setCardHeight] = useState(240);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => { setSteps((opposition ? OPPOSITION_STEPS : STEPS).filter(step => (!short || SHORT.has(step.target)) && targetOf(step.target))); setIndex(0); });
    return () => cancelAnimationFrame(frame);
  }, [open, opposition, short]);

  const shown = steps[index];
  // Memoised: the effects below follow the step by identity.
  const step = useMemo(() => shown?.target === 'end' && decision
    ? { ...shown, title: 'Zur Entscheidung', text: `Eine Lage wartet schon auf dich: „${decision}“. Dieser Knopf führt zu ihr; ist sie entschieden, beendest du hier den Monat.` }
    : shown, [shown, decision]);
  const measure = useCallback(() => {
    const element = step ? targetOf(step.target) : null;
    setBox(element ? element.getBoundingClientRect() : null);
    if (card.current) setCardHeight(card.current.offsetHeight);
  }, [step]);

  // Bring the step's element into view, then follow it while the page settles, scrolls or resizes.
  useLayoutEffect(() => {
    if (!open || !step) return;
    const element = targetOf(step.target);
    if (!element) return;
    const sticky = element.closest('header');
    if (!sticky) element.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    let frame = 0;
    const started = performance.now();
    const follow = () => { measure(); if (performance.now() - started < 700) frame = requestAnimationFrame(follow); };
    frame = requestAnimationFrame(follow);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [open, step, measure]);

  useEffect(() => { if (open && step) card.current?.focus(); }, [open, step]);

  if (!open || !step) return null;
  const last = index === steps.length - 1;
  const viewport = typeof window !== 'undefined' ? { width: window.innerWidth, height: window.innerHeight } : { width: 1280, height: 800 };
  const width = Math.min(CARD_WIDTH, viewport.width - 32);
  // The card sits below the spotlight where there is room, else above it, else inside the screen's lower half.
  const below = box ? box.bottom + PAD + 12 : viewport.height / 2;
  const above = box ? box.top - PAD - 12 : viewport.height / 2;
  const placeBelow = !box || viewport.height - below > cardHeight || above < cardHeight;
  // Always fully on screen, whatever the spotlight's size (a persona on a phone lost the card under a tall panel, December 4).
  const top = placeBelow ? Math.max(16, Math.min(below, viewport.height - cardHeight - 16)) : undefined;
  const bottom = placeBelow ? undefined : Math.max(16, Math.min(viewport.height - above, viewport.height - cardHeight - 16));
  const left = Math.max(16, Math.min((box ? box.left : 16), viewport.width - width - 16));

  return (
    <div className="fixed inset-0 z-[80]" onKeyDown={event => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') setIndex(current => Math.min(steps.length - 1, current + 1));
      if (event.key === 'ArrowLeft') setIndex(current => Math.max(0, current - 1));
    }}>
      {/* The page stays visible but not clickable; the spotlight cuts it out around the step's element. */}
      {/* A tap beside the card ends the tour instead of doing nothing (personas tapped the page behind it and got stuck). */}
      {/* A tap on the spotlit element does what it says (quick check 17: Selin tapped „Zur Entscheidung“ through the tour, twice). */}
      <div className="absolute inset-0" aria-hidden="true" onClick={event => {
        const inside = box && event.clientX >= box.left - PAD && event.clientX <= box.right + PAD && event.clientY >= box.top - PAD && event.clientY <= box.bottom + PAD;
        onClose();
        if (inside) targetOf(step.target)?.click();
      }} />
      {box && (
        <div aria-hidden="true" className="tour-spotlight pointer-events-none fixed rounded-xl"
          style={{ top: box.top - PAD, left: box.left - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 }} />
      )}
      <div ref={card} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-text"
        className="tour-card fixed rounded-2xl border border-border bg-card p-5 shadow-2xl outline-none"
        style={{ width, left, ...(top !== undefined ? { top } : { bottom }) }}>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Rundgang · {index + 1} von {steps.length}</p>
        <h2 id="tour-title" className="mt-1 font-display text-xl font-semibold">{step.title}</h2>
        <p id="tour-text" className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
        <div className="mt-4 flex items-center gap-2">
          <span className="mr-auto flex gap-1" aria-hidden="true">
            {steps.map((entry, position) => <span key={entry.target} className={`h-1.5 rounded-full transition-all ${position === index ? 'w-5 bg-primary' : 'w-1.5 bg-muted-foreground/30'}`} />)}
          </span>
          {!last && <Button size="sm" variant="ghost" onClick={onClose}>Überspringen</Button>}
          {index > 0 && <Button size="sm" variant="outline" onClick={() => setIndex(index - 1)}>Zurück</Button>}
          <Button size="sm" onClick={() => {
            if (!last) { setIndex(index + 1); return; }
            onClose();
            // The decision waits: the last step's button takes the player there at once.
            if (step.target === 'end' && decision) targetOf('end')?.click();
          }}>{last ? (step.target === 'end' && decision ? 'Zur Entscheidung' : 'Los geht’s') : 'Weiter'}</Button>
        </div>
      </div>
    </div>
  );
}

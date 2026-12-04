"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DETAIL_LEVELS, useUiPreferences, type DetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';

/** The player's choice of how much of the model to see; the world is the same in every level. */
export function DetailLevelSwitch({ className }: { className?: string }) {
  const level = useUiPreferences(state => state.detailLevel);
  const setLevel = useUiPreferences(state => state.setDetailLevel);
  return (
    <div role="radiogroup" aria-label="Detailstufe" className={cn('inline-flex rounded-lg border border-border bg-muted p-0.5', className)}>
      {DETAIL_LEVELS.map(option => (
        <button
          key={option.id}
          type="button"
          role="radio"
          aria-checked={level === option.id}
          title={option.description}
          onClick={() => setLevel(option.id)}
          className={cn(
            'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary',
            level === option.id ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const loop = (opposition: boolean) => [
  { title: 'Lage lesen', text: 'Jeder Monat beginnt mit dem Lagevortrag: was auf dem Tisch liegt, was du im Blick behalten solltest, wie es um deine Ziele steht.' },
  opposition
    ? { title: 'Deinen Zug machen', text: 'Ein Antrag, der die Koalition spaltet, ein Auftritt, ein Bündnis – die Berater schlagen passende Züge vor. Eigene Anträge kosten keinen Monat, binden aber Gestaltungskraft.' }
    : { title: 'Deinen Zug machen', text: 'Eine Karte pro Monat aus dem Aktionsmenü – die Berater schlagen passende vor. Eigene Gesetzentwürfe kosten keinen Monat, binden aber Gestaltungskraft.' },
  opposition
    ? { title: 'Monat beenden', text: 'Die Welt rechnet weiter: Der Bundestag stimmt ab, Wählerinnen reagieren, in der Koalition knirscht es – oder sie hält. Die Monatsbilanz zeigt, was deine Züge bewirkt haben.' }
    : { title: 'Monat beenden', text: 'Die Welt rechnet weiter: Gremien entscheiden, Wählerinnen reagieren, dein Partner erinnert sich. Die Monatsbilanz zeigt, was deine Züge bewirkt haben.' },
];

/** Shown once at the start of a term (in government or in opposition): how a month works, and how much detail the player wants. */
export function WelcomeDialog({ open, onChoose, opposition = false }: { open: boolean; onChoose: (level: DetailLevel) => void; opposition?: boolean }) {
  return (
    <Dialog open={open} onOpenChange={value => { if (!value) onChoose(useUiPreferences.getState().detailLevel); }}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">{opposition ? 'Wie möchtest du Opposition machen?' : 'Wie möchtest du regieren?'}</DialogTitle>
          <DialogDescription>So läuft ein Monat. Die Detailstufe kannst du jederzeit oben ändern; die Welt rechnet in jeder Stufe gleich.</DialogDescription>
        </DialogHeader>
        <ol className="grid sm:grid-cols-3 gap-3 my-2">
          {loop(opposition).map((step, index) => (
            <li key={step.title} className="rounded-lg bg-muted/50 p-3">
              <p className="text-xs text-muted-foreground tabular-nums">Schritt {index + 1}</p>
              <p className="font-semibold text-sm mt-0.5">{step.title}</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{step.text}</p>
            </li>
          ))}
        </ol>
        <div className="grid sm:grid-cols-3 gap-3" role="group" aria-label="Detailstufe wählen">
          {DETAIL_LEVELS.map(option => (
            <Button key={option.id} variant={option.id === 'simple' ? 'default' : 'outline'} className="h-auto flex-col items-start whitespace-normal p-3 text-left" onClick={() => onChoose(option.id)} aria-label={`Spielen mit Detailstufe ${option.label}`}>
              <span className="font-semibold">{option.label}</span>
              <span className="text-xs font-normal opacity-80 mt-1 leading-snug">{option.description}</span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}

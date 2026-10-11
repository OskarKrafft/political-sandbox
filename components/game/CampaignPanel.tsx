import { useMemo } from 'react';
import type { GameState } from '@/lib/types/game-state';
import type { World } from '@/lib/types/world';
import { dilemmaFor } from '@/lib/game-data/campaign-events';
import { REFORM_CARDS } from '@/lib/game-data/reforms';
import { CAMPAIGN_END_ROUND, roundDate } from '@/lib/game-engine/Campaign';
import { cardBill, getCardBlockReason, HAND_LIMIT, reformStatus } from '@/lib/game-engine/action-availability';
import { describeActs, forecastAlternatives, formatForecast } from '@/lib/game-engine/world/forecast';
import { formatPreview, previewActs, stageLabel, stagePhrase } from '@/lib/game-engine/world/legislation';
import { formatParameter } from '@/lib/game-engine/world/changes';
import { formatDistribution } from '@/lib/game-engine/world/distribution';
import { Button } from '@/components/ui/button';
import { ALL_POLITICIANS } from '@/lib/game-data/politicians';
import { ForecastChips } from './ForecastChips';
import { GoalsProgress } from './GoalsProgress';

interface ImplementationItem {
  id: string;
  label: string;
  change: string;
  progress: number;
  fullRound: number;
}

/** Rules that are enacted but not yet fully implemented. */
export function implementationQueue(world: World): ImplementationItem[] {
  const items: ImplementationItem[] = [];
  for (const institution of Object.values(world.institutions)) {
    for (const [parameter, ramp] of Object.entries(institution.ramps)) {
      const span = ramp.to - ramp.from;
      if (Math.abs(span) < 1e-9) continue;
      const progress = (institution.effective[parameter] - ramp.from) / span;
      if (progress >= 0.999) continue;
      const definition = institution.parameterDefinitions[parameter];
      // Years (a budget law, an emergency) take effect at once; they are not implemented.
      if (definition.unit === 'Jahr') continue;
      const format = (value: number) => formatParameter(value, definition.unit);
      items.push({
        id: `${institution.id}.${parameter}`, label: institution.label,
        change: `${definition.label}: ${format(ramp.from)} → ${format(ramp.to)} ${definition.unit}`,
        progress: Math.max(0, progress), fullRound: ramp.startRound + institution.implementationLag,
      });
    }
  }
  return items.sort((a, b) => a.fullRound - b.fullRound);
}

export function CampaignPanel({ state, onChoose, onDrawReform }: {
  state: GameState;
  onChoose: (instanceId: string, choiceId: string) => void;
  onDrawReform: (id: string) => void;
}) {
  const pending = state.campaign.pendingDilemma;
  const world = state.world;
  const dilemma = useMemo(() => pending ? dilemmaFor(pending, world) : null, [pending, world]);
  const choiceViews = useMemo(() => {
    if (!world || !dilemma) return null;
    const player = world.meta.player;
    const forecasts = forecastAlternatives(world, player, dilemma.choices.map(choice => choice.acts));
    return dilemma.choices.map((choice, index) => ({
      facts: describeActs(world, player, choice.acts),
      procedure: previewActs(world, player, choice.acts),
      estimate: formatForecast(forecasts[index]),
    }));
  }, [world, dilemma]);
  const queue = world ? implementationQueue(world) : [];

  return <div className="space-y-6">
    <section className="glass-card rounded-xl p-5" aria-label="Ihre Ziele">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-display text-lg font-semibold">Ihre Ziele bis September 2029</h2>
        <span className="text-xs text-muted-foreground">Noch {CAMPAIGN_END_ROUND - state.round.number} Monate · Runde {state.round.number}/{CAMPAIGN_END_ROUND}</span>
      </div>
      <GoalsProgress state={state} />
      <details className="mt-4 text-sm text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">Spielregeln & Bilanz</summary>
        <p className="mt-2">Jede Karte oder „Nächste Runde“ verbraucht einen Monat. Eigene Gesetzentwürfe aus der Gesetzeswerkstatt verbrauchen keinen Monat, binden aber Gestaltungskraft, bis sie entschieden sind. Karten und Entscheidungen setzen keine Werte: Sie bringen Gesetzentwürfe ein, senden Botschaften und prägen den Umgang mit anderen Akteuren. Wie Wählergruppen, Parteiflügel und die Union darauf reagieren, berechnet das Weltmodell. Die Beraterprognose auf jeder Option ist eine Schätzung unter den aktuellen Annahmen. Wie streng Parteien auf Haushaltsdisziplin pochen, wie viel Steuer sie mittragen und wie weit der Koalitionsvertrag reicht, hängt von der Lage ab – das Lagebild zeigt es unter „Verhalten nach Lage“.</p>
        <p className="mt-2">Ein Gesetz gilt erst, wenn es sein Verfahren übersteht: Die Union stimmt im Koalitionsausschuss nach ihren Interessen, roten Linien, dem Koalitionsvertrag und ihren Erfahrungen mit Ihnen; im Bundestag zählen die Sitze, im Bundesrat die Stimmen der Landesregierungen. Steuern auf Länderanteile und Finanzhilfen an die Länder brauchen deren Zustimmung.</p>
        <p className="mt-2">Probleme wachsen, wenn niemand handelt, und Programme wirken erst nach ihrer Umsetzungszeit. Die Union verfolgt eine eigene Agenda und legt regelmäßig Vorhaben vor. Fällt die Koalitionsstabilität unter die Schmerzgrenze der Union, verlässt sie die Regierung; fällt die Mitgliederzustimmung auf 20 oder weniger, verliert die Führung ihr Amt.</p>
        <p className="mt-2">Es gibt keinen festen Sieg. Bei der Wahl im September 2029 zieht das Spiel Bilanz über Ihre eigenen Ziele: Welche Bedingungen sind erfüllt, welche nicht? Wahlergebnisse sind auf 100 % normierte Werte eines Modells mit ausgewiesenen Annahmen, keine Prognose.</p>
      </details>
    </section>

    {dilemma && pending && <section className="rounded-xl border-2 border-warning/50 bg-warning/5 p-6" aria-labelledby="dilemma-title">
      <p className="text-xs font-semibold uppercase tracking-widest text-warning mb-2">{dilemma.trigger.kind === 'initiative' ? 'Initiative des Koalitionspartners' : dilemma.trigger.kind === 'budget' ? 'Haushaltsaufstellung' : 'Politische Entscheidung'} · vor dem Monatszug</p>
      <h2 id="dilemma-title" className="font-display text-2xl font-semibold">{dilemma.title}</h2>
      <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{dilemma.description}</p>
      <div className="grid xl:grid-cols-3 gap-4 mt-5">
        {dilemma.choices.map((choice, index) => <button key={choice.id} aria-label={`Wählen: ${choice.title}`} onClick={() => onChoose(pending.instanceId, choice.id)} className="flex flex-col items-start rounded-xl border border-border bg-card p-4 text-left hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary transition-colors">
          <h3 className="font-semibold">{choice.title}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{choice.description}</p>
          {choiceViews && <ul className="mt-3 space-y-1 text-xs text-muted-foreground list-disc pl-4">{choiceViews[index].facts.map(fact => <li key={fact}>{fact}</li>)}</ul>}
          {choiceViews && choiceViews[index].procedure.map((preview, line) => <div key={line} className="mt-2 text-xs">
            <p className={preview.passes && !preview.risks.length ? 'text-muted-foreground' : 'text-warning'}>{formatPreview(preview)}</p>
            {formatDistribution(preview.distribution) && <p className="text-muted-foreground mt-0.5">{formatDistribution(preview.distribution)}</p>}
          </div>)}
          {choiceViews && <ForecastChips items={choiceViews[index].estimate} className="mt-3 pt-3 border-t border-border w-full" />}
        </button>)}
      </div>
      <p className="text-xs text-muted-foreground mt-4">Die Entscheidung selbst verbraucht keinen Monat. Ihre Folgen ergeben sich aus dem Weltmodell und werden über die nächsten Monate sichtbar.</p>
    </section>}

    {queue.length > 0 && <section className="glass-card rounded-xl p-5" aria-label="In Umsetzung">
      <h2 className="font-display text-lg font-semibold">Beschlossen, aber noch in Umsetzung</h2>
      <div className="grid md:grid-cols-2 gap-3 mt-3">{queue.map(item => {
        const date = roundDate(item.fullRound);
        return <div key={item.id} className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">Volle Wirkung ab {date.month.toString().padStart(2, '0')}/{date.year}</p>
          <h3 className="font-medium mt-1">{item.label}</h3>
          <p className="text-xs text-muted-foreground mt-1">{item.change}</p>
          <div className="h-1.5 rounded-full bg-muted mt-2 overflow-hidden"><div className="h-full bg-primary" style={{ width: `${Math.round(item.progress * 100)}%` }} /></div>
        </div>;
      })}</div>
    </section>}

    <details className="glass-card rounded-xl p-5">
      <summary className="cursor-pointer font-display font-semibold">Regierungsauftrag & Reformen · {REFORM_CARDS.filter(card => reformStatus(state, card) === 'enacted').length}/{REFORM_CARDS.length} beschlossen</summary>
      <p className="text-sm text-muted-foreground mt-3">Ein SPD-Ministerium oder ein hoher, von der SPD verantworteter Schwerpunkt im Koalitionsvertrag eröffnet die jeweilige Reform.</p>
      <div className="grid md:grid-cols-2 gap-3 mt-4">{REFORM_CARDS.map(card => {
        const status = reformStatus(state, card);
        const bill = cardBill(state, card);
        const completed = status === 'enacted' || status === 'pending';
        const inHand = state.hand.some(held => held.id === card.id);
        const blocked = getCardBlockReason(state, card);
        const note = status === 'enacted' ? 'Beschlossen — Teil Ihrer Regierungsbilanz.'
          : status === 'pending' ? `Im Gesetzgebungsverfahren: ${stageLabel(world!, bill!)}.`
          : inHand ? 'Bereits auf Ihrer Hand.'
          : blocked ?? (status === 'failed' ? `Zuletzt gescheitert ${stagePhrase(world!, bill!)}; kann erneut eingebracht werden.` : 'Durch Ihr Verhandlungsmandat freigeschaltet.');
        return <div key={card.id} className="rounded-lg border border-border p-4">
          <h3 className="font-semibold">{card.name}</h3>
          <p className="text-xs text-muted-foreground mt-2">{note}</p>
          {!completed && <Button size="sm" variant="outline" className="mt-3" disabled={!!blocked || inHand || state.hand.length >= HAND_LIMIT} onClick={() => onDrawReform(card.id)} aria-label={`${card.name} auf die Hand nehmen`}>Reform auf die Hand nehmen</Button>}
        </div>;
      })}</div>
      <h3 className="font-semibold mt-5 mb-2">Ihr Kabinett</h3>
      <ul className="grid md:grid-cols-2 gap-2 text-sm text-muted-foreground">{state.cabinet.map(member => <li key={member.ministry}><span className="text-foreground">{member.ministry}</span> · {ALL_POLITICIANS[member.politicianId]?.name ?? member.politicianId}</li>)}</ul>
    </details>
  </div>;
}

import type { GameState, GameEffect } from '@/lib/types/game-state';
import { DILEMMAS_BY_ID } from '@/lib/game-data/campaign-events';
import { REFORM_CARDS } from '@/lib/game-data/reforms';
import { CAMPAIGN_END_ROUND, ELECTION_TARGETS, normalizeVoteShares, roundDate } from '@/lib/game-engine/Campaign';
import { getCardBlockReason, HAND_LIMIT } from '@/lib/game-engine/action-availability';
import { effectLabel } from '@/lib/game-engine/effect-labels';
import { Button } from '@/components/ui/button';
import { ALL_POLITICIANS } from '@/lib/game-data/politicians';

export function EffectList({ effects }: { effects: GameEffect[] }) {
  return <div className="flex flex-wrap gap-1.5 mt-3">{effects.map((effect, index) => (
    <span key={index} className={`rounded-full px-2 py-1 text-xs ${effect.delta >= 0 ? 'bg-success/10 text-success' : 'bg-destructive/10 text-destructive'}`}>{effectLabel(effect)}</span>
  ))}</div>;
}

export function CampaignPanel({ state, onChoose, onDrawReform }: {
  state: GameState;
  onChoose: (instanceId: string, choiceId: string) => void;
  onDrawReform: (id: string) => void;
}) {
  const pending = state.campaign.pendingDilemma;
  const dilemma = pending ? DILEMMAS_BY_ID[pending.dilemmaId] : null;
  const shares = normalizeVoteShares(state.polls);
  return <div className="space-y-6">
    <section className="glass-card rounded-xl p-5" aria-label="Kampagnenziel">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-display text-lg font-semibold">Ihr Auftrag bis September 2029</h2>
        <span className="text-xs text-muted-foreground">Noch {CAMPAIGN_END_ROUND - state.round.number} Monate · Runde {state.round.number}/{CAMPAIGN_END_ROUND}</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'SPD-Wahlziel (normiert)', value: shares.SPD, target: ELECTION_TARGETS.spd, suffix: '%' },
          { label: 'Stabile Koalition', value: state.coalition?.stability ?? 0, target: ELECTION_TARGETS.stability, suffix: '' },
          { label: 'Rückhalt der Basis', value: state.memberApproval, target: ELECTION_TARGETS.members, suffix: '' },
        ].map(goal => <div key={goal.label} className="rounded-lg bg-muted/50 p-3">
          <p className="text-xs text-muted-foreground">{goal.label}</p>
          <p className={`font-display text-xl font-semibold mt-1 ${goal.value >= goal.target ? 'text-success' : 'text-foreground'}`}>{goal.value.toLocaleString('de-DE')}{goal.suffix} <span className="text-xs text-muted-foreground">/ {goal.target}{goal.suffix}</span></p>
        </div>)}
      </div>
      <details className="mt-4 text-sm text-muted-foreground">
        <summary className="cursor-pointer font-medium text-foreground">Spielregeln & Erfolgsbedingungen</summary>
        <p className="mt-2">Jede Karte oder „Nächste Runde“ verbraucht einen Monat. Pro Monat verlieren Zustimmung, Mitglieder und Stabilität jeweils einen Punkt. Gewöhnliche Karten kehren nach vier Runden zurück; Reformen wirken einmalig. Sie können bis zu fünf Karten halten.</p>
        <p className="mt-2">Politische Entscheidungen lösen Sie vor Ihrem Monatszug. Bei Stabilität 0 bricht die Regierung; bei Mitgliederzustimmung 10 oder weniger verliert die Führung ihr Amt. Für einen Wahlsieg müssen alle drei Ziele am Ende erfüllt sein.</p>
        <p className="mt-2">Das Wahlziel nutzt auf 100 % normierte Umfragewerte. Diese vereinfachten Spielregeln sind keine Wahlprognose. Ausstehende Folgen nach September 2029 zählen nicht mehr zur Bilanz.</p>
      </details>
    </section>

    {dilemma && pending && <section className="rounded-xl border-2 border-warning/50 bg-warning/5 p-6" aria-labelledby="dilemma-title">
      <p className="text-xs font-semibold uppercase tracking-widest text-warning mb-2">Politische Entscheidung · vor dem Monatszug</p>
      <h2 id="dilemma-title" className="font-display text-2xl font-semibold">{dilemma.title}</h2>
      <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{dilemma.description}</p>
      <div className="grid xl:grid-cols-3 gap-4 mt-5">
        {dilemma.choices.map(choice => <button key={choice.id} aria-label={`Wählen: ${choice.title}`} onClick={() => onChoose(pending.instanceId, choice.id)} className="flex flex-col items-start rounded-xl border border-border bg-card p-4 text-left hover:border-primary hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary transition-colors">
          <h3 className="font-semibold">{choice.title}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{choice.description}</p>
          <EffectList effects={choice.effects} />
          {choice.delayed && <div className="mt-4 pt-3 border-t border-border"><p className="text-xs font-medium">In {choice.delayed.afterRounds} Monaten: {choice.delayed.title}</p><EffectList effects={choice.delayed.effects} /></div>}
        </button>)}
      </div>
      <p className="text-xs text-muted-foreground mt-4">Die Entscheidung selbst verbraucht keinen Monat. Sofortige und spätere Wirkungen werden im Spielstand gespeichert.</p>
    </section>}

    {state.campaign.scheduledConsequences.length > 0 && <section className="glass-card rounded-xl p-5" aria-label="Anstehende Folgen">
      <h2 className="font-display text-lg font-semibold">Ihre Entscheidungen wirken weiter</h2>
      <div className="grid md:grid-cols-2 gap-3 mt-3">{state.campaign.scheduledConsequences.map(consequence => {
        const date = roundDate(consequence.dueRound);
        return <div key={consequence.id} className="rounded-lg border border-border p-3">
          <p className="text-xs text-muted-foreground">{date.month.toString().padStart(2, '0')}/{date.year} · in {consequence.dueRound - state.round.number} Monaten</p>
          <h3 className="font-medium mt-1">{consequence.title}</h3><EffectList effects={consequence.effects} />
        </div>;
      })}</div>
    </section>}

    <details className="glass-card rounded-xl p-5">
      <summary className="cursor-pointer font-display font-semibold">Regierungsauftrag & Reformen · {REFORM_CARDS.filter(card => state.discardedActionIds.includes(card.id)).length}/{REFORM_CARDS.length} umgesetzt</summary>
      <p className="text-sm text-muted-foreground mt-3">Ein SPD-Ministerium oder ein hoher, von der SPD verantworteter Schwerpunkt im Koalitionsvertrag eröffnet die jeweilige Reform.</p>
      <div className="grid md:grid-cols-2 gap-3 mt-4">{REFORM_CARDS.map(card => {
        const completed = state.discardedActionIds.includes(card.id);
        const inHand = state.hand.some(held => held.id === card.id);
        const blocked = getCardBlockReason(state, card);
        return <div key={card.id} className="rounded-lg border border-border p-4">
          <h3 className="font-semibold">{card.name}</h3>
          <p className="text-xs text-muted-foreground mt-2">{completed ? 'Umgesetzt — Teil Ihrer Regierungsbilanz.' : inHand ? 'Bereits auf Ihrer Hand.' : blocked ?? 'Durch Ihr Verhandlungsmandat freigeschaltet.'}</p>
          {!completed && <Button size="sm" variant="outline" className="mt-3" disabled={!!blocked || inHand || state.hand.length >= HAND_LIMIT} onClick={() => onDrawReform(card.id)} aria-label={`${card.name} auf die Hand nehmen`}>Reform auf die Hand nehmen</Button>}
        </div>;
      })}</div>
      <h3 className="font-semibold mt-5 mb-2">Ihr Kabinett</h3>
      <ul className="grid md:grid-cols-2 gap-2 text-sm text-muted-foreground">{state.cabinet.map(member => <li key={member.ministry}><span className="text-foreground">{member.ministry}</span> · {ALL_POLITICIANS[member.politicianId]?.name ?? member.politicianId}</li>)}</ul>
    </details>
  </div>;
}

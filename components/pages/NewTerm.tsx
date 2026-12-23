"use client";

import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, DoorOpen, Handshake } from 'lucide-react';
import type { CabinetAssignment, CoalitionAgreement, CoalitionState, GameState } from '@/lib/types/game-state';
import type { Ministry, Party } from '@/lib/types/enums';
import { PARTY_COLORS } from '@/lib/types/enums';
import type { NegotiationPrepData, NegotiationSession } from '@/lib/types/negotiation';
import { openingNight, termNight } from '@/lib/game-engine/election';
import { subjectName, verbFor, withArticle } from '@/lib/game-engine/world/party-names';
import { formationPlan, governmentFromTalks, talksFor, type CoalitionOption, type TalksSetup } from '@/lib/game-engine/formation';
import { negotiationContext, runDelegation, toAgreement } from '@/lib/game-engine/negotiation';
import { monthLabel } from '@/lib/game-engine/bills';
import { ElectionNight } from '@/components/election/ElectionNight';
import { MajorityHemicycle, type HemicycleParty } from '@/components/landing/MajorityHemicycle';
import { GoalsProgress } from '@/components/game/GoalsProgress';
import { CoalitionFrame, NEW_TERM_STEPS, Panel, SceneHead, type FormationStep } from '@/components/modules/coalition/CoalitionFrame';
import { NegotiationPrepView } from '@/components/modules/coalition/NegotiationPrepView';
import { NegotiationView } from '@/components/modules/coalition/NegotiationView';
import { AgreementScene, DelegationReplay } from '@/components/modules/coalition/AgreementScenes';
import { CabinetSelectionView, suggestedCabinet } from '@/components/modules/coalition/CabinetSelectionView';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { RecordPanel } from '@/components/screens/analysis/RecordPanel';

type Step = 'night' | 'balance' | 'formation' | 'prep' | 'negotiating' | 'agreement' | 'cabinet';

const FRAME_STEP: Record<Exclude<Step, 'night' | 'balance'>, FormationStep> = {
  formation: 'Einladung', prep: 'Mandat', negotiating: 'Verhandlung', agreement: 'Vertrag', cabinet: 'Vertrag',
};

/** The Bundestag from the president's chair: left to right by the parties' course on taxes and spending. */
const seating = (state: GameState, seats: Record<string, number>): HemicycleParty[] => {
  const world = state.world!;
  return Object.entries(seats).filter(([, count]) => count > 0)
    .map(([id, count]) => ({ id, label: world.actors[id]?.displayName ?? id, seats: count, color: (PARTY_COLORS as Record<string, string>)[id] ?? 'var(--color-muted-foreground)', left: world.actors[id]?.preferences.ideal.budget_taxes ?? 0.5 }))
    .sort((a, b) => b.left - a.left)
    .map(({ left: _left, ...party }) => { void _left; return party; });
};

/** The seats in the Bundestag as the world holds them (election day 2025, before the world has held an election). */
const seatsToday = (world: NonNullable<GameState['world']>): Record<string, number> => Object.fromEntries(Object.entries(world.variables)
  .filter(([id]) => id.startsWith('seats.')).map(([id, value]) => [id.slice('seats.'.length), value]));

const pct = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** "Die Grünen erhalten vorab nach Sitzen: Umwelt und Verkehr." – what a further member of the coalition takes before the talks. */
const beforehand = (party: string, ministries: Ministry[]) => (ministries.length
  ? `${subjectName(party)} ${verbFor(party, 'erhält', 'erhalten')} vorab nach Sitzen: ${ministries.join(', ').replace(/, ([^,]+)$/, ' und $1')}.`
  : `${subjectName(party)} ${verbFor(party, 'geht', 'gehen')} bei den Ministerien nach Sitzen leer aus.`);

/**
 * A new legislative term (vision Section 8: "Elections are milestones, not
 * the end"; Section 4.2: opposition is a full role). Election night as the
 * world computed it, the balance of the term behind the player, then the
 * formation: who explores which coalition, whether the player's party is
 * invited, leads or is not needed — and the player's choice to negotiate (the
 * talks of 2025 with today's partner, seats and course) or to go into
 * opposition. The player may also stop the game here. For a party other than
 * the SPD the game opens here too (Level 5): the official night of 2025, no
 * balance behind, the same formation.
 */
export function NewTerm({ state, onOpposition, onGovern, onEnd, onReset }: {
  state: GameState;
  onOpposition: () => void;
  onGovern: (coalition: CoalitionState, agreement: CoalitionAgreement, cabinet: CabinetAssignment[], partyOffices: Record<string, string>) => void;
  onEnd: () => void;
  onReset: () => void;
}) {
  const world = state.world!;
  const record = world.meta.elections?.at(-1);
  // Election day 2025 for a party other than the SPD: the world has held no election of its own yet.
  const opening = !record;
  const term = state.campaign.terms?.at(-1);
  const night = useMemo(() => (opening ? openingNight(undefined, world.meta.player) : termNight(world)), [world, opening]);
  const plan = useMemo(() => formationPlan(world), [world]);
  const [step, setStep] = useState<Step>('night');
  const [option, setOption] = useState<CoalitionOption | null>(null);
  const [prepData, setPrepData] = useState<NegotiationPrepData | null>(null);
  const [mode, setMode] = useState<'simulated' | 'interactive'>('simulated');
  const [session, setSession] = useState<NegotiationSession | null>(null);
  const [agreement, setAgreement] = useState<CoalitionAgreement | null>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const talks: TalksSetup | null = useMemo(() => (option ? talksFor(world, option) : null), [option, world]);
  const ctx = useMemo(() => (talks ? negotiationContext(prepData, talks.scenario) : null), [talks, prepData]);
  const name = (party: string) => world.actors[party]?.displayName ?? party;
  const names = (parties: string[]) => parties.map(name).join(', ').replace(/, ([^,]+)$/, ' und $1');
  const player = world.meta.player;
  const own = name(player);
  const ownSubject = subjectName(own);
  const ownObject = withArticle(own, 'accusative');
  // "Mit der CDU/CSU und den Grünen sondieren"; a coalition of four is named in the panel, the button stays short on a phone.
  const talkLabel = (entry: CoalitionOption) => {
    const others = entry.parties.filter(party => party !== player);
    return plan.player.leads && others.length <= 2 ? `Mit ${others.map(party => withArticle(name(party), 'dative')).join(' und ')} sondieren` : 'Sondierungen aufnehmen';
  };

  // The delegation's talks replayed: the animation only reveals what was computed.
  useEffect(() => {
    if (step !== 'negotiating' || mode === 'interactive') return;
    const timer = setInterval(() => setProgress(current => {
      if (current >= 100) {
        clearInterval(timer);
        if (agreement) setStep('agreement'); else { setFailed(true); setStep('formation'); }
        return 100;
      }
      return current + 4;
    }), 80);
    return () => clearInterval(timer);
  }, [step, mode, agreement]);

  if (step === 'night' && night) {
    if (!record) {
      return (
        <ElectionNight night={night} kicker="Wahlabend · 23. Februar 2025" continueLabel="Wer regiert jetzt?" onContinue={() => setStep('formation')}
          note="Das amtliche Endergebnis der Bundestagswahl 2025: 630 Sitze, Sperrklausel 5 %. Veränderung gegenüber 2021 in Prozentpunkten." />
      );
    }
    return (
      <ElectionNight night={night} kicker={record.early ? 'Wahlabend · vorgezogene Neuwahl' : `Wahlabend · Ende der ${term?.number ?? 1}. Legislatur`}
        continueLabel="Zur Bilanz der Legislatur" onContinue={() => setStep('balance')}
        note={`Die Umfragen des Spiels am Wahltag, auf 100 % normiert – keine Prognose. Sitze nach dem Wahlrecht in Kraft: ${record.totalSeats} Sitze, Sperrklausel ${pct(record.threshold)} %. Veränderung gegenüber der Wahl davor in Prozentpunkten.`} />
    );
  }

  const startTalks = (chosen: CoalitionOption) => { setOption(chosen); setFailed(false); setAgreement(null); setSession(null); setStep('prep'); };
  /** The mandate and who talks, chosen together in the mandate's bar (no dialog in between, December 16). */
  const negotiate = (data: NegotiationPrepData, selected: 'simulated' | 'interactive') => {
    setPrepData(data);
    setMode(selected);
    setProgress(0);
    setAgreement(null);
    if (selected === 'simulated' && talks) {
      const context = negotiationContext(data, talks.scenario);
      const result = runDelegation(context);
      setSession(result);
      if (result.status === 'agreed') setAgreement(toAgreement(context, result, { wings: state.factionApproval }, state.round));
    }
    setStep('negotiating');
  };

  if (step === 'balance' && record) {
    const goals = term?.goals ?? [];
    const reached = goals.filter(goal => goal.met).length;
    const share = record.shares[player] ?? 0;
    return (
      <main className="min-h-screen bg-background px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-8">
          <SceneHead kicker={`${term?.number ?? 1}. Legislatur · bis ${monthLabel(world, record.round)}`}
            title={term?.governing ? 'Deine Regierungsbilanz' : 'Deine Bilanz in der Opposition'}
            lead={`${goals.length ? `${reached} von ${goals.length} ${goals.length === 1 ? 'Ziel' : 'Zielen'} erreicht. ` : ''}${ownSubject} ${verbFor(own, 'erhält', 'erhalten')} ${pct(share)} % und ${record.seats[player] ?? 0} von ${record.totalSeats} Sitzen.`} />
          {world && <RecordPanel world={world} final />}
          {goals.length > 0 && (
            <Panel title="Deine Ziele" label="Bilanz deiner Ziele">
              <GoalsProgress state={state} evaluations={goals} final />
            </Panel>
          )}
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button variant="ghost" onClick={onEnd}>Das Spiel hier beenden</Button>
            <Button size="lg" className="gap-2" onClick={() => setStep('formation')}>Wer regiert jetzt?<ChevronRight className="h-5 w-5" aria-hidden="true" /></Button>
          </div>
        </div>
      </main>
    );
  }

  const frame = (content: React.ReactNode) => (
    <CoalitionFrame step={FRAME_STEP[step as Exclude<Step, 'night' | 'balance'>] ?? 'Einladung'} onReset={onReset} stepsShown={NEW_TERM_STEPS} title={`Regierungsbildung ${record ? monthLabel(world, record.round).split(' ')[1] : '2025'}`}>
      {content}
    </CoalitionFrame>
  );

  if (step === 'formation') {
    const { chosen, without, formateur } = plan;
    // A minority government is said as one: how many votes it lacks (in the third ballot the most votes suffice, Art. 63 Abs. 4 GG).
    const short = (entry: CoalitionOption) => (entry.minority ? ` – ${plan.majority - entry.seats} ${plan.majority - entry.seats === 1 ? 'Stimme' : 'Stimmen'} zu wenig für eine eigene Mehrheit` : '');
    const leads = plan.player.leads;
    const invited = plan.player.invited;
    const title = leads ? 'Du hast den Auftrag' : invited ? `${name(formateur)} lädt ein` : 'Es geht ohne dich';
    // The strongest party may find no majority (the firewalls): then the player leads as the strongest party that can.
    const strongest = Object.entries(seatsToday(world)).sort((a, b) => b[1] - a[1])[0]?.[0];
    const above = strongest && strongest !== player ? name(strongest) : null;
    const lead = leads
      ? `${above ? `${subjectName(above)} ${verbFor(above, 'ist', 'sind')} stärkste Kraft, ${verbFor(above, 'findet', 'finden')} aber keine Mehrheit. ` : ''}${ownSubject} ${verbFor(own, 'ist', 'sind')} ${above ? 'die stärkste Fraktion, die eine bilden kann' : 'stärkste Kraft'}. Du entscheidest, mit wem du sondierst – oder ob du in die Opposition gehst.`
      : invited
        ? chosen.minority
          ? `Eine Mehrheit gibt es nicht. ${name(formateur)} lädt zu einer Minderheitsregierung ein: ${names(chosen.parties)}, zusammen ${chosen.seats} von ${plan.totalSeats} Sitzen${short(chosen)}.`
          : `Als stärkste Fraktion, die eine Mehrheit bilden kann, lädt ${name(formateur)} zu Sondierungen ein: ${names(chosen.parties)}, zusammen ${chosen.seats} von ${plan.totalSeats} Sitzen.`
        : chosen.minority
          ? `Eine Mehrheit ohne ${ownObject} gibt es nicht, mit ${verbFor(own, 'ihr', 'ihnen')} will niemand: ${names(chosen.parties)} regieren ohne eigene Mehrheit (${chosen.seats} von ${plan.totalSeats} Sitzen).`
          : `${names(chosen.parties)} haben ${chosen.seats} von ${plan.totalSeats} Sitzen und bilden die Regierung. ${ownSubject} ${verbFor(own, 'wird', 'werden')} nicht gebraucht.`;
    return frame(
      <div className="space-y-8">
        <SceneHead kicker="Berlin, nach der Wahl" title={title} lead={lead} />
        {failed && <p role="status" className="rounded-xl border border-warning/50 bg-warning/5 p-4 text-sm">Die Gespräche sind gescheitert. Du kannst es mit anderem Mandat oder anderen Partnern versuchen – oder in die Opposition gehen.</p>}
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <Panel title="Der neue Bundestag" label="Mehrheiten im Bundestag" className="p-4 sm:p-6">
            <MajorityHemicycle parties={seating(state, record?.seats ?? seatsToday(world))} majority={plan.majority} initialCoalition={chosen.parties} />
            {plan.ruledOut.length > 0 && (
              <p className="mt-3 text-sm text-muted-foreground">Rechnerisch auch: {plan.ruledOut.slice(0, 3).map(entry => `${names(entry.parties)} (${entry.seats})`).join(', ')} – aber dort will eine Partei nicht mit der anderen regieren.</p>
            )}
          </Panel>
          {/* On a phone the decision comes first, the chamber after it (persona quick check, December 23, 2026: „In die Opposition
              gehen“ lay below the chamber, and the player scrolled for the only thing to do; the leading party's „Mit … sondieren“
              lay there too). Election night has shown the seats already, and each option says its own. */}
          <div className="space-y-4 max-lg:order-first">
            {(leads ? plan.player.choices : invited ? [chosen] : []).map((entry, index) => (
              <Panel key={entry.parties.join('+')} label={`Koalition: ${names(entry.parties)}`} className={cn(index === 0 && 'border-primary/50')}>
                <p className="text-xs text-muted-foreground">{entry.seats} von {plan.totalSeats} Sitzen{short(entry)}{index === 0 && leads ? ' · am nächsten an deinem Kurs' : ''}</p>
                <h2 className="mt-1 font-display text-xl font-semibold">{names(entry.parties)}</h2>
                <ul className="mt-2 space-y-1 text-sm">
                  {entry.members.filter(member => member.party !== player).map(member => (
                    <li key={member.party} className="text-muted-foreground">{name(member.party)}: {member.joins ? 'würde mitregieren' : `zögert – ihr Kurs läge ohne ${ownObject} näher`}</li>
                  ))}
                </ul>
                <Button className="mt-3 w-full gap-2" onClick={() => startTalks(entry)}><Handshake className="h-4 w-4" aria-hidden="true" />{talkLabel(entry)}</Button>
              </Panel>
            ))}
            <Panel label="In die Opposition">
              <h2 className="font-display text-lg font-semibold">In die Opposition</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Dann regieren {names(without.parties)}{without.minority ? ' – ohne eigene Mehrheit' : ''} ({without.seats} Sitze). {ownSubject} {verbFor(own, 'stellt', 'stellen')} Anträge, {verbFor(own, 'stimmt', 'stimmen')} über die Vorlagen der Regierung ab und {verbFor(own, 'kann', 'können')} im Bundesrat und in Karlsruhe bremsen.
              </p>
              <Button variant={leads || invited ? 'outline' : 'default'} className="mt-3 w-full gap-2" onClick={onOpposition}><DoorOpen className="h-4 w-4" aria-hidden="true" />In die Opposition gehen</Button>
            </Panel>
          </div>
        </div>
      </div>,
    );
  }

  if (!talks || !option) return null;
  const partnerName = name(talks.partner);

  if (step === 'prep') {
    return frame(
      <>
        <NegotiationPrepView scenario={talks.scenario} people={Object.values(world.people?.persons ?? {})} onStartNegotiation={negotiate}
          head={talks.others.length ? { kicker: 'Vor den Gesprächen', title: 'Dein Mandat für die Delegation', lead: `Gespräche mit ${withArticle(partnerName, 'dative')}. ${talks.others.map(other => beforehand(name(other.party), other.ministries)).join(' ')}` } : undefined} onBack={() => setStep('formation')} />
      </>,
    );
  }

  if (step === 'negotiating') {
    return frame(mode === 'interactive' && prepData
      ? <NegotiationView scenario={talks.scenario} prepData={prepData} moods={state.factionApproval} onNegotiationComplete={result => { setAgreement(result); setStep('agreement'); }} onBack={() => setStep('prep')} />
      : <DelegationReplay ctx={ctx!} session={session} progress={progress} />);
  }

  const government = agreement ? governmentFromTalks(world, option, talks, agreement.ministryAllocation as Partial<Record<Ministry, Party>>) : null;

  const ownMinistries = government ? Object.entries(government.ministryAllocation).filter(([, party]) => party === player).map(([ministry]) => ministry as Ministry) : [];
  /** The government stands with the team the player swore in. */
  const govern = (assignments: Record<Ministry, string>, partyOffices: Record<string, string>) => {
    if (!agreement || !government) return;
    const coalition: CoalitionState = {
      isActive: true, partners: option.parties, leadingParty: option.leader,
      playerRole: option.leader === player ? 'chancellor' : 'vice-chancellor',
      ministryAllocation: government.ministryAllocation, stability: agreement.stabilityAtSigning,
    };
    const cabinet: CabinetAssignment[] = Object.entries(assignments).map(([ministry, politicianId]) => ({ ministry: ministry as Ministry, politicianId, party: player }));
    onGovern(coalition, { ...agreement, ministryAllocation: government.ministryAllocation, parties: option.parties }, cabinet, partyOffices);
  };

  if (step === 'agreement' && agreement && ctx) {
    // The leadership's team, sworn in from the contract; changing it is the second way (December 16).
    const proposed = government ? suggestedCabinet(ownMinistries, world) : null;
    return frame(<AgreementScene ctx={ctx} agreement={agreement} onContinue={() => setStep('cabinet')} kicker={`Berlin, ${monthLabel(world, world.meta.round)}`} parties={option.parties}
      team={proposed?.seats.map(seat => ({ office: seat.office, person: seat.person }))}
      onSwearIn={proposed ? () => govern(proposed.ministers, proposed.party) : undefined} />);
  }

  if (step === 'cabinet' && agreement && government) {
    return frame(<CabinetSelectionView world={world} obtainedMinistries={ownMinistries} onBack={() => setStep('agreement')} onFormCabinet={govern} />);
  }
  return null;
}

"use client";

import { useMemo, useState } from 'react';
import type { AssignmentTask, World } from '@/lib/types/world';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { assignmentBlockReason, describeChanges, groupTalkOutcome, implementationsInProgress, inquiryOutcome, talkPreview } from '@/lib/game-engine/world/people';
import { scaleChanges } from '@/lib/game-engine/world/legislation';
import { skillLevel } from '@/lib/game-engine/world/people-core';
import { allianceDemands, allianceOutcome, alliablePartners } from '@/lib/game-engine/world/alliances';
import { model } from '@/lib/game-engine/world/settings';
import { assignmentTitle, talkOptions, teamOnDuty } from '@/lib/game-engine/team';
import { partyIds, wingsOf } from '@/lib/game-engine/world/model';
import { pressedCoalition, sorestIssue } from '@/lib/game-engine/opposition';
import { blockSentence, partWords } from '@/lib/game-engine/reason-words';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { TV_SHOW } from '@/lib/game-engine/press-screen';
import { cn } from '@/lib/utils';
import { ToneIcon } from '../ReportList';
import { GlossaryText } from '../GlossaryText';

type Kind = AssignmentTask['kind'];

const KINDS: { kind: Kind; label: string; hint: string }[] = [
  { kind: 'talk', label: 'Gespräch über einen Entwurf', hint: 'Mit jemandem, der über einen deiner Entwürfe entscheidet: Es zählt bei dieser Entscheidung, und du erfährst den Preis.' },
  { kind: 'appearance', label: 'Fernsehinterview', hint: `„${TV_SHOW.name} ${TV_SHOW.accent}“: ${TV_SHOW.host} fragt nach euren Themen, und deine Antworten entscheiden, wie es ankommt.` },
  { kind: 'base', label: 'Basisarbeit', hint: 'Mit einem Parteiflügel sprechen oder die Mitglieder mobilisieren.' },
  { kind: 'alliance', label: 'Bündnis mit einem Verband', hint: 'Er wirbt ein Jahr lang Mitglieder mit Geld aus seiner Kampagnenkasse. Du versprichst ihm ein Gesetz, das er will.' },
  { kind: 'ministry', label: 'Ressortarbeit', hint: 'Die Umsetzung beschlossener Regeln im eigenen Ministerium beschleunigen.' },
  { kind: 'group', label: 'Gespräch mit einer anderen Fraktion', hint: 'Gemeinsamkeiten mit dem kleineren Regierungspartner suchen oder mit der übrigen Opposition zusammenrücken.' },
  { kind: 'inquiry', label: 'Kleine Anfrage', hint: 'Die Fraktion fragt die Regierung zu einem Thema; ihre Antwort landet in der Presse. Stellt der Fraktionsvorsitz.' },
];

/** What a government's team does and what an opposition's does. */
const GOVERNMENT_ONLY = new Set<Kind>(['ministry']);
const OPPOSITION_ONLY = new Set<Kind>(['group', 'inquiry']);

/** Any rule stands in where a group would sign nothing: the answer is then about the party, not about the law. */
const FALLBACK_DEMAND = (world: World) => {
  const institution = Object.values(world.institutions).find(entry => entry.amendment && Object.keys(entry.parameters).length)!;
  const parameter = Object.keys(institution.parameters)[0];
  return { institution: institution.id, parameter, value: institution.parameters[parameter] };
};

const selectClass = 'w-full rounded-md border border-input bg-background px-2.5 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * Giving one of the team an assignment (data model 2.10): who, what, and –
 * before committing – what it is expected to do. A talk's answer comes at
 * once, with the decider's price; accepting it amends the bill.
 */
export function AssignmentDialog({ world, open, onOpenChange, initial, onAssign, onAmend, onInterview, blocked, decision, onGoToDecision }: {
  world: World;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initial?: { person?: string; task?: AssignmentTask };
  onAssign: (person: string, task: AssignmentTask) => void;
  onAmend: (proposal: string, actor: string, person: string, scale: number) => void;
  /** Television has one door: the person goes into the interview „Klartext um zehn“, where the player answers for them. */
  onInterview: (person: string) => void;
  /** Why the team cannot act at all now. */
  blocked?: string | null;
  /** The political decision that waits first (its title): the dialog points there instead of offering a form that cannot be sent. */
  decision?: string | null;
  onGoToDecision?: () => void;
}) {
  const simple = useDetailLevel() === 'simple';
  const holders = useMemo(() => teamOnDuty(world), [world]);
  const firstFree = holders.find(entry => entry.free > 0)?.person?.id ?? holders[0]?.person?.id ?? '';
  const talks = useMemo(() => talkOptions(world), [world]);
  const issues = useMemo(() => Object.values(world.issues)
    .map(issue => ({ id: issue.id, label: issue.label, salience: world.variables[`salience.${issue.id}`] ?? 0 }))
    .sort((a, b) => b.salience - a.salience), [world]);
  const wings = useMemo(() => wingsOf(world, world.meta.player), [world]);
  const opposition = !(world.meta.governingParties as string[]).includes(world.meta.player);
  // A group that would back a law the party lost comes first, then the closest one.
  const requested = initial?.task?.kind === 'alliance' ? initial.task : undefined;
  const partners = useMemo(() => {
    const tie = (group: string) => world.actors[group]?.affinity?.[world.meta.player] ?? 0;
    return alliablePartners(world).map(group => ({ id: group.id, label: group.displayName, wishes: allianceDemands(world, world.meta.player, group.id, 6, requested?.group === group.id ? requested.demand : undefined) }))
    .sort((a, b) => Number(b.wishes.some(wish => wish.retry)) - Number(a.wishes.some(wish => wish.retry)) || Number(b.wishes.length > 0) - Number(a.wishes.length > 0) || tie(b.id) - tie(a.id));
  }, [world, requested]);
  const kinds = KINDS.filter(entry => (entry.kind !== 'alliance' || partners.length > 0) && (opposition ? !GOVERNMENT_ONLY.has(entry.kind) : !OPPOSITION_ONLY.has(entry.kind)));
  // The groups worth talking to: the government's junior partner first, then the rest by seats.
  const groups = useMemo(() => {
    const junior = pressedCoalition(world)?.junior;
    return partyIds(world)
      .filter(party => party !== world.meta.player && (world.variables[`seats.${party}`] ?? 0) > 0)
      .sort((a, b) => Number(b === junior) - Number(a === junior) || (world.variables[`seats.${b}`] ?? 0) - (world.variables[`seats.${a}`] ?? 0))
      .map(party => ({ id: party, label: `${world.actors[party]?.displayName ?? party}${party === junior ? ' – Juniorpartner der Regierung' : (world.meta.governingParties as string[]).includes(party) ? ' – führt die Regierung' : ''}` }));
  }, [world]);

  const [personId, setPersonId] = useState(initial?.person ?? firstFree);
  const [kind, setKind] = useState<Kind>(() => initial?.task?.kind ?? (talks.length ? 'talk' : opposition ? 'group'
    : (world.people?.assignments ?? []).filter(done => done.round === world.meta.round && done.task.kind === 'appearance').length < model(world).people.appearancesPerMonth ? 'appearance' : 'base'));
  const [proposalId, setProposalId] = useState(initial?.task?.kind === 'talk' ? initial.task.proposal : talks[0]?.proposal.id ?? '');
  const option = talks.find(entry => entry.proposal.id === proposalId) ?? talks[0];
  const [actor, setActor] = useState(initial?.task?.kind === 'talk' ? initial.task.actor : option?.targets[0]?.actor ?? '');
  const [baseTarget, setBaseTarget] = useState(initial?.task?.kind === 'base' ? initial.task.target : 'members');
  const [groupParty, setGroupParty] = useState(initial?.task?.kind === 'group' ? initial.task.party : groups[0]?.id ?? '');
  const [inquiryIssue, setInquiryIssue] = useState(initial?.task?.kind === 'inquiry' ? initial.task.issue : sorestIssue(world) ?? issues[0]?.id ?? '');
  const [ally, setAlly] = useState(initial?.task?.kind === 'alliance' ? initial.task.group : partners[0]?.id ?? '');
  const [wishLabel, setWishLabel] = useState('');
  const partner = partners.find(entry => entry.id === ally) ?? partners[0];
  const wish = partner?.wishes.find(entry => entry.label === wishLabel) ?? partner?.wishes[0];
  const [submitted, setSubmitted] = useState<number | null>(null);

  const people = world.people!;
  const person = people.persons[personId];
  const entry = holders.find(candidate => candidate.person?.id === personId);
  const targetActor = option?.targets.some(target => target.actor === actor) ? actor : option?.targets[0]?.actor ?? '';
  const optionId = option?.proposal.id;
  const task = useMemo((): AssignmentTask | null => (kind === 'talk' ? (optionId && targetActor ? { kind: 'talk', proposal: optionId, actor: targetActor } : null)
    // Any issue stands in for the check: the interview's questions pick the issues.
    : kind === 'appearance' ? (issues[0] ? { kind: 'appearance', issue: issues[0].id } : null)
    : kind === 'base' ? { kind: 'base', target: baseTarget }
    : kind === 'group' ? (groupParty ? { kind: 'group', party: groupParty } : null)
    : kind === 'inquiry' ? (inquiryIssue ? { kind: 'inquiry', issue: inquiryIssue } : null)
    // A group that signs nothing now still answers why: asked about any rule, it refuses before it weighs the law.
    : kind === 'alliance' ? (partner ? { kind: 'alliance', group: partner.id, demand: wish?.demand ?? FALLBACK_DEMAND(world) } : null)
    : { kind: 'ministry' }), [kind, optionId, targetActor, issues, baseTarget, groupParty, inquiryIssue, partner, wish, world]);
  const reason = blocked ?? (task && person ? assignmentBlockReason(world, personId, task) : 'Kein Entwurf, über den sich jetzt sprechen ließe.');
  const result = submitted !== null && people.assignments.length > submitted ? people.assignments.at(-1)! : null;
  const p = model(world).people;
  const thisMonth = people.assignments.filter(done => done.round === world.meta.round);
  const slotsLeft = Math.max(0, p.appearancesPerMonth - thisMonth.filter(done => done.task.kind === 'appearance').length);
  const membersCalled = thisMonth.filter(done => done.task.kind === 'base' && done.task.target === 'members').length >= p.mobilisationsPerMonth;

  const preview = useMemo(() => {
    if (!person || !task || reason) return null;
    if (task.kind === 'talk') {
      const proposal = world.proposals!.find(entry => entry.id === task.proposal)!;
      const talk = talkPreview(world, proposal, task.actor, person);
      const name = world.actors[task.actor]?.displayName ?? task.actor;
      const lines: { tone: 'positive' | 'negative' | 'warning' | 'neutral'; text: string }[] = [
        // A governing group on an opposition motion votes with its coalition (December 23, 2026): said as such, not as its own wish.
        talk.bound && talk.before?.vote !== 'yes'
          ? { tone: 'negative', text: `Heute: ${name} stimmt mit der Koalition dagegen (Koalitionsdisziplin).` }
          : simple && talk.before && talk.before.vote !== 'yes' ? { tone: 'negative', text: blockSentence(name, talk.before.reason) }
          : { tone: talk.before?.vote === 'yes' ? 'positive' : 'negative', text: `Heute: ${name} ${talk.before?.vote === 'yes' ? 'stimmt zu' : 'lehnt ab'}${simple ? '' : ` (${talk.before?.reason ?? '–'})`}.` },
        { tone: 'neutral', text: simple ? `${person.name} verhandelt ${skillLevel(person.skills.negotiation)}.` : `${person.name} verhandelt ${skillLevel(person.skills.negotiation)}: Das Gespräch wiegt ${talk.value.toLocaleString('de-DE', { maximumFractionDigits: 2 })} in ihrer Abwägung.` },
      ];
      if (talk.after?.vote === 'yes' && talk.before?.vote !== 'yes') lines.push({ tone: 'positive', text: talk.bound ? 'Danach würde sie voraussichtlich mit dir stimmen, gegen die eigene Koalition.' : 'Danach würde sie voraussichtlich zustimmen.' });
      else if (talk.after?.vote !== 'yes' && talk.bound) lines.push({ tone: 'warning', text: 'Danach wohl weiter dagegen: Ein Gespräch allein wiegt die Koalitionsdisziplin nicht auf.' });
      else if (talk.after?.vote !== 'yes') lines.push(talk.price !== null
        ? simple ? { tone: 'warning', text: `Danach wohl weiter Nein, außer du kommst ihr entgegen: ${describeChanges(world, scaleChanges(world, proposal.changes, talk.price))}. Damit bekämst du ${partWords(talk.price)} deines Vorhabens.` }
        : { tone: 'warning', text: `Danach wohl weiter nein; ihr Preis: ${describeChanges(world, scaleChanges(world, proposal.changes, talk.price))} (${Math.round(talk.price * 100)} % des Vorhabens).` }
        : { tone: 'negative', text: 'Auch danach ist kein Kompromiss in Sicht.' });
      return lines;
    }
    if (task.kind === 'appearance') {
      const media = person.skills.media;
      const strength = media >= p.appearanceHigh ? 'starke' : media >= p.appearanceMedium ? 'solide' : 'schwache';
      return [{ tone: 'neutral' as const, text: `${person.name} tritt ${skillLevel(media)} auf: ${strength} Wirkung; die eigene Beliebtheit wächst mit. Die Fragen beantwortest du im Studio.` }];
    }
    if (task.kind === 'base') {
      const organisation = person.skills.organisation;
      if (task.target === 'members' && simple) return [{ tone: 'neutral' as const, text: `${person.name} organisiert ${skillLevel(organisation)}: ${organisation >= p.baseLarge ? 'Viele' : organisation >= p.baseMedium ? 'Spürbar mehr' : 'Nur wenige'} Mitglieder dürften mitziehen.` }];
      if (task.target === 'members') return [{ tone: 'neutral' as const, text: `Mobilisierung ${organisation >= p.baseLarge ? 'stark' : organisation >= p.baseMedium ? 'spürbar' : 'gering'} (Organisation ${skillLevel(organisation)}).` }];
      const close = person.wing === task.target;
      if (simple) return [{ tone: 'neutral' as const, text: close ? `${person.name} gehört selbst dazu: Der Flügel dürfte sich gut vertreten fühlen.` : 'Der Flügel dürfte merken, dass ihr ihn ernst nehmt.' }];
      return [{ tone: 'neutral' as const, text: `Ein Gespräch, das der Flügel ${close ? 'als Gespräch unter Vertrauten' : 'als Zeichen der Einbindung'} wahrnimmt (Organisation ${skillLevel(organisation)}).` }];
    }
    if (task.kind === 'group') {
      const size = person.skills.negotiation >= p.baseMedium ? 2 : 1;
      return [{ tone: 'neutral' as const, text: `${groupTalkOutcome(world, task.party, person.name, size)}${simple ? '' : ` (Verhandlung ${skillLevel(person.skills.negotiation)})`}` }];
    }
    if (task.kind === 'inquiry') {
      const expertise = person.skills.expertise;
      return [{ tone: 'neutral' as const, text: `${inquiryOutcome(world, task.issue, expertise >= p.appearanceHigh ? 'high' : expertise >= p.appearanceMedium ? 'medium' : 'low')}${simple ? '' : ` (Fachwissen ${skillLevel(expertise)})`}` }];
    }
    if (task.kind === 'alliance') {
      const { text, tone } = allianceOutcome(world, world.meta.player, task.group, task.demand);
      return [
        { tone, text },
        ...(tone === 'positive' ? [{ tone: 'warning' as const, text: 'Bringst du das Gesetz nicht ein, bricht das Bündnis, die Presse berichtet, und der Verband verweigert sich zwei Jahre lang.' }] : []),
        ...(tone === 'positive' && wish?.against ? [{ tone: 'warning' as const, text: 'Das läuft gegen euer eigenes Programm.' }] : []),
      ];
    }
    const office = entry?.offices.find(held => held.kind === 'minister');
    const running = office ? implementationsInProgress(world, office) : [];
    return [{ tone: 'neutral' as const, text: `Je ein Monat früher: ${running.map(item => item.label).join(', ')}.` }];
  }, [world, person, task, reason, entry, p, wish, simple]);

  const submit = () => {
    if (!task || reason) return;
    if (task.kind === 'appearance') { onInterview(personId); return; }
    setSubmitted(people.assignments.length);
    onAssign(personId, task);
  };
  const price = result?.task.kind === 'talk' && result.price !== undefined && result.price < 1 ? result.price : null;
  const amended = result?.task.kind === 'talk' && (world.proposals?.find(entry => entry.id === (result.task as { proposal: string }).proposal)?.amendments ?? []).some(amendment => amendment.round === world.meta.round && amendment.person === result.person);

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) setSubmitted(null); onOpenChange(next); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Auftrag an dein Team</DialogTitle>
          <DialogDescription>Jede Person in einem Amt hat einige Aufträge pro Monat. Wie gut einer gelingt, hängt von ihrem Profil ab.</DialogDescription>
        </DialogHeader>

        {blocked && !result ? (
          // Nothing can be sent now: no form with a dead button, but where to go instead (persona Selin tapped it fifteen times).
          <section aria-label="Team gerade nicht verfügbar" className="space-y-4" role="status">
            <div className="rounded-lg border border-warning/40 bg-warning/5 p-3 space-y-1">
              <p className="text-sm font-medium">{decision ? `Erst entscheidest du: „${decision}“` : blocked}</p>
              {decision && <p className="text-sm text-muted-foreground">Danach hat dein Team in diesem Monat wieder freie Hand – die Aufträge bleiben dir.</p>}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Schließen</Button>
              {decision && onGoToDecision && <Button onClick={onGoToDecision}>Zur Entscheidung</Button>}
            </div>
          </section>
        ) : result ? (
          <section aria-label="Ergebnis des Auftrags" className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-muted/30 p-3" role="status">
              <ToneIcon tone={result.tone} className="mt-0.5" />
              <div>
                <p className="text-sm font-medium">{assignmentTitle(world, result.person, result.task)}</p>
                <p className="text-sm text-muted-foreground mt-1"><GlossaryText text={result.outcome} /></p>
              </div>
            </div>
            {price !== null && !amended && result.task.kind === 'talk' && (
              <div className="rounded-lg border border-warning/40 bg-warning/5 p-3 space-y-2">
                <p className="text-sm">Den Entwurf auf {simple ? partWords(price) : `${Math.round(price * 100)} %`} abschwächen und so {simple ? 'die Zustimmung bekommen' : 'den Preis zahlen'}? Er bleibt in seinem Verfahren; die nächste Entscheidung fällt mit der geänderten Fassung.</p>
                <Button size="sm" onClick={() => onAmend((result.task as { proposal: string }).proposal, (result.task as { actor: string }).actor, result.person, price)}>Entwurf so ändern</Button>
              </div>
            )}
            {amended && <p className="text-sm text-success" role="status">Der Entwurf ist geändert.</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSubmitted(null)}>Weiteren Auftrag geben</Button>
              <Button onClick={() => { setSubmitted(null); onOpenChange(false); }}>Fertig</Button>
            </div>
          </section>
        ) : (
          <div className="space-y-5">
            <label className="block space-y-1.5">
              <span className="text-sm font-medium">Wer?</span>
              <select className={selectClass} value={personId} onChange={event => setPersonId(event.target.value)} aria-label="Person">
                {holders.map(candidate => (
                  <option key={candidate.person.id} value={candidate.person.id}>
                    {candidate.person.name} – {candidate.title} ({candidate.free} von {candidate.slots} frei)
                  </option>
                ))}
              </select>
            </label>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium mb-1.5">Was?</legend>
              {kinds.map(entry => {
                const disabled = entry.kind === 'talk' ? !talks.length
                  : entry.kind === 'ministry' ? !holders.find(candidate => candidate.person.id === personId)?.offices.some(office => office.kind === 'minister')
                  : entry.kind === 'appearance' ? slotsLeft === 0
                  : entry.kind === 'inquiry' ? !holders.find(candidate => candidate.person.id === personId)?.offices.some(office => office.kind === 'group_leader') : false;
                const hint = entry.kind === 'talk' && !talks.length ? 'Gerade liegt kein eigener Entwurf vor, über den jemand noch entscheidet.'
                  : entry.kind === 'appearance' ? (slotsLeft === 0 ? 'Die Sendeplätze dieses Monats sind vergeben.' : `${entry.hint} Noch ${slotsLeft} von ${p.appearancesPerMonth} Sendeplätzen frei.`)
                  : entry.kind === 'inquiry' && disabled ? 'Anfragen stellt der Fraktionsvorsitz: Wähle oben die Person im Fraktionsvorsitz.'
                  : entry.hint;
                return (
                  <div key={entry.kind} className={cn('flex gap-3 rounded-lg border p-3', kind === entry.kind ? 'border-foreground/60 bg-muted/40' : 'border-border', disabled && 'opacity-50')}>
                    <input id={`assignment-${entry.kind}`} type="radio" name="assignment-kind" className="mt-1" checked={kind === entry.kind} disabled={disabled}
                      onChange={() => setKind(entry.kind)} aria-describedby={`assignment-${entry.kind}-hint`} />
                    <div>
                      <label htmlFor={`assignment-${entry.kind}`} className={cn('block text-sm font-medium', disabled ? 'cursor-not-allowed' : 'cursor-pointer')}>{entry.label}</label>
                      <p id={`assignment-${entry.kind}-hint`} className="text-xs text-muted-foreground">{hint}</p>
                    </div>
                  </div>
                );
              })}
            </fieldset>

            {kind === 'talk' && option && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Entwurf</span>
                  <select className={selectClass} value={option.proposal.id} onChange={event => { setProposalId(event.target.value); setActor(''); }} aria-label="Entwurf">
                    {talks.map(entry => <option key={entry.proposal.id} value={entry.proposal.id}>{entry.proposal.title}</option>)}
                  </select>
                </label>
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Mit wem?</span>
                  <select className={selectClass} value={targetActor} onChange={event => setActor(event.target.value)} aria-label="Gesprächspartner">
                    {option.targets.map(target => <option key={target.actor} value={target.actor}>{target.label} – {target.why}</option>)}
                  </select>
                </label>
              </div>
            )}
            {kind === 'base' && (
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Mit wem?</span>
                <select className={selectClass} value={baseTarget} onChange={event => setBaseTarget(event.target.value)} aria-label="Basis">
                  <option value="members" disabled={membersCalled}>Mitglieder mobilisieren{membersCalled ? ' (diesen Monat schon geschehen)' : ''}</option>
                  {wings.map(wing => <option key={wing.id} value={wing.id}>{wing.displayName}</option>)}
                </select>
              </label>
            )}

            {kind === 'group' && (
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Mit welcher Fraktion?</span>
                <select className={selectClass} value={groupParty} onChange={event => setGroupParty(event.target.value)} aria-label="Fraktion">
                  {groups.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
              </label>
            )}
            {kind === 'alliance' && partner && (
              <div className="grid gap-3">
                <label className="block space-y-1.5">
                  <span className="text-sm font-medium">Mit welchem Verband?</span>
                  <select className={selectClass} value={partner.id} onChange={event => { setAlly(event.target.value); setWishLabel(''); }} aria-label="Verband">
                    {partners.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                  </select>
                </label>
                {wish && (
                  <label className="block space-y-1.5">
                    <span className="text-sm font-medium">Welches Gesetz versprichst du?</span>
                    <select className={selectClass} value={wish.label} onChange={event => setWishLabel(event.target.value)} aria-label="Versprochenes Gesetz">
                      {partner.wishes.map(entry => <option key={entry.label} value={entry.label}>{entry.label}{entry.retry ? ' – schon einmal gescheitert' : ''}</option>)}
                    </select>
                  </label>
                )}
              </div>
            )}
            {kind === 'inquiry' && (
              <label className="block space-y-1.5">
                <span className="text-sm font-medium">Thema (vorgeschlagen: wo die Regierung am weitesten von euch weg ist)</span>
                <select className={selectClass} value={inquiryIssue} onChange={event => setInquiryIssue(event.target.value)} aria-label="Thema der Anfrage">
                  {issues.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
                </select>
              </label>
            )}

            <section aria-label="Vorschau des Auftrags" className="rounded-lg border border-border bg-muted/20 p-3 space-y-1.5">
              {reason ? <p className="text-sm text-muted-foreground">{reason}</p> : preview?.map(line => (
                <p key={line.text} className="flex gap-2 text-sm"><ToneIcon tone={line.tone} className="mt-0.5" /><span><GlossaryText text={line.text} /></span></p>
              ))}
            </section>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Abbrechen</Button>
              <Button onClick={submit} disabled={!!reason}>{kind === 'appearance' ? 'Ins Studio' : 'Auftrag erteilen'}</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

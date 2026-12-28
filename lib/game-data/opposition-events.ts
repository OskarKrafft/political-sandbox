import type { CampaignDilemma, DilemmaChoice, PendingDilemma } from '../types/campaign';
import type { ActorAct, PartyLine, Proposal, World, WorldChange } from '../types/world';
import { subjectName, verbFor, withArticle } from '../game-engine/world/party-names';
import { describeBill } from '../game-engine/world/parties';
import { describeChanges } from '../game-engine/world/people';
import { changeImpact, courseMessage, policyGain, refusesCooperation } from '../game-engine/world/legislation';
import { model } from '../game-engine/world/settings';
import { wingsOf } from '../game-engine/world/model';
import { calendarYear } from '../game-engine/world/fiscal';
import { bundesratPrices, landsOf, ownIssues, pressedCoalition, sorestIssue } from '../game-engine/opposition';
import { numbers } from '../text/model-numbers';
import { exitLine } from '../game-engine/world/coalition-mood';
import type { Party } from '../types/enums';

/*
 * The opposition's situations (vision 4.2: opposition is a full role;
 * December 2026). Each is built from the world for whichever party the player
 * leads — the motion, the bill, the Länder, the issue come from the state of
 * the world, not from an authored list — and each choice is a set of acts
 * whose consequences the world computes: votes by the actors' motives and the
 * procedures, strain in the government by the coalition mechanic, public
 * effects through narratives. The texts explain the stakes; they never
 * promise an outcome.
 */

const name = (world: World, party: string) => world.actors[party]?.displayName ?? party;
/** "Der SPD", "Den Grünen": a party in the dative at the start of a title. */
const dativeTitle = (party: string) => { const text = withArticle(party, 'dative'); return text.charAt(0).toUpperCase() + text.slice(1); };
const issueOf = (world: World, changes: WorldChange[]): string | undefined => world.institutions[changes[0]?.institution ?? '']?.issue;
const line = (proposal: string, vote: PartyLine): ActorAct => ({ kind: 'line', proposal, vote });
const withIssue = (issue: string | undefined) => (issue ? { issue } : {});

/** "Dagegen in der eigenen Partei: Jusos und Parlamentarische Linke." — the player's wings that lose by a change. */
function wingsAgainst(world: World, changes: WorldChange[]): string {
  const impact = changeImpact(world, changes);
  const weight = model(world).legislation.policyWeight;
  const against = wingsOf(world, world.meta.player as Party).filter(wing => weight * policyGain(world, wing, impact) < -model(world).parties.wingStake).map(wing => wing.displayName);
  if (!against.length) return '';
  // Wing names take different articles ("die Jusos", "das Lager um …"): named after a colon instead.
  return ` Dagegen in der eigenen Partei: ${against.join(' und ')}.`;
}

/**
 * The message that goes with a motion. Its story is the change the motion asks
 * for, where it would end and where it starts, as a bill's announcement
 * (`billActs`): the papers read its direction as well as its end point (G55),
 * so a Greens' minimum wage of 15.80 € is a step to the left that the FAZ
 * criticises and the taz welcomes (persona quick check, December 23, 2026:
 * with the Greens' programme as the story's stance, the FAZ called it
 * „Solide“). The party's image stays its programme (`profileStance`): a motion
 * is one demand, and the wedges a junior partner's wishes suggest often lie
 * beyond the player's programme (self-play, December 23: with the motion as
 * their image the Greens ended up to two points lower in varied play). A
 * motion that moves no course speaks for the programme, as before.
 */
function motionMessage(world: World, changes: WorldChange[], issue: string | undefined): ActorAct {
  const told = courseMessage(world, changes);
  if (told) return { kind: 'communicate', issues: [told.issue], stance: told.stance, from: told.from, profileStance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' };
  return { kind: 'communicate', issues: issue ? [issue] : [], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' };
}

/**
 * A wedge (Spaltantrag): the rule is one the government's junior partner
 * wants and the chancellor's party rejects. Tabled, the partner must vote
 * against its own wish — and resent the coalition that binds it — or vote
 * with the opposition and strain the coalition the other way.
 */
export function wedgeDilemma(world: World, pending: PendingDilemma): CampaignDilemma | null {
  const [, institutionId, parameter] = pending.dilemmaId.split(':');
  const value = pending.params?.value;
  const institution = world.institutions[institutionId];
  const pressed = pressedCoalition(world);
  if (!institution || value === undefined || !pressed || !institution.parameterDefinitions[parameter]) return null;
  const player = world.meta.player;
  const own = name(world, player);
  const junior = name(world, pressed.junior);
  const chancellor = name(world, pressed.chancellor);
  const changes: WorldChange[] = [{ kind: 'set_parameter', institution: institutionId, parameter, value }];
  const issue = institution.issue;
  const what = describeBill(world, { kind: 'bill', institution: institutionId, parameter, value });
  const title = `Antrag ${withArticle(own, 'genitive')}: ${institution.label}`;
  const propose: ActorAct = { kind: 'propose', changes, title };
  const choices: DilemmaChoice[] = [
    { id: 'motion', title: 'Den Antrag stellen', description: `Der Bundestag stimmt ab. ${subjectName(junior)} ${verbFor(junior, 'muss', 'müssen')} Farbe bekennen: gegen den eigenen Wunsch – oder mit dir gegen ${withArticle(chancellor, 'accusative')}.`, acts: [
      propose,
      motionMessage(world, changes, issue),
    ] },
    { id: 'bridge', title: `Den Antrag stellen und ${withArticle(junior, 'dative')} die Hand reichen`, description: `Dazu ein Gesprächsangebot: Wer draußen Partner findet, hängt weniger an seiner Koalition – ${withArticle(chancellor, 'nominative')} ${verbFor(chancellor, 'wird', 'werden')} das bemerken.`, acts: [
      propose,
      { kind: 'interact', target: pressed.junior, interaction: 'cooperation', size: 1, ...withIssue(issue) },
    ] },
    { id: 'campaign', title: 'Nur öffentlich Druck machen', description: 'Kein Antrag, keine Abstimmung: Du stellst die Regierung im Fernsehen zur Rede. Das schont die Koalition – und deine Flügel.', acts: [
      { kind: 'communicate', issues: issue ? [issue] : [], stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' },
    ] },
  ];
  return {
    id: pending.dilemmaId, title: `Uneinig in der Regierung: ${institution.label}`,
    description: `${what}. ${subjectName(junior)} ${verbFor(junior, 'will', 'wollen')} das auch, ${withArticle(chancellor, 'nominative')} nicht. Ein Antrag zwingt die Koalition zur Abstimmung.${wingsAgainst(world, changes)}`,
    trigger: issue ? { kind: 'issue', issue } : { kind: 'initiative', actor: pressed.junior as 'CDU', item: `${institutionId}.${parameter}` }, choices,
  };
}

/**
 * The firewall motion (Brandmauer-Antrag): for a party every government party
 * refuses. The rule is one the chancellor's party demands itself and its
 * junior partner rejects; tabled, the chancellor's party votes against its own
 * demand rather than pass it with the player's votes (the firewall, a model
 * value) — and the dispute puts the issue on the agenda.
 */
export function firewallDilemma(world: World, pending: PendingDilemma): CampaignDilemma | null {
  const [, institutionId, parameter] = pending.dilemmaId.split(':');
  const value = pending.params?.value;
  const institution = world.institutions[institutionId];
  const pressed = pressedCoalition(world);
  if (!institution || value === undefined || !pressed || !institution.parameterDefinitions[parameter]) return null;
  const own = name(world, world.meta.player);
  const junior = name(world, pressed.junior);
  const chancellor = name(world, pressed.chancellor);
  const changes: WorldChange[] = [{ kind: 'set_parameter', institution: institutionId, parameter, value }];
  const issue = institution.issue;
  const what = describeBill(world, { kind: 'bill', institution: institutionId, parameter, value });
  const title = `Antrag ${withArticle(own, 'genitive')}: ${institution.label}`;
  const issues = issue ? [issue] : [];
  const choices: DilemmaChoice[] = [
    { id: 'motion', title: 'Den Antrag stellen', description: `Der Bundestag stimmt ab. ${subjectName(chancellor)} ${verbFor(chancellor, 'muss', 'müssen')} gegen die eigene Forderung stimmen – oder mit deinen Stimmen ${withArticle(junior, 'accusative')} brüskieren. Über die Brandmauer wird gestritten, über das Thema auch.`, acts: [
      { kind: 'propose', changes, title },
      motionMessage(world, changes, issue),
    ] },
    { id: 'social', title: 'Kein Antrag: in den sozialen Medien vorführen', description: `Du zeigst, dass ${withArticle(chancellor, 'nominative')} ${verbFor(chancellor, 'fordert', 'fordern')}, was sie nicht ${verbFor(chancellor, 'beschließt', 'beschließen')}, und rufst deine Leute auf. Keine Abstimmung, dafür Reichweite.`, acts: [
      { kind: 'communicate', issues, stance: 'platform', frame: 'mobilisation', intensity: 'high', channel: 'social' },
      { kind: 'mobilise', intensity: 'medium' },
    ] },
    { id: 'campaign', title: 'Die Regierung im Fernsehen zur Rede stellen', description: 'Kein Antrag: Du stellst den Kurs der Regierung zu diesem Thema öffentlich in Frage.', acts: [
      { kind: 'communicate', issues, stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' },
    ] },
  ];
  return {
    id: pending.dilemmaId, title: `${subjectName(chancellor)} beim Wort nehmen: ${institution.label}`,
    description: `${what}. ${subjectName(chancellor)} ${verbFor(chancellor, 'fordert', 'fordern')} das selbst, ${withArticle(junior, 'nominative')} nicht. Mit dir stimmt niemand – aber ein Antrag zwingt ${withArticle(chancellor, 'accusative')}, Farbe zu bekennen.${wingsAgainst(world, changes)} Ob die Brandmauer hält, ist eine Annahme des Weltmodells, die du unter Einstellungen › Annahmen einstellst.`,
    trigger: issue ? { kind: 'issue', issue } : { kind: 'initiative', actor: pressed.chancellor as 'CDU', item: `${institutionId}.${parameter}` }, choices,
  };
}

/** A government bill the Länder the player's party co-governs decide in the Bundesrat. */
export function bundesratDilemma(world: World, proposal: Proposal): CampaignDilemma {
  const player = world.meta.player;
  const own = name(world, player);
  const author = name(world, proposal.author);
  const chancellor = world.meta.chancellorParty ?? proposal.author;
  const issue = issueOf(world, proposal.changes);
  const stage = world.procedures?.[proposal.procedure]?.stages[proposal.stage];
  const objection = stage?.rule === 'objection';
  const lands = landsOf(world, player).map(land => land.name);
  const earlier = proposal.lines?.[player];
  const said = earlier === 'no' ? ' Im Bundestag hast du dagegen gestimmt.' : earlier === 'yes' ? ' Im Bundestag hast du zugestimmt.' : '';
  const choices: DilemmaChoice[] = [
    { id: 'block', title: objection ? 'Einspruch einlegen' : 'Im Bundesrat blockieren', description: `Deine Landesregierungen stimmen dagegen. ${subjectName(author)} ${verbFor(author, 'wird', 'werden')} sich das merken; wer den Entwurf will, nennt es Blockade.${objection ? ' Einen Einspruch kann der Bundestag mit absoluter Mehrheit zurückweisen.' : ''}`, acts: [
      line(proposal.id, 'no'),
      { kind: 'communicate', issues: issue ? [issue] : [], stance: 'platform', frame: 'accountability', intensity: 'medium', channel: 'press', subject: 'government' },
    ] },
    { id: 'pass', title: 'Zustimmen lassen', description: 'Deine Länder tragen den Entwurf mit: verlässlich und staatstragend – die Regierung bekommt ihren Erfolg.', acts: [
      line(proposal.id, 'yes'),
      { kind: 'interact', target: chancellor, interaction: 'cooperation', size: 1, ...withIssue(issue) },
    ] },
    { id: 'free', title: 'Den Ländern überlassen', description: 'Jede Landesregierung entscheidet nach ihrem eigenen Interesse – auch deine Koalitionspartner in den Ländern.', acts: [line(proposal.id, 'free')] },
  ];
  // A price for consent (December 14, 2026): the Länder block, and the mediation committee can buy them with a package.
  const price = bundesratPrices(world, proposal, 1)[0];
  if (price) {
    const priceIssue = world.institutions[price.change.institution]?.issue;
    choices.splice(1, 0, { id: 'price', title: `Einen Preis verlangen: ${world.institutions[price.change.institution]?.label ?? price.change.institution}`, description: `Deine Länder stimmen erst zu, wenn ${price.label} dazukommt. Nach dem Nein schnürt der Vermittlungsausschuss ein Paket${price.scale < 1 ? ` (der Entwurf auf ${Math.round(price.scale * 100)} % abgeschwächt)` : ''}: ${withArticle(author, 'nominative')} ${verbFor(author, 'will', 'wollen')} den Entwurf auch mit diesem Preis. Wer den Entwurf will, nennt es Erpressung – deine Basis nennt es Verhandeln.`, acts: [
      { kind: 'line', proposal: proposal.id, vote: 'no', price: [price.change] },
      { kind: 'communicate', issues: priceIssue ? [priceIssue] : issue ? [issue] : [], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' },
    ] });
  }
  return {
    id: `bundesrat:${proposal.id}`, title: `Deine Länder entscheiden: ${proposal.title}`,
    description: `${describeChanges(world, proposal.changes)}. Im Bundesrat kommt es auf die Länder an, in denen ${withArticle(own, 'nominative')} ${verbFor(own, 'mitregiert', 'mitregieren')} (${lands.join(', ')}): Mit ihnen kommt der Entwurf durch, ohne sie scheitert er.${said}${wingsAgainst(world, proposal.changes)}`,
    trigger: { kind: 'initiative', actor: proposal.author as 'CDU', item: proposal.id }, choices,
  };
}

/** Another opposition party's motion on which the player's votes or wings matter. */
export function allianceDilemma(world: World, proposal: Proposal, decides: boolean): CampaignDilemma {
  const author = name(world, proposal.author);
  const issue = issueOf(world, proposal.changes);
  // A party that refuses the player's (its firewall) appears with nobody from it: the player can still vote yes.
  const shunned = refusesCooperation(world, proposal.author, world.meta.player);
  const choices: DilemmaChoice[] = [
    shunned
      ? { id: 'join', title: 'Zustimmen', description: `Ein Ja ohne gemeinsamen Auftritt: ${subjectName(author)} ${verbFor(author, 'schließt', 'schließen')} jede Zusammenarbeit mit dir aus und ${verbFor(author, 'wird', 'werden')} von deinen Stimmen abrücken.`, acts: [line(proposal.id, 'yes')] }
      : { id: 'join', title: `Gemeinsam mit ${withArticle(author, 'dative')} zustimmen`, description: `Ein Ja und ein gemeinsamer Auftritt: Du suchst Verbündete in der Opposition – ${withArticle(author, 'nominative')} ${verbFor(author, 'merkt', 'merken')} sich das.`, acts: [
        line(proposal.id, 'yes'),
        { kind: 'interact', target: proposal.author, interaction: 'cooperation', size: 1, ...withIssue(issue) },
      ] },
    { id: 'reject', title: 'Ablehnen', description: 'Ein Nein: Du hältst Abstand – wer in deiner Partei den Antrag wollte, merkt es sich.', acts: [line(proposal.id, 'no')] },
    { id: 'free', title: 'Abstimmung freigeben', description: 'Jede Abgeordnete entscheidet selbst. Das schont die Flügel, wirkt aber unentschlossen.', acts: [line(proposal.id, 'free')] },
  ];
  return {
    id: `alliance:${proposal.id}`, title: `${subjectName(author)} ${verbFor(author, 'beantragt', 'beantragen')}: ${world.institutions[proposal.changes[0]?.institution ?? '']?.label ?? proposal.title}`,
    description: `${describeChanges(world, proposal.changes)}. ${decides ? 'Deine Stimmen entscheiden, ob der Antrag durchkommt.' : 'Die Regierung hat ohne dich die Mehrheit; es geht um Haltung und Verbündete.'}${wingsAgainst(world, proposal.changes)}`,
    trigger: { kind: 'initiative', actor: proposal.author as 'CDU', item: proposal.id }, choices,
  };
}

/** The general debate in the budget week: the opposition answers the government. */
export function generalDebateDilemma(world: World, pending: PendingDilemma): CampaignDilemma {
  const player = world.meta.player;
  const chancellor = world.meta.chancellorParty ?? (world.meta.governingParties[0] as Party);
  const chancellorName = name(world, chancellor);
  const sore = sorestIssue(world);
  const soreLabel = sore ? world.issues[sore]?.label ?? sore : null;
  const own = ownIssues(world, player);
  const ownLabels = own.map(issue => world.issues[issue]?.label ?? issue);
  const choices: DilemmaChoice[] = [
    { id: 'attack', title: 'Abrechnung mit der Regierung', description: `Eine scharfe Rede${soreLabel ? ` über ${soreLabel}` : ''}: Du hältst der Regierung ihre Bilanz vor. Das bringt Schlagzeilen und Streit mit ${withArticle(chancellorName, 'dative')}.`, acts: [
      { kind: 'communicate', issues: sore ? [sore] : [], stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' },
      { kind: 'interact', target: chancellor, interaction: 'public_conflict', size: 1, ...withIssue(sore ?? undefined) },
    ] },
    { id: 'vision', title: 'Ein Gegenentwurf', description: `Du sprichst über dein eigenes Programm${ownLabels.length ? `: ${ownLabels.join(' und ')}` : ''}. Weniger Angriff, mehr Profil – wer dich wählen soll, will wissen, wofür.`, acts: [
      { kind: 'communicate', issues: own, stance: 'platform', frame: 'profile', intensity: 'high', channel: 'tv' },
    ] },
    { id: 'offer', title: 'Ein Angebot zur Zusammenarbeit', description: `Du bietest ${withArticle(chancellorName, 'dative')} Gespräche an${soreLabel ? ` über ${soreLabel}` : ''}: staatstragend, aber leise – die eigene Basis will Opposition sehen.`, acts: [
      { kind: 'interact', target: chancellor, interaction: 'cooperation', size: 1, ...withIssue(sore ?? undefined) },
      { kind: 'communicate', issues: sore ? [sore] : [], stance: 'policy', frame: 'unity', intensity: 'medium', channel: 'tv' },
    ] },
  ];
  const year = pending.params?.year ?? calendarYear(world);
  return {
    id: pending.dilemmaId, title: `Generaldebatte ${year}: deine Antwort auf die Regierung`,
    description: `Haushaltswoche im Bundestag. Traditionell spricht die Opposition zuerst nach der Regierung.${soreLabel ? ` Am weitesten liegt der Regierungskurs bei ${soreLabel} von deinem entfernt.` : ''}`,
    trigger: { kind: 'calendar', round: pending.round }, choices,
  };
}

/** The government's coalition near breaking: how the opposition uses the moment. */
export function governmentCrisisDilemma(world: World, pending: PendingDilemma): CampaignDilemma | null {
  const pressed = pressedCoalition(world);
  if (!pressed) return null;
  const junior = name(world, pressed.junior);
  const chancellor = name(world, pressed.chancellor);
  const stability = Math.round(pending.params?.stability ?? world.variables['coalition.stability'] ?? 0);
  const exit = Math.round(pending.params?.exit ?? exitLine(world, pressed.junior).value);
  const juniorIssue = ownIssues(world, pressed.junior, 1)[0];
  const choices: DilemmaChoice[] = [
    { id: 'elections', title: 'Neuwahlen fordern', description: 'Du erklärst die Regierung für gescheitert – laut, im Fernsehen. Das treibt den Streit, kann aber auch die Reihen der Koalition schließen.', acts: [
      { kind: 'communicate', issues: [], frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' },
      { kind: 'interact', target: pressed.chancellor, interaction: 'public_conflict', size: 1 },
    ] },
    // Only to a partner that talks to the player at all: behind its firewall an offer opens no way out.
    ...(refusesCooperation(world, pressed.junior, world.meta.player) ? [] : [{ id: 'bridge', title: `${dativeTitle(junior)} eine Brücke bauen`, description: `Vertrauliche Gespräche mit ${withArticle(junior, 'dative')}${juniorIssue ? ` über ${world.issues[juniorIssue]?.label ?? juniorIssue}` : ''}: Wer einen Ausweg sieht, verlässt eine Koalition leichter.`, acts: [
      { kind: 'interact' as const, target: pressed.junior, interaction: 'cooperation' as const, size: 2 as const, ...withIssue(juniorIssue) },
    ] }]),
    { id: 'calm', title: 'Staatstragend bleiben', description: 'Keine Häme, ein Angebot zur Sacharbeit: Das wirkt verantwortungsvoll – und stützt die Regierung.', acts: [
      { kind: 'communicate', issues: [], frame: 'unity', intensity: 'medium', channel: 'press' },
      { kind: 'interact', target: pressed.chancellor, interaction: 'cooperation', size: 1 },
    ] },
  ];
  return {
    id: pending.dilemmaId, title: `Die Regierung wackelt: ${subjectName(junior)} ${verbFor(junior, 'hadert', 'hadern')} mit ${withArticle(chancellor, 'dative')}`,
    description: `Die Koalition hält kaum noch zusammen ${numbers(`Zusammenhalt ${stability} von 100, Bruch unter ${exit}`)}. ${verbFor(junior, 'Verlässt', 'Verlassen')} ${withArticle(junior, 'nominative')} die Regierung, wird neu gewählt. Wie nutzt du den Moment?`,
    trigger: { kind: 'initiative', actor: pressed.junior as 'CDU', item: pending.instanceId }, choices,
  };
}

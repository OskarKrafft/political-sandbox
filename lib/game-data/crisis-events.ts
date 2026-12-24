import type { CampaignDecision, CampaignDilemma, DilemmaChoice, PendingDilemma } from '../types/campaign';
import type { ActorAct, AttackCourse, LogEntry, PeaceTerms, World, WorldChange } from '../types/world';
import { answerSentence, talksOutlook } from '../game-engine/world/abroad';
import { ATTACK_CRISIS, attackAnswerSentence, attackOutlook, COURSE_LABELS, outlookText, underAttack } from '../game-engine/world/attack';
import { calendarMonth } from '../game-engine/world/fiscal';
import { model } from '../game-engine/world/settings';

/*
 * Situations from the world outside (December 14, 2026; vision pillar 6, L6).
 *
 * A foreign crisis — an offensive, sabotage, new US tariffs, an aid stop,
 * export controls, talks about a ceasefire — is the act of a foreign power
 * the `geopolitics` mechanic drew from the state of the world. The month
 * after, it asks the player what Germany does. Each choice is a set of acts
 * whose consequences the world computes: a rule through its procedure (aid
 * and Taurus through the federal government, defence spending through the
 * Bundestag, counter-tariffs through the EU), a gesture a foreign government
 * remembers, a message. The texts name the trade-offs; they never promise an
 * outcome. In opposition the crisis asks how the party positions itself.
 *
 * And once a year, in June, the NATO summit asks how much Germany commits
 * to defence while its spending lies below what the alliance asks.
 */

export const CRISIS_PREFIX = 'crisis:';
export const NATO_SUMMIT = 'nato-summit:';
/** Berlin's course asked again while the fighting in the Baltic goes on (T5.3). */
export const ATTACK_COURSE = 'attack:';

type Shock = Extract<LogEntry, { kind: 'shock' }>;

const de = (value: number, digits = 1) => value.toLocaleString('de-DE', { maximumFractionDigits: digits });
const value = (world: World, institution: string, parameter: string, fallback = 0): number => world.institutions[institution]?.parameters[parameter] ?? fallback;
const bounded = (world: World, institution: string, parameter: string, next: number): number => {
  const definition = world.institutions[institution]?.parameterDefinitions[parameter];
  return definition ? Math.min(definition.max, Math.max(definition.min, Math.round(next * 100) / 100)) : next;
};
const setTo = (world: World, institution: string, parameter: string, next: number): WorldChange =>
  ({ kind: 'set_parameter', institution, parameter, value: bounded(world, institution, parameter, next) });
const propose = (title: string, changes: WorldChange[]): ActorAct => ({ kind: 'propose', changes, title });
const gesture = (target: string, interaction: 'concession' | 'cooperation' | 'consultation' | 'public_conflict', size: 1 | 2 | 3, issue: string): ActorAct =>
  ({ kind: 'interact', target, interaction, size, issue });
const has = (world: World, institution: string) => !!world.institutions[institution];

/** The foreign crisis of the last month that waits for the player's answer, oldest first. */
export function crisisDue(world: World, decisions: CampaignDecision[], round: number): PendingDilemma | null {
  const answered = new Set(decisions.map(decision => decision.dilemmaId));
  const entry = world.log.find((candidate): candidate is Shock => candidate.kind === 'shock' && !!candidate.crisis
    && candidate.round >= round - 1 && candidate.round <= round && !answered.has(`${CRISIS_PREFIX}${candidate.crisis}:${candidate.round}`));
  if (!entry) return null;
  const dilemmaId = `${CRISIS_PREFIX}${entry.crisis}:${entry.round}`;
  return { instanceId: `${dilemmaId}:${round}`, dilemmaId, round };
}

/** While Russia's attack goes on, a governing player sets Berlin's course: at once, and again every few months. */
export function attackCourseDue(world: World, decisions: CampaignDecision[], round: number): PendingDilemma | null {
  if (!underAttack(world) || !world.meta.governingParties.includes(world.meta.player)) return null;
  const { since } = world.attack!;
  const first = `${CRISIS_PREFIX}${ATTACK_CRISIS}:${since}`;
  const last = Math.max(-1, ...decisions.filter(decision => decision.dilemmaId === first || (decision.dilemmaId.startsWith(ATTACK_COURSE) && decision.round >= since)).map(decision => decision.round));
  if (last >= 0 && round - last < model(world).attack.askAgain) return null;
  const dilemmaId = last < 0 ? first : `${ATTACK_COURSE}${round}`;
  return { instanceId: `${dilemmaId}:${round}`, dilemmaId, round };
}

/** June (or July, if the budget took June), a governing player, defence spending below what the alliance asks, and no summit answered this year. */
export function natoSummitDue(world: World, decisions: CampaignDecision[], round: number): PendingDilemma | null {
  const month = calendarMonth(round);
  if ((month !== 6 && month !== 7) || !has(world, 'defence_budget') || world.variables['geo.usPressure'] === undefined) return null;
  if (!world.meta.governingParties.includes(world.meta.player)) return null;
  const demand = model(world).geo.natoDemandPct;
  if (value(world, 'defence_budget', 'pctGdp') >= demand - 0.05) return null;
  if (decisions.some(decision => decision.dilemmaId.startsWith(NATO_SUMMIT) && round - decision.round < 11)) return null;
  const dilemmaId = `${NATO_SUMMIT}${round}`;
  return { instanceId: dilemmaId, dilemmaId, round };
}

function shockOf(world: World, pending: PendingDilemma): Shock | null {
  const [, crisis, round] = pending.dilemmaId.split(':');
  return world.log.find((entry): entry is Shock => entry.kind === 'shock' && entry.crisis === crisis && entry.round === Number(round)) ?? null;
}

/** How Kyiv and Moscow would answer these terms today, by the weighing that decides the talks (T5.3). */
const outlook = (world: World, terms: PeaceTerms): string => `Stand heute: ${talksOutlook(world, terms).map(answerSentence).join(' ')}`;

/** Talks between Kyiv and Moscow: Berlin decides what it puts on the table, not whether they sign (T5.3). */
function talksChoices(world: World): DilemmaChoice[] {
  const guarantee: PeaceTerms = { line: 'front', guarantee: true, relief: false };
  const withdrawal: PeaceTerms = { line: 'withdrawal', guarantee: true, relief: false };
  const quick: PeaceTerms = { line: 'front', guarantee: false, relief: true };
  return [
    {
      id: 'guarantee', title: 'Waffenruhe nur mit europäischer Garantie',
      description: `Die Front wird zur Linie, und Europa sichert sie. Wie viel die Garantie wert ist, hängt an der Bundeswehr und den Waffen für Kyjiw. Die besetzten Gebiete blieben besetzt. ${outlook(world, guarantee)}`,
      acts: [{ kind: 'terms', terms: guarantee }, gesture('ukraine', 'cooperation', 2, 'ukraine_russia')],
    },
    {
      id: 'withdrawal', title: 'Kein Frieden ohne russischen Abzug',
      description: `Berlin verlangt, dass Russland räumt, was es seit 2022 besetzt hat. Bis dahin geht der Krieg weiter, mit allem, was er die Menschen kostet. ${outlook(world, withdrawal)}`,
      acts: [{ kind: 'terms', terms: withdrawal }, gesture('ukraine', 'cooperation', 1, 'ukraine_russia'), { kind: 'communicate', issues: ['ukraine_russia'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' }],
    },
    {
      id: 'quick', title: 'Waffenruhe sofort, auch ohne Garantie',
      description: `Du stützt Washingtons Vorschlag: Die Waffen schweigen an der heutigen Front, die Sanktionen fallen. Ob das hält, sichert niemand ab. ${outlook(world, quick)}`,
      acts: [{ kind: 'terms', terms: quick }, gesture('russia', 'consultation', 1, 'ukraine_russia'), gesture('usa', 'cooperation', 1, 'ukraine_russia')],
    },
  ];
}

/** A Russian attack in Europe: what Berlin backs in the alliance. Each answer says whom it costs what (T5.3). */
function attackChoices(world: World): DilemmaChoice[] {
  const course = (id: AttackCourse, title: string, description: string, ...acts: ActorAct[]): DilemmaChoice =>
    ({ id, title, description: `${description} ${outlookText(world, id)}`, acts: [{ kind: 'response', course: id }, ...acts] });
  return [
    course('defend', 'Sofort zurückschlagen', 'Die Bundeswehr kämpft mit den Verbündeten um jeden Ort. Je schneller die Gebiete frei sind, desto kürzer die Besatzung. Gekämpft wird, wo noch Menschen leben.',
      { kind: 'communicate', issues: ['security_defence'], stance: 0.85, frame: 'crisis', intensity: 'high', channel: 'tv' }),
    course('evacuate', 'Erst die Menschen herausholen', 'Truppen sichern Straßen und Züge nach Westen, die Rückeroberung wartet. Weniger Menschen geraten ins Feuer, mehr verlieren ihr Zuhause, und die Besatzung dauert länger.',
      { kind: 'communicate', issues: ['security_defence'], stance: 'policy', frame: 'unity', intensity: 'high', channel: 'tv' }),
    course('negotiate', 'Ein Ende der Kämpfe verhandeln', `Du drängst auf ein Ende der Kämpfe an der heutigen Linie. Beide Seiten müssen zustimmen, und wer dahinter wohnt, bleibt unter Besatzung. Stand heute: ${attackOutlook(world, 'negotiate').answers.map(attackAnswerSentence).join(' ')}`,
      gesture('russia', 'consultation', 1, 'security_defence'), { kind: 'communicate', issues: ['security_defence'], stance: 0.4, frame: 'listening', intensity: 'high', channel: 'tv' }),
  ];
}

/** Berlin's course asked again: how the fight stands, and the same three answers from here. */
export function attackDilemma(world: World, pending: PendingDilemma): CampaignDilemma | null {
  if (!underAttack(world)) return null;
  const v = world.variables;
  const { course } = world.attack!;
  return {
    id: pending.dilemmaId, title: 'Der Krieg im Baltikum: Wie geht es weiter?',
    description: `${de(v['attack.occupied'], 0)} % des Grenzgebiets sind besetzt, seit dem Angriff wurden rund ${de(Math.round(v['attack.toll'] / 100) * 100, 0)} Zivilisten getötet oder verletzt. Berlins Kurs bisher: ${COURSE_LABELS[course]}.${course === 'negotiate' ? ` ${attackOutlook(world, 'negotiate').answers.map(attackAnswerSentence).join(' ')}` : ''}`,
    trigger: { kind: 'issue', issue: 'security_defence' }, choices: attackChoices(world),
  };
}

/** What the government can do about each crisis. */
function governmentChoices(world: World, crisis: string): DilemmaChoice[] {
  const aid = value(world, 'ukraine_aid', 'bnPerYear');
  const defence = value(world, 'defence_budget', 'pctGdp');
  switch (crisis) {
    case 'russia-attack': return underAttack(world) ? attackChoices(world) : [];
    case 'russia-offensive': return [
      {
        id: 'taurus', title: 'Taurus liefern und die Hilfe aufstocken',
        description: `Kyjiw bekommt, worum es bittet: Marschflugkörper und ${de(Math.min(30, aid + 4), 0)} statt ${de(aid, 0)} Mrd. € im Jahr. Moskau wird antworten – mit Drohungen und im Verborgenen. Der Koalitionspartner muss mitgehen, in der eigenen Partei gibt es Widerstand.`,
        acts: [propose('Taurus und mehr Militärhilfe für die Ukraine', [setTo(world, 'ukraine_aid', 'longRange', 1), setTo(world, 'ukraine_aid', 'bnPerYear', aid + 4)]), gesture('ukraine', 'cooperation', 2, 'ukraine_russia')],
      },
      {
        id: 'money', title: 'Mehr Geld, aber keine Taurus',
        description: `Munition und Luftabwehr für ${de(Math.min(30, aid + 4), 0)} statt ${de(aid, 0)} Mrd. € im Jahr, ohne die Waffe, die Moskau zur roten Linie erklärt hat. Kyjiw ist enttäuscht, aber nicht allein gelassen.`,
        acts: [propose('Mehr Militärhilfe für die Ukraine', [setTo(world, 'ukraine_aid', 'bnPerYear', aid + 4)]), gesture('ukraine', 'cooperation', 1, 'ukraine_russia')],
      },
      {
        id: 'talks', title: 'Auf Diplomatie setzen',
        description: 'Kein neues Geld. Du suchst das Gespräch, auch mit Moskau. Das kann die Lage im Inneren entspannen – und lässt die Ukraine mit weniger, als sie braucht.',
        acts: [gesture('russia', 'consultation', 1, 'ukraine_russia'), { kind: 'communicate', issues: ['ukraine_russia'], stance: 0.4, frame: 'listening', intensity: 'medium', channel: 'tv' }],
      },
    ];
    case 'sabotage': return [
      {
        id: 'deter', title: 'Abschrecken: mehr für Verteidigung',
        description: `Ein Gesetz hebt die Verteidigungsausgaben von ${de(defence)} auf ${de(Math.min(5, defence + 0.3))} % des BIP: mehr Schutz für Netze und Kasernen, ein Signal an Moskau. Es kostet jedes Jahr Milliarden und braucht den Bundestag.`,
        acts: [propose('Mehr für Verteidigung und den Schutz kritischer Infrastruktur', [setTo(world, 'defence_budget', 'pctGdp', defence + 0.3)]), { kind: 'communicate', issues: ['security_defence'], stance: 0.8, frame: 'crisis', intensity: 'high', channel: 'tv' }],
      },
      {
        id: 'expel', title: 'Russische Diplomaten ausweisen',
        description: 'Du benennst Moskau öffentlich und weist Agenten mit Diplomatenpass aus. Das zeigt Härte; Moskau antwortet auf so etwas meist mit Gegenmaßnahmen.',
        acts: [gesture('russia', 'public_conflict', 2, 'security_defence'), { kind: 'communicate', issues: ['security_defence'], stance: 0.75, frame: 'accountability', intensity: 'medium', channel: 'press' }],
      },
      {
        id: 'calm', title: 'Besonnen bleiben',
        description: 'Ermitteln, schützen, keine Eskalation. Wer Ruhe vermittelt, nimmt der Angst die Spitze – oder wirkt, als lasse er es geschehen.',
        acts: [{ kind: 'communicate', issues: ['security_defence'], stance: 'policy', frame: 'listening', intensity: 'medium', channel: 'press' }],
      },
    ];
    case 'us-tariffs': return [
      {
        id: 'counter', title: 'EU-Gegenzölle durchsetzen',
        description: 'Berlin drängt Brüssel zu Gegenzöllen von 25 %; der Rat muss mitziehen. Importe aus den USA werden teurer. Ob Washington dann einlenkt oder nachlegt, ist umstritten: Die Annahme stellst du unter „Welt & Sicherheit“ ein.',
        acts: [propose('EU-Gegenzölle auf US-Waren', [setTo(world, 'eu_countertariffs', 'pct', 25)]), gesture('usa', 'public_conflict', 1, 'economy_industry')],
      },
      {
        id: 'deal', title: 'Einen Deal anbieten',
        description: 'Du kommst Washington entgegen: Käufe in den USA, Zusagen im Bündnis. Das entspannt – für eine Weile – und gilt zu Hause als Einknicken.',
        acts: [gesture('usa', 'concession', 2, 'economy_industry'), { kind: 'communicate', issues: ['economy_industry'], stance: 'policy', frame: 'listening', intensity: 'low', channel: 'press' }],
      },
      {
        id: 'wait', title: 'Abwarten und die Exportwirtschaft beruhigen',
        description: 'Keine Antwort, keine Zugeständnisse. Die Zölle bleiben, bis Washington den Druck senkt – das tut es eher, wenn Deutschland mehr für Verteidigung ausgibt.',
        acts: [{ kind: 'communicate', issues: ['economy_industry'], stance: 'platform', frame: 'listening', intensity: 'medium', channel: 'press' }],
      },
    ];
    case 'us-aid-halt': return [
      {
        id: 'europe', title: 'Europa springt ein: Hilfe deutlich erhöhen',
        description: `Deutschland ersetzt einen Teil dessen, was ausfällt: ${de(Math.min(30, aid + 8), 0)} statt ${de(aid, 0)} Mrd. € im Jahr. Das hält die Ukraine im Spiel und reißt ein Loch in den Haushalt.`,
        acts: [propose('Deutschland erhöht die Militärhilfe für die Ukraine', [setTo(world, 'ukraine_aid', 'bnPerYear', aid + 8)]), gesture('ukraine', 'cooperation', 2, 'ukraine_russia')],
      },
      {
        id: 'lobby', title: 'In Washington werben',
        description: 'Du reist nach Washington und wirbst für die Ukraine und das Bündnis. Ob es wirkt, hängt davon ab, wie viel Druck die USA gerade machen.',
        acts: [gesture('usa', 'cooperation', 2, 'ukraine_russia')],
      },
      {
        id: 'hold', title: 'Nicht über unsere Kräfte',
        description: 'Kein Geld zusätzlich: Deutschland kann die USA nicht ersetzen. Das schont den Haushalt – und schwächt die Ukraine.',
        acts: [{ kind: 'communicate', issues: ['budget_taxes'], stance: 'platform', frame: 'listening', intensity: 'medium', channel: 'press' }],
      },
    ];
    case 'china-surge': return [
      {
        id: 'duties', title: 'EU-Schutzzölle durchsetzen',
        description: 'Berlin drängt Brüssel zu Zöllen von 20 % auf Waren aus China; der Rat muss mitziehen. Werke hier behalten Aufträge, Einkaufen wird teurer, und Peking wird antworten.',
        acts: [propose('EU-Zölle auf Waren aus China', [setTo(world, 'eu_china_tariffs', 'pct', 20)]), gesture('china', 'public_conflict', 1, 'economy_industry')],
      },
      {
        id: 'retrain', title: 'Den Beschäftigten helfen, nicht den Werken',
        description: 'Mehr Geld für Umschulung und neue Berufe. Die Waren bleiben billig, die Stellen gehen trotzdem, und die Hilfe wirkt erst nach einem Jahr.',
        acts: [propose('Mehr Qualifizierung für Beschäftigte in der Industrie', [setTo(world, 'retraining', 'bnPerYear', value(world, 'retraining', 'bnPerYear') + 3)])],
      },
      {
        id: 'open', title: 'Den Markt offen halten',
        description: 'Keine Zölle, keine neuen Ausgaben: Haushalte sparen beim Einkaufen, und die Betriebe müssen sich dem Wettbewerb stellen. Wer dort arbeitet, wird das anders sehen.',
        acts: [gesture('china', 'cooperation', 1, 'economy_industry'), { kind: 'communicate', issues: ['economy_industry'], stance: 'policy', frame: 'listening', intensity: 'medium', channel: 'press' }],
      },
    ];
    case 'rare-earths': return [
      {
        id: 'derisk', title: 'Unabhängiger werden: De-Risking beschleunigen',
        description: 'Ein Gesetz für Rohstofflager, andere Lieferanten und strengere Investitionsprüfung. Neue Lieferanten brauchen Jahre, bis sie liefern, kosten schon vorher Geld, und Peking wird es als Affront lesen.',
        acts: [propose('Rohstoffsicherheit und De-Risking gegenüber China', [setTo(world, 'china_derisking', 'level', value(world, 'china_derisking', 'level') + 0.3)])],
      },
      {
        id: 'talks', title: 'Nach Peking reisen und verhandeln',
        description: 'Die Lizenzen kommen schneller, wenn Berlin Entgegenkommen zeigt. Die Abhängigkeit bleibt – und die nächste Krise auch.',
        acts: [gesture('china', 'concession', 2, 'economy_industry')],
      },
      {
        id: 'eu', title: 'Gemeinsam mit der EU Druck machen',
        description: 'Du stellst Peking öffentlich zur Rede und setzt auf Europas Gewicht. Das stärkt die Position und vergrößert den Streit.',
        acts: [gesture('china', 'public_conflict', 1, 'economy_industry'), { kind: 'communicate', issues: ['economy_industry'], stance: 'platform', frame: 'conflict', intensity: 'medium', channel: 'press' }],
      },
    ];
    case 'ceasefire': if (world.war) return talksChoices(world); return [
      {
        id: 'guarantee', title: 'Sicherheitsgarantie: Bundeswehr stärken',
        description: `Deutschland garantiert mit: Verteidigungsausgaben von ${de(defence)} auf ${de(Math.min(5, defence + 0.3))} % des BIP und weiter Hilfe. Das schreckt ab – und kostet.`,
        acts: [propose('Sicherheitsgarantie für die Ukraine: mehr für die Bundeswehr', [setTo(world, 'defence_budget', 'pctGdp', defence + 0.3)]), gesture('ukraine', 'cooperation', 2, 'ukraine_russia')],
      },
      {
        id: 'rebuild', title: 'Wiederaufbau statt Waffen',
        description: `Die Militärhilfe sinkt von ${de(aid, 0)} auf ${de(Math.max(0, aid - 4), 0)} Mrd. € im Jahr; du redest wieder mit Moskau. Das entlastet den Haushalt. Ob die Waffenruhe hält, entscheidet sich an der Front.`,
        acts: [propose('Militärhilfe für die Ukraine zurückfahren', [setTo(world, 'ukraine_aid', 'bnPerYear', aid - 4)]), gesture('russia', 'consultation', 1, 'ukraine_russia')],
      },
      {
        id: 'steady', title: 'Weiter liefern, bis der Frieden gerecht ist',
        description: 'Nichts ändert sich: Die Ukraine verhandelt aus der Stärke, die ihr der Westen gibt.',
        acts: [gesture('ukraine', 'cooperation', 1, 'ukraine_russia'), { kind: 'communicate', issues: ['ukraine_russia'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' }],
      },
    ];
    default: return [];
  }
}

/** In opposition the crisis asks how the party positions itself. */
function oppositionChoices(world: World, issue: string): DilemmaChoice[] {
  const issues = world.issues[issue] ? [issue] : [];
  return [
    {
      id: 'press', title: 'Die Regierung zum Handeln drängen',
      description: 'Du stellst die Regierung im Fernsehen zur Rede: Sie habe die Lage verschlafen. Das schärft dein Profil – und wirkt in einer Krise auf manche wie Parteitaktik.',
      acts: [{ kind: 'communicate', issues, stance: 'platform', frame: 'accountability', intensity: 'high', channel: 'tv', subject: 'government' }],
    },
    {
      id: 'unity', title: 'Schulterschluss in der Krise',
      description: 'Du stellst dich hinter die Regierung, solange die Krise dauert. Das zeigt Verantwortung – und lässt der Regierung die Bühne.',
      acts: [{ kind: 'communicate', issues, stance: 'policy', frame: 'unity', intensity: 'medium', channel: 'press' }],
    },
    {
      id: 'own', title: 'Eigene Linie, laut in die Breite',
      description: 'Du machst die Krise zu deinem Thema und mobilisierst die eigenen Leute. Wer deine Linie teilt, hört dich; wer nicht, auch.',
      acts: [{ kind: 'communicate', issues, stance: 'platform', frame: 'mobilisation', intensity: 'medium', channel: 'social' }, { kind: 'mobilise', intensity: 'medium' }],
    },
  ];
}

/** The situation a foreign crisis raises, built from the crisis the world logged. */
export function crisisDilemma(world: World, pending: PendingDilemma): CampaignDilemma | null {
  const shock = shockOf(world, pending);
  if (!shock?.crisis) return null;
  const governs = world.meta.governingParties.includes(world.meta.player);
  const choices = governs ? governmentChoices(world, shock.crisis).filter(choice => choice.acts.every(act => act.kind !== 'propose' || act.changes.every(change => has(world, change.institution)))) : oppositionChoices(world, shock.issue);
  if (choices.length < 2) return null;
  // In talks the choices themselves say how Kyiv and Moscow answer (T5.3).
  const doing: Record<string, string> = { usa: 'die USA als Nächstes tun', russia: 'Russland als Nächstes tut', china: 'China als Nächstes tut', ukraine: 'die Ukraine als Nächstes tut' };
  const next = world.war?.table && shock.crisis === 'ceasefire' || shock.crisis === ATTACK_CRISIS || !doing[shock.power ?? ''] ? '' : ` Was ${doing[shock.power!]}, hängt auch davon ab, was Berlin jetzt tut.`;
  return {
    id: pending.dilemmaId, title: shock.title,
    description: `${shock.description}${next}`,
    trigger: { kind: 'issue', issue: shock.issue }, choices,
  };
}

/** The NATO summit: how much Germany commits to defence. */
export function natoSummitDilemma(world: World, pending: PendingDilemma): CampaignDilemma | null {
  if (!has(world, 'defence_budget')) return null;
  const defence = value(world, 'defence_budget', 'pctGdp');
  const demand = model(world).geo.natoDemandPct;
  const step = Math.min(demand, defence + 0.5);
  const gdp = world.variables['macro.gdp'] ?? 4400;
  const bn = (pct: number) => de(Math.max(0, pct - defence) / 100 * gdp, 0);
  return {
    id: pending.dilemmaId, title: 'NATO-Gipfel: Wie viel gibt Deutschland für Verteidigung aus?',
    description: `Das Bündnis verlangt ${de(demand)} % der Wirtschaftsleistung für Verteidigung, Deutschland gibt ${de(defence)} % aus. Washington macht Zölle und seinen Beistand davon abhängig, Moskau beobachtet, wie ernst Europa es meint.`,
    trigger: { kind: 'issue', issue: 'security_defence' },
    choices: [
      {
        id: 'commit', title: `Das Bündnisziel zusagen (${de(demand)} %)`,
        description: `Ein Gesetz hebt die Ausgaben auf ${de(demand)} % – rund ${bn(demand)} Mrd. € mehr im Jahr. Das entspannt Washington und schreckt ab; im Haushalt fehlt das Geld woanders, und der Bundestag muss zustimmen.`,
        acts: [propose(`Verteidigungsausgaben auf ${de(demand)} % des BIP`, [setTo(world, 'defence_budget', 'pctGdp', demand)]), gesture('usa', 'cooperation', 1, 'security_defence')],
      },
      {
        id: 'step', title: `Einen Schritt gehen (${de(step)} %)`,
        description: `Ein Gesetz hebt die Ausgaben auf ${de(step)} % – rund ${bn(step)} Mrd. € mehr im Jahr. Ein Signal, kein Durchbruch.`,
        acts: [propose(`Verteidigungsausgaben auf ${de(step)} % des BIP`, [setTo(world, 'defence_budget', 'pctGdp', step)])],
      },
      {
        id: 'hold', title: 'Beim bisherigen Pfad bleiben',
        description: 'Kein neues Geld. Der Haushalt bleibt, wie er ist – Washington wird weiter drängen, und der Druck kostet an anderer Stelle.',
        acts: [{ kind: 'communicate', issues: ['budget_taxes'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' }],
      },
    ],
  };
}

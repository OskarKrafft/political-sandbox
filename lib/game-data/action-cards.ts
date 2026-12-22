import type { ActionCard } from '@/lib/types/game-state';
import { REFORM_CARDS } from './reforms';

export type ActionDeckId = 'government' | 'party' | 'media' | 'economy';

/**
 * Recurring action cards of the 2025 scenario.
 *
 * A card is a view onto acts of the player's party in the world (texts party-neutral since December 2026; the requirements and partners stay the SPD's, G39): parameter changes,
 * messages and interactions. It never says how approval or polls move; the
 * world's mechanics compute that, and the dashboard shows an adviser
 * forecast. `preview` lists what the card does, not what it achieves.
 */
export const ACTION_DECKS: Record<ActionDeckId, ActionCard[]> = {
  government: [
    {
      id: 'gov-minimum-wage',
      name: 'Mindestlohn-Paket einbringen',
      category: 'legislative',
      policyField: 'arbeits_sozialpolitik',
      description: 'Deine Partei bringt eine Anhebung des Mindestlohns ein und wirbt offensiv dafür.',
      preview: ['Mindestlohn +1 €/h', 'Botschaft: Arbeit & Löhne'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'propose', title: 'Gesetz zur Erhöhung des Mindestlohns', changes: [{ kind: 'adjust_parameter', institution: 'minimum_wage', parameter: 'hourlyEur', by: 1 }] },
            { kind: 'communicate', issues: ['labour'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' },
          ],
          event: { title: 'Mindestlohn-Paket vorgelegt', description: 'Die Lohnuntergrenze soll steigen. Es entscheiden Bundestag und Bundesrat – in einer Koalition zuerst der Koalitionsausschuss.', type: 'opportunity', policyField: 'arbeits_sozialpolitik' },
        },
      },
    },
    {
      id: 'gov-infrastructure-compromise',
      name: 'Infrastruktur-Kompromiss schließen',
      category: 'legislative',
      policyField: 'verkehr_infrastruktur',
      description: 'Ein gemeinsames, kreditfinanziertes Investitionspaket mit der Union für Brücken, Schienen und Netze.',
      preview: ['Sondervermögen Infrastruktur +15 Mrd. €/Jahr', 'Zusammenarbeit mit der Union'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'propose', title: 'Infrastruktur-Investitionsgesetz', changes: [{ kind: 'adjust_parameter', institution: 'infrastructure_fund', parameter: 'bnPerYear', by: 15 }] },
            { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 2, issue: 'infrastructure' },
          ],
          event: { title: 'Werben für ein gemeinsames Infrastruktur-Paket', description: 'Zieht die Union mit, fließen zusätzliche Investitionen nach dem Beschluss mit Verzögerung in Baustellen; die Finanzierung belastet künftige Haushalte.', type: 'opportunity', policyField: 'verkehr_infrastruktur' },
        },
      },
    },
    {
      id: 'gov-debt-brake-reform',
      name: 'Schuldenbremse reformieren',
      category: 'legislative',
      policyField: 'finanzpolitik',
      description: 'Eine Investitionsregel im Grundgesetz: Die Hälfte der Investitionen soll nicht mehr unter die Kreditgrenze fallen.',
      requirement: { ministry: 'Finanzen', policyCluster: 'wirtschaft_arbeit_finanzen' },
      preview: ['Schuldenbremse: Investitionsregel 50 %', 'Grundgesetzänderung'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'propose', title: 'Gesetz zur Änderung des Grundgesetzes (Investitionsregel)', changes: [{ kind: 'set_parameter', institution: 'debt_brake', parameter: 'investmentShare', value: 0.5 }] },
            { kind: 'communicate', issues: ['budget_taxes', 'infrastructure'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' },
          ],
          event: { title: 'Vorstoß: die Schuldenbremse reformieren', description: 'Eine Grundgesetzänderung braucht zwei Drittel im Bundestag und im Bundesrat – ohne Teile der Opposition geht es nicht.', type: 'opportunity', policyField: 'finanzpolitik' },
        },
      },
    },
    ...REFORM_CARDS,
  ],
  party: [
    {
      id: 'party-conference-speech',
      name: 'Grundsatzrede auf dem Parteitag',
      category: 'coalition',
      description: 'Die Parteiführung verspricht ein klareres sozialdemokratisches Profil in Arbeit, Rente und Wohnen.',
      preview: ['Botschaft: Arbeit, Rente, Wohnen', 'Kanal: Parteitag'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [{ kind: 'communicate', issues: ['labour', 'pensions_social', 'housing'], stance: 0.9, frame: 'profile', intensity: 'high', channel: 'party' }],
          event: { title: 'Parteitag fordert ein sichtbares Profil', description: 'Die Rede schärft das Profil der Partei und erhöht die Erwartungen an die Regierungsarbeit.', type: 'neutral' },
        },
      },
    },
    {
      id: 'party-faction-mediation',
      name: 'Parteiflügel an einen Tisch bringen',
      category: 'coalition',
      description: 'Ein vertrauliches Treffen soll Jusos, Seeheimer und Parlamentarische Linke zusammenführen.',
      preview: ['Einbindung aller Parteiflügel'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [{ kind: 'interact', target: 'wings', interaction: 'consultation', size: 2 }],
          event: { title: 'Parteispitze vermittelt zwischen den Flügeln', description: 'Die internen Lager verabreden gemeinsame Leitplanken für die nächsten Monate.', type: 'opportunity' },
        },
      },
    },
  ],
  media: [
    {
      // The id stays for saved games. The card is a press conference: television has one door, the Presse slot
      // „Klartext um zehn“, where the answers count (screen audit 2: the card and the slot were two ways onto TV).
      id: 'media-tv-interview',
      name: 'Bilanz vorstellen',
      category: 'media',
      description: 'Vor der Hauptstadtpresse stellst du dein stärkstes Ergebnis heraus – wie stark es ist, entscheidet deine Bilanz.',
      preview: ['Botschaft: deine beste Bilanz', 'Kanal: Presse'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [{ kind: 'communicate', issues: 'best_record', stance: 'platform', frame: 'achievement', intensity: 'medium', channel: 'press' }],
          event: { title: 'Bilanz vor der Hauptstadtpresse', description: 'Deine Partei stellt vor, was sie erreicht hat.', type: 'opportunity' },
        },
      },
    },
    {
      id: 'media-social-campaign',
      name: 'Social-Media-Kampagne starten',
      category: 'media',
      description: 'Eine digitale Kampagne zu Wohnen und Klima richtet sich an jüngere Wählerinnen und Wähler.',
      preview: ['Botschaft: Wohnen, Klima', 'Kanal: soziale Medien', 'Mobilisierung'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'communicate', issues: ['housing', 'climate_energy'], stance: 'platform', frame: 'mobilisation', intensity: 'medium', channel: 'social' },
            { kind: 'mobilise', intensity: 'low' },
          ],
          event: { title: 'Digitale Kampagne startet', description: 'Die Kampagne setzt Wohnen und Klima auf die Agenda junger Zielgruppen.', type: 'opportunity' },
        },
      },
    },
    {
      id: 'press_conference',
      name: 'Pressemitteilung veröffentlichen',
      category: 'media',
      description: 'Eigene Botschaft formulieren; die KI liest Thema und Haltung, das Weltmodell berechnet das Echo.',
      preview: ['Freier Text', 'Thema und Haltung aus deinem Text'],
      execution: { kind: 'module', moduleId: 'press_release' },
    },
  ],
  economy: [
    {
      id: 'economy-summit',
      name: 'Wirtschafts- und Gewerkschaftsgipfel',
      category: 'economic',
      policyField: 'wirtschaftspolitik',
      description: 'Regierung, Unternehmen und Gewerkschaften suchen einen gemeinsamen Wachstumspfad.',
      preview: ['Zusammenarbeit mit der Union', 'Botschaft der Regierung: Wirtschaft & Industrie'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'interact', target: 'CDU', interaction: 'cooperation', size: 1, issue: 'economy_industry' },
            { kind: 'communicate', issues: ['economy_industry'], stance: 0.6, frame: 'unity', intensity: 'low', channel: 'tv', subject: 'government' },
          ],
          event: { title: 'Sozialpartnerschaftlicher Gipfel', description: 'Arbeitgeber und Gewerkschaften verabreden einen gemeinsamen Fahrplan.', type: 'opportunity', policyField: 'wirtschaftspolitik' },
        },
      },
    },
    {
      id: 'economy-investment-promise',
      name: 'Öffentliches Investitionsversprechen',
      category: 'economic',
      policyField: 'finanzpolitik',
      description: 'Du kündigst zusätzliche Zukunftsinvestitionen an, bevor die Finanzierung mit der Union geklärt ist.',
      preview: ['Versprechen: Infrastruktur, Haushalt', 'Alleingang gegenüber der Union'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'communicate', issues: ['infrastructure', 'budget_taxes'], stance: 0.85, frame: 'promise', intensity: 'medium', channel: 'press' },
            { kind: 'interact', target: 'CDU', interaction: 'unilateral', size: 1, issue: 'budget_taxes' },
          ],
          event: { title: 'Zusätzliche Zukunftsinvestitionen versprochen', description: 'Die Ankündigung setzt den Koalitionspartner unter Zugzwang.', type: 'neutral', policyField: 'finanzpolitik' },
        },
      },
    },
    // Stepping stones for litmus scenario L1 until the Game Master turns free text into such proposals (M3).
    {
      id: 'economy-ecb-mandate',
      name: 'EZB auf Beschäftigung verpflichten',
      category: 'economic',
      policyField: 'finanzpolitik',
      description: 'Deutschland beantragt eine Änderung der EU-Verträge: Die EZB soll Vollbeschäftigung gleichrangig neben der Preisstabilität verfolgen – wie die US-Notenbank.',
      requirement: { ministry: 'Finanzen', policyCluster: 'wirtschaft_arbeit_finanzen' },
      preview: ['EZB-Mandat: Wachstum und Beschäftigung gleichrangig', 'Änderung der EU-Verträge'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'propose', title: 'Initiative zur Änderung von Art. 127 AEUV (Doppelmandat der EZB)', changes: [{ kind: 'set_parameter', institution: 'ecb_mandate', parameter: 'outputWeight', value: 1 }] },
            { kind: 'communicate', issues: ['money', 'labour'], stance: 'platform', frame: 'profile', intensity: 'medium', channel: 'press' },
          ],
          event: { title: 'Vorstoß: das Mandat der EZB erweitern', description: 'Eine Änderung der EU-Verträge braucht alle 27 Mitgliedstaaten und in Deutschland zwei Drittel in Bundestag und Bundesrat. Schon die Ankündigung bewegt die Märkte.', type: 'neutral', policyField: 'finanzpolitik' },
        },
      },
    },
    {
      id: 'economy-ecb-independence',
      name: 'Unabhängigkeit der EZB beschneiden',
      category: 'economic',
      policyField: 'finanzpolitik',
      description: 'Die Regierungen des Euroraums sollen der EZB Vorgaben machen können: Geldpolitik in demokratische Verantwortung.',
      requirement: { ministry: 'Finanzen', policyCluster: 'wirtschaft_arbeit_finanzen' },
      preview: ['EZB: Weisungen der Regierungen möglich (Unabhängigkeit halbiert)', 'Änderung der EU-Verträge und von Art. 88 GG'],
      execution: {
        kind: 'immediate',
        outcome: {
          acts: [
            { kind: 'propose', title: 'Initiative zur Änderung von Art. 130 AEUV und Art. 88 GG (Weisungsrecht gegenüber der EZB)', changes: [{ kind: 'set_parameter', institution: 'ecb_mandate', parameter: 'independence', value: 0.5 }] },
            { kind: 'communicate', issues: ['money'], stance: 0.8, frame: 'conflict', intensity: 'high', channel: 'press' },
          ],
          event: { title: 'Vorstoß: die Unabhängigkeit der EZB beschneiden', description: 'Eine Vertragsänderung nach Art. 48 EUV braucht alle Mitgliedstaaten, dazu eine Änderung von Art. 88 GG. Anleger, Bundesbank und Partner reagieren schon auf die Ankündigung.', type: 'neutral', policyField: 'finanzpolitik' },
        },
      },
    },
  ],
};

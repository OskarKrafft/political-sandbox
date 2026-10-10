import type { ActionCard } from '@/lib/types/game-state';
import { REFORM_CARDS } from './reforms';

export type ActionDeckId = 'government' | 'party' | 'media' | 'economy';

/**
 * Authored action-card content for the private-alpha vertical slice.
 *
 * UI text (`preview`) and engine behavior (`execution`) deliberately live next
 * to each other, while all mutations still flow through GameLoop. This makes a
 * card reviewable as content without allowing components to mutate state.
 */
export const ACTION_DECKS: Record<ActionDeckId, ActionCard[]> = {
  government: [
    {
      id: 'gov-minimum-wage',
      name: 'Mindestlohn-Paket einbringen',
      category: 'legislative',
      policyField: 'arbeits_sozialpolitik',
      description: 'Die SPD drängt auf einen höheren Mindestlohn und riskiert Streit mit der Union.',
      preview: ['Zustimmung +2', 'Mitglieder +3', 'Koalitionsstabilität −2'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_public_approval', delta: 2 },
            { type: 'adjust_member_approval', delta: 3 },
            { type: 'adjust_faction_approval', faction: 'jusos', delta: 4 },
            { type: 'adjust_party_relationship', party: 'CDU', delta: -3 },
            { type: 'adjust_coalition_stability', delta: -2 },
            { type: 'adjust_poll', party: 'SPD', delta: 0.8 },
          ],
          event: {
            title: 'SPD legt Mindestlohn-Paket vor',
            description: 'Die soziale Profilierung mobilisiert Partei und Öffentlichkeit, belastet aber die Zusammenarbeit mit der Union.',
            type: 'opportunity',
            policyField: 'arbeits_sozialpolitik',
          },
        },
      },
    },
    {
      id: 'gov-infrastructure-compromise',
      name: 'Infrastruktur-Kompromiss schließen',
      category: 'legislative',
      policyField: 'verkehr_infrastruktur',
      description: 'Ein gemeinsames Investitionspaket verbindet Modernisierung mit Haushaltsdisziplin.',
      preview: ['Zustimmung +2', 'Stabilität +3', 'Vertrauen Union +3'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_public_approval', delta: 2 },
            { type: 'adjust_coalition_stability', delta: 3 },
            { type: 'adjust_party_relationship', party: 'CDU', delta: 3 },
            { type: 'adjust_faction_approval', faction: 'seeheimer', delta: 2 },
            { type: 'adjust_poll', party: 'SPD', delta: 0.4 },
          ],
          event: {
            title: 'Koalition einigt sich auf Infrastruktur-Paket',
            description: 'Der Kompromiss stärkt die Handlungsfähigkeit der Regierung und wird als pragmatischer Erfolg wahrgenommen.',
            type: 'opportunity',
            policyField: 'verkehr_infrastruktur',
          },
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
      description: 'Die Parteiführung verspricht ein klareres sozialdemokratisches Profil in der Regierung.',
      preview: ['Mitglieder +5', 'Jusos +4', 'Seeheimer −1'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_member_approval', delta: 5 },
            { type: 'adjust_faction_approval', faction: 'jusos', delta: 4 },
            { type: 'adjust_faction_approval', faction: 'seeheimer', delta: -1 },
            { type: 'adjust_poll', party: 'SPD', delta: 0.3 },
          ],
          event: {
            title: 'Parteitag fordert sichtbares SPD-Profil',
            description: 'Die Rede begeistert die Basis, erhöht aber den Erwartungsdruck auf die Regierungsarbeit.',
            type: 'neutral',
          },
        },
      },
    },
    {
      id: 'party-faction-mediation',
      name: 'Parteiflügel an einen Tisch bringen',
      category: 'coalition',
      description: 'Ein vertrauliches Treffen soll Jusos, Seeheimer und Parlamentarische Linke zusammenführen.',
      preview: ['Mitglieder +3', 'Alle Flügel +2'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_member_approval', delta: 3 },
            { type: 'adjust_faction_approval', faction: 'jusos', delta: 2 },
            { type: 'adjust_faction_approval', faction: 'seeheimer', delta: 2 },
            { type: 'adjust_faction_approval', faction: 'parlamentarische_linke', delta: 2 },
          ],
          event: {
            title: 'SPD-Spitze vermittelt zwischen Parteiflügeln',
            description: 'Die internen Lager einigen sich auf gemeinsame Leitplanken für die nächsten Regierungsmonate.',
            type: 'opportunity',
          },
        },
      },
    },
  ],
  media: [
    {
      id: 'media-tv-interview',
      name: 'Fernsehinterview geben',
      category: 'media',
      description: 'Ein gut vorbereiteter Auftritt erklärt die sozialdemokratischen Erfolge der Koalition.',
      preview: ['Zustimmung +3', 'SPD-Umfrage +0,7'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_public_approval', delta: 3 },
            { type: 'adjust_member_approval', delta: 1 },
            { type: 'adjust_poll', party: 'SPD', delta: 0.7 },
          ],
          event: {
            title: 'Souveräner Auftritt im Abendprogramm',
            description: 'Die klare Erklärung der Regierungslinie verbessert kurzfristig die öffentliche Wahrnehmung der SPD.',
            type: 'opportunity',
          },
        },
      },
    },
    {
      id: 'media-social-campaign',
      name: 'Social-Media-Kampagne starten',
      category: 'media',
      description: 'Eine digitale Kampagne richtet sich gezielt an jüngere progressive Wählerinnen und Wähler.',
      preview: ['Jusos +4', 'SPD-Umfrage +0,5'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_public_approval', delta: 1 },
            { type: 'adjust_faction_approval', faction: 'jusos', delta: 4 },
            { type: 'adjust_poll', party: 'SPD', delta: 0.5 },
          ],
          event: {
            title: 'Digitale Kampagne erreicht junge Zielgruppen',
            description: 'Die Kampagne wird breit geteilt und stärkt vor allem den progressiven Parteiflügel.',
            type: 'opportunity',
          },
        },
      },
    },
    {
      id: 'press_conference',
      name: 'Pressemitteilung veröffentlichen',
      category: 'media',
      description: 'Eigene Botschaft formulieren und das Medienecho durch das Pressemodul simulieren lassen.',
      preview: ['Dynamisches Medienecho', 'Auswirkungen abhängig vom Text'],
      execution: {
        kind: 'module',
        moduleId: 'press_release',
      },
    },
  ],
  economy: [
    {
      id: 'economy-summit',
      name: 'Wirtschafts- und Gewerkschaftsgipfel',
      category: 'economic',
      policyField: 'wirtschaftspolitik',
      description: 'Regierung, Unternehmen und Gewerkschaften suchen einen gemeinsamen Wachstumspfad.',
      preview: ['Stabilität +2', 'Vertrauen Union +4', 'Seeheimer +3'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_public_approval', delta: 1 },
            { type: 'adjust_coalition_stability', delta: 2 },
            { type: 'adjust_party_relationship', party: 'CDU', delta: 4 },
            { type: 'adjust_faction_approval', faction: 'seeheimer', delta: 3 },
          ],
          event: {
            title: 'Sozialpartnerschaftlicher Gipfel endet mit Signal der Geschlossenheit',
            description: 'Arbeitgeber und Gewerkschaften unterstützen einen gemeinsamen Fahrplan für Investitionen und Beschäftigung.',
            type: 'opportunity',
            policyField: 'wirtschaftspolitik',
          },
        },
      },
    },
    {
      id: 'economy-investment-promise',
      name: 'Öffentliches Investitionsversprechen',
      category: 'economic',
      policyField: 'finanzpolitik',
      description: 'Die SPD kündigt zusätzliche Zukunftsinvestitionen an, bevor die Finanzierung geklärt ist.',
      preview: ['Zustimmung +3', 'SPD-Umfrage +0,6', 'Stabilität −1'],
      execution: {
        kind: 'immediate',
        outcome: {
          effects: [
            { type: 'adjust_public_approval', delta: 3 },
            { type: 'adjust_poll', party: 'SPD', delta: 0.6 },
            { type: 'adjust_party_relationship', party: 'CDU', delta: -2 },
            { type: 'adjust_coalition_stability', delta: -1 },
          ],
          event: {
            title: 'SPD verspricht zusätzliche Zukunftsinvestitionen',
            description: 'Die Ankündigung findet öffentliche Zustimmung, löst beim Koalitionspartner aber Finanzierungsfragen aus.',
            type: 'neutral',
            policyField: 'finanzpolitik',
          },
        },
      },
    },
  ],
};

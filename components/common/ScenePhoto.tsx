/**
 * Scene photos on the screens (owner, December 15, 2026: "mit den Szenen und
 * den Bildern … so wie im Concept Art, sehr engaging"). A view helper: which
 * scene fits a bill, a decision or a calendar date, read from the world, and
 * the photo itself as a calm, dimmed picture. The image never carries
 * information the screen needs, so it is decorative (empty alt text).
 */

import type { CampaignDilemma, PendingDilemma } from '@/lib/types/campaign';
import type { Proposal, World, WorldChange } from '@/lib/types/world';
import { changeImpact } from '@/lib/game-engine/world/legislation';
import { sceneOf, type SceneKey } from '@/lib/game-data/scenes';
import { cn } from '@/lib/utils';

/** The scene for a policy issue (the scenario's issue ids; grown issues fall back to the plenary). */
const ISSUE_SCENE: Record<string, SceneKey> = {
  labour: 'wirtschaft',
  pensions_social: 'sozialpolitik',
  housing: 'wohnungsbau',
  climate_energy: 'klima',
  economy_industry: 'wirtschaft',
  budget_taxes: 'kabinett',
  infrastructure: 'wohnungsbau',
  migration: 'sicherheit',
  security_defence: 'sicherheit',
  education: 'sozialpolitik',
  care_health: 'sozialpolitik',
  democracy_society: 'bundestag-plenum',
  money: 'europa',
};

export const issueScene = (issue: string | null | undefined): SceneKey => (issue && ISSUE_SCENE[issue]) || 'bundestag-plenum';

/** The issue a set of rule changes moves most (the world's own reading of the bill's course). */
export function mainIssue(world: World, changes: WorldChange[]): string | null {
  if (!changes.length) return null;
  const course = changeImpact(world, changes).course;
  return Object.entries(course).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0] ?? null;
}

export const proposalScene = (world: World, proposal: Proposal): SceneKey => issueScene(mainIssue(world, proposal.changes));

/** The scene for a decision: its family first (a vote, the Länder, a crisis), else what its choices would change. */
export function dilemmaScene(world: World | null | undefined, pending: PendingDilemma, dilemma: CampaignDilemma): SceneKey {
  const id = pending.dilemmaId;
  if (/^bundesrat:/.test(id)) return 'bundesrat';
  if (/^government-crisis:/.test(id)) return 'koalitionsverhandlung';
  if (/^(alliance|wedge|firewall|general-debate):/.test(id)) return 'bundestag-plenum';
  if (dilemma.trigger.kind === 'budget') return 'kabinett';
  if (dilemma.trigger.kind === 'issue') return issueScene(dilemma.trigger.issue);
  if (dilemma.trigger.kind === 'metric_below') return dilemma.trigger.metric === 'members' ? 'parteizentrale' : 'koalitionsverhandlung';
  if (!world) return 'kabinett';
  const changes = dilemma.choices.flatMap(choice => choice.acts.flatMap(act => {
    if (act.kind === 'propose') return act.changes;
    if (act.kind === 'line') return world.proposals?.find(proposal => proposal.id === act.proposal)?.changes ?? [];
    return [];
  }));
  return changes.length ? issueScene(mainIssue(world, changes)) : 'kabinett';
}

/** A thumbnail for a date in the calendar, read from its words (the Bundesrat, a cabinet meeting, a summit); none if nothing fits. */
export function dateScene(text: string): SceneKey | null {
  if (/Bundesrat/.test(text)) return 'bundesrat';
  if (/Kabinett/.test(text)) return 'kabinett';
  if (/EU-|Europ/.test(text)) return 'europa';
  if (/Landtag/.test(text)) return 'landtag';
  if (/Bundestag|Antrag|Abstimmung|Plenar/.test(text)) return 'bundestag-plenum';
  if (/Wahl/.test(text)) return 'wahlabend';
  return null;
}

/**
 * The photo, cropped to its box. `tone` dims it for text on top
 * (`backdrop`), or keeps it as a picture beside the text (`picture`).
 */
export function ScenePhoto({ scene, className, tone = 'picture', priority = false }: { scene: SceneKey; className?: string; tone?: 'picture' | 'backdrop'; priority?: boolean }) {
  const photo = sceneOf(scene);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- local, pre-sized JPEGs; no optimisation service in the offline build
    <img src={photo.src} alt="" aria-hidden="true" width={photo.width} height={photo.height} loading={priority ? 'eager' : 'lazy'} decoding="async"
      className={cn('h-full w-full object-cover', tone === 'backdrop' ? 'opacity-40 saturate-[0.85]' : 'saturate-[0.9]', className)} />
  );
}

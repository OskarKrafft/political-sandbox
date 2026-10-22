// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { World, WorldChange } from '@/lib/types/world';
import { governmentState } from '../test-helpers';
import { applyActs, stepWorld } from './engine';
import { lobbyPressure } from './legislation';

const base = (): World => governmentState(2, 4).world!;
const set = (institution: string, parameter: string, value: number): WorldChange => ({ kind: 'set_parameter', institution, parameter, value });
const introduce = (world: World, title: string, ...changes: WorldChange[]) => applyActs(world, 'SPD', [{ kind: 'propose', changes, title }], { id: title, title }).world;

describe('interest groups campaign on bills (vision L2: lobby campaigns emerge from the actors)', () => {
  it('lets unions campaign for and business associations against a higher minimum wage, in public and towards their allies', () => {
    const month = stepWorld(introduce(base(), 'Mindestlohngesetz', set('minimum_wage', 'hourlyEur', 15)));
    const bill = month.proposals!.find(proposal => proposal.title === 'Mindestlohngesetz')!;
    expect(bill.campaigns).toEqual(expect.arrayContaining([
      expect.objectContaining({ actor: 'gewerkschaften', stance: 'for' }),
      expect.objectContaining({ actor: 'wirtschaftsverbaende', stance: 'against' }),
    ]));
    expect(month.log.some(entry => entry.kind === 'decision' && entry.title === 'Wirtschaftsverbände: Kampagne gegen „Mindestlohngesetz“')).toBe(true);
    const story = month.narratives.find(narrative => narrative.title === 'Wirtschaftsverbände gegen „Mindestlohngesetz“')!;
    expect(story).toMatchObject({ frame: 'conflict', subject: 'government', issue: 'labour' });
    // Allies feel the pressure: the Union from business, the SPD from the unions.
    expect(lobbyPressure(month, bill, 'CDU')).toMatchObject({ reason: 'Druck von Wirtschaftsverbände' });
    expect(lobbyPressure(month, bill, 'CDU').value).toBeLessThan(0);
    expect(lobbyPressure(month, bill, 'SPD').value).toBeGreaterThan(0);
    // A group campaigns once per bill.
    const later = stepWorld(month);
    expect(later.proposals!.find(proposal => proposal.id === bill.id)!.campaigns!.filter(campaign => campaign.actor === 'gewerkschaften')).toHaveLength(1);
  });

  it('lets owners and business fight a wealth tax that unions support', () => {
    const month = stepWorld(introduce(base(), 'Vermögensteuergesetz', set('wealth_tax', 'ratePct', 1)));
    const campaigns = month.proposals!.find(proposal => proposal.title === 'Vermögensteuergesetz')!.campaigns!;
    expect(campaigns.find(campaign => campaign.actor === 'eigentuemer')).toMatchObject({ stance: 'against' });
    expect(campaigns.find(campaign => campaign.actor === 'wirtschaftsverbaende')).toMatchObject({ stance: 'against' });
    expect(campaigns.find(campaign => campaign.actor === 'gewerkschaften')).toMatchObject({ stance: 'for' });
    expect(campaigns.some(campaign => campaign.actor === 'mieterbund')).toBe(false);
  });
});

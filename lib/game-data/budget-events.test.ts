// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { budgetDilemma, budgetLean, type BudgetParams } from './budget-events';
import { governmentState } from '../game-engine/test-helpers';
import type { ActorAct, World } from '../types/world';

const GAP: BudgetParams = { year: 2026, gap: 4.5, room: 0, partner: 1, fromYear: 2026 };
const ROOM: BudgetParams = { year: 2026, gap: 0, room: 3.4, partner: 1, fromYear: 2026 };

/** The SPD's world with another player and partner: who leads, who drafts. */
function governing(player: string, partner: string | null, finance: string): World {
  const world = governmentState(5).world!;
  return { ...world, meta: { ...world.meta, player: player as World['meta']['player'], partner: partner as World['meta']['partner'], ministries: { ...world.meta.ministries, Finanzen: finance } } };
}

const targets = (acts: ActorAct[]) => acts.flatMap(act => (act.kind === 'interact' ? [`${act.interaction}:${act.target}`] : []));
const bills = (acts: ActorAct[]) => acts.flatMap(act => (act.kind === 'propose' ? [act.title] : []));

describe('the budget along the drafting party’s line', () => {
  it('reads each party’s line on taxes and the budget against the course', () => {
    const world = governmentState(5).world!;
    expect(['SPD', 'CDU', 'GRUNE', 'LINKE', 'AFD'].map(party => budgetLean(world, party))).toEqual(['revenue', 'cuts', 'revenue', 'revenue', 'cuts']);
    expect(budgetLean(world, null)).toBeNull();
  });

  it('lets an SPD finance ministry close the gap with taxes, not „allein mit Kürzungen“ as „die Union“ (walk as the CDU/CSU, December 23, 2026)', () => {
    const dilemma = budgetDilemma(governing('CDU', 'SPD', 'SPD'), GAP);
    expect(dilemma.title).toBe('Haushalt 2026: der Entwurf der SPD');
    const [agree, soften, block] = dilemma.choices;
    expect(agree.title).toBe('Den Steuererhöhungen zustimmen');
    expect(agree.description).toMatch(/^Die SPD schließt die Lücke von 4,5 Mrd\. € (allein )?mit einem schärferen Steuervollzug/);
    expect(bills(agree.acts)).toContain('Steueränderungsgesetz 2026');
    expect(targets(agree.acts)).toEqual(['concession:SPD']);
    expect(soften.description).toMatch(/^Weniger Steuererhöhungen, dafür \d+(,\d)? Mrd\. € Kürzungen in den Ressorts\.$/);
    expect(block.description).toMatch(/^Kein Haushalt mit diesen Steuererhöhungen/);
    expect(dilemma.choices.map(choice => choice.description).join(' ')).not.toMatch(/Union/);
  });

  it('keeps the Union’s savings budget when the CDU/CSU drafts for the SPD', () => {
    const [agree, soften] = budgetDilemma(governing('SPD', 'CDU', 'CDU'), GAP).choices;
    expect(agree).toMatchObject({ title: 'Dem Sparhaushalt zustimmen', description: 'Die CDU/CSU schließt die Lücke von 4,5 Mrd. € allein mit Kürzungen.' });
    expect(bills(agree.acts)).toEqual(['Haushaltsgesetz 2026 (Kürzungen)']);
    expect(soften.description).toBe('Weniger Kürzungen, dafür ein schärferer Steuervollzug.');
  });

  it('spends room on what the drafting party wants', () => {
    const spd = budgetDilemma(governing('CDU', 'SPD', 'SPD'), ROOM).choices[0];
    expect(spd).toMatchObject({ title: 'Die Investitionen mittragen', description: 'Die SPD will den Spielraum von 3 Mrd. € für Schiene und Wohnungsbau nutzen.' });
    const union = budgetDilemma(governing('SPD', 'CDU', 'CDU'), ROOM).choices[0];
    expect(union).toMatchObject({ title: 'Die Entlastungen mittragen', description: 'Die CDU/CSU will den Spielraum von 3 Mrd. € für einen niedrigeren Solidaritätszuschlag nutzen.' });
    const greens = budgetDilemma(governing('SPD', 'GRUNE', 'GRUNE'), ROOM).choices[0];
    expect(greens.description).toBe('Die Grünen wollen den Spielraum von 3 Mrd. € für Schiene und Wohnungsbau nutzen.');
  });

  it('names the partner in the player’s own draft only where its line asks for that option', () => {
    const own = (player: string, partner: string | null) => {
      const choices = budgetDilemma(governing(player, partner, player), { ...GAP, partner: 0 }).choices;
      return Object.fromEntries(choices.map(choice => [choice.id, { text: choice.description, with: targets(choice.acts) }]));
    };
    const spd = own('SPD', 'CDU');
    expect(spd.cuts).toEqual({ text: '4,5 Mrd. € quer durch die Ressorts einsparen, wie es die CDU/CSU verlangt.', with: ['cooperation:CDU'] });
    expect(spd.taxes.with).toEqual([]);
    const cdu = own('CDU', 'SPD');
    expect(cdu.cuts).toEqual({ text: '4,5 Mrd. € quer durch die Ressorts einsparen.', with: [] });
    expect(cdu.taxes.text).toMatch(/, wie es die SPD verlangt\.$/);
    expect(cdu.taxes.with).toEqual(['cooperation:SPD']);
    expect(own('SPD', 'GRUNE').taxes.text).toMatch(/, wie es die Grünen verlangen\.$/);
    // Governing alone, nobody asks and nobody is courted (before: a cooperation with the CDU/CSU, also for the CDU/CSU itself).
    const alone = own('CDU', null);
    expect(Object.values(alone).flatMap(choice => choice.with)).toEqual([]);
    expect(Object.values(alone).map(choice => choice.text).join(' ')).not.toMatch(/verlangt/);
  });
});

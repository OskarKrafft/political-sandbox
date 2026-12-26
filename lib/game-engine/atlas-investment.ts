import type { World } from '@/lib/types/world';
import { draftChanges, type BillDraft } from './bills';
import { procedureFor } from './world/legislation';
import { bundesratPreview, landsView } from './laender-view';

// G66 stepping stone. A federal proposal can be inspected from several places.
// Only Länder cast votes. No part of this spending is attributed to a city.
export function investmentView(world: World, target: number) {
  const fund = world.institutions.infrastructure_fund;
  const bounds = fund?.parameterDefinitions.bnPerYear;
  if (!bounds) return null;
  const draft: BillDraft = { changes: [{ institution: fund.id, parameter: 'bnPerYear', value: target }] };
  const changes = draftChanges(world, draft);
  const record = bundesratPreview(world, changes);
  return {
    bounds,
    authorised: fund.parameters.bnPerYear,
    effective: fund.effective.bnPerYear,
    months: fund.implementationLag,
    provisional: world.variables['budget.provisional'] >= 0.5,
    objection: record && procedureFor(world, changes)?.stages[record.stage]?.rule === 'objection',
    draft: changes.length ? draft : null,
    votes: record?.votes,
    lands: landsView(world, record),
  };
}

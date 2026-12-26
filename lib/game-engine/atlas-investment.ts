import type { World } from '@/lib/types/world';
import { draftChanges, type BillDraft } from './bills';
import { procedureFor } from './world/legislation';
import { bundesratPreview, landsView } from './laender-view';

// The same proposal moves between places. Only Länder cast Bundesrat votes.
export function investmentView(world: World, target: number, allocation?: { duisburgPct: number; grantPct: number }) {
  const fund = world.institutions.infrastructure_fund;
  const bounds = fund?.parameterDefinitions.bnPerYear;
  if (!bounds) return null;
  const draft: BillDraft = { changes: [{ institution: fund.id, parameter: 'bnPerYear', value: target }] };
  const grants = world.institutions.freight_grants;
  if (world.freight && grants && allocation) {
    for (const [parameter, value] of Object.entries(allocation)) {
      draft.changes.push({ institution: grants.id, parameter, value });
    }
  }
  draft.changes = draft.changes.filter(change => world.institutions[change.institution].parameters[change.parameter] !== change.value);
  const changes = draftChanges(world, draft);
  const record = bundesratPreview(world, changes);
  return {
    bounds, changes,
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

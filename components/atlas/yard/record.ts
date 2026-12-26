import type { World } from '@/lib/types/world';
import { investmentView } from '@/lib/game-engine/atlas-investment';
import { FREIGHT_CITIES, freightOffer, freightProjection, freightSite } from '@/lib/game-engine/world/freight';

// A fixed sequence of *inputs* for the comparison kit. All output, including
// the minimum acceptable grant, comes from the same world as the Atlas.
export function comparison(world: World) {
  if (!world.freight) throw new Error('Requires the model 16 project ledger');
  return FREIGHT_CITIES.flatMap(city => {
    const minimum = freightOffer(world, city, 40).minimum;
    const frame = (months: number, grantPct: number, proposed: boolean) => {
      const offer = investmentView(world, 12, { duisburgPct: 50, grantPct })!;
      const ledger = months ? freightProjection(world, proposed ? offer.changes : [], months)! : world.freight!;
      const site = freightSite(ledger, city);
      return {
        city, months, proposed, grantPct: proposed ? grantPct : world.institutions.freight_grants.parameters.grantPct,
        annual: proposed ? 12 : offer.authorised, minimum, progress: site.progress, status: site.status,
        federal: site.public, operator: site.private,
      };
    };
    return [frame(0, 0, false), frame(6, 40, true), frame(6, minimum, true), frame(6, 0, false), frame(24, minimum, true)];
  });
}

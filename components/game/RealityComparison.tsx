import type { World } from '@/lib/types/world';
import { realityComparison, realityStatusLabel } from '@/lib/game-engine/reality';

const de = (value: number) => value.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** "+1,2", "−0,4", "±0,0": a gap that rounds to zero carries no sign (screen audit 2: "−0,0"). */
const signedGap = (gap: number) => {
  const rounded = Math.round(gap * 10) / 10;
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : '±'}${de(Math.abs(rounded))}`;
};

/**
 * "Zum Vergleich: die echte Welt" (vision 9.2): the real polls and Landtag
 * elections this world has reached, beside what this world says. Your world
 * is one history among many; the game forecasts nothing (vision 12).
 */
export function RealityComparison({ world }: { world: World }) {
  const points = realityComparison(world);
  if (!points?.length) return null;
  return (
    <section aria-label="Zum Vergleich: die echte Welt" className="space-y-4">
      <div>
        <h3 className="font-display text-base font-semibold">Zum Vergleich: die echte Welt</h3>
        <p className="text-xs text-muted-foreground mt-1">
          Was Umfragen und Landtagswahlen nach dem Februar 2025 wirklich ergeben haben, neben deiner Welt. Das Spiel sagt nichts voraus: deine Welt folgt deinen Entscheidungen und den Annahmen, die du gewählt hast – die echte Welt ist eine Geschichte unter vielen.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {points.map(point => (
          <div key={`${point.kind}:${point.label}`} className="rounded-xl border border-border bg-background p-3">
            <p className="text-sm font-medium">{point.label}</p>
            <p className="text-[11px] text-muted-foreground">{realityStatusLabel(point.status)} · {point.source}</p>
            <table className="mt-2 w-full text-xs tabular-nums">
              <caption className="sr-only">{point.label}: echte Welt und deine Welt in Prozent</caption>
              <thead>
                <tr className="text-muted-foreground">
                  <th scope="col" className="text-left font-normal">Partei</th>
                  <th scope="col" className="text-right font-normal">Echt</th>
                  <th scope="col" className="text-right font-normal">Deine Welt</th>
                  <th scope="col" className="text-right font-normal">Abstand</th>
                </tr>
              </thead>
              <tbody>
                {point.rows.map(row => (
                  <tr key={row.party}>
                    <th scope="row" className="text-left font-normal">{row.name}</th>
                    <td className="text-right">{de(row.real)} %</td>
                    <td className="text-right">{row.world === null ? '–' : `${de(row.world)} %`}</td>
                    <td className="text-right">{row.world === null ? '' : signedGap(row.world - row.real)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {point.kind === 'landtag' && point.rows.every(row => row.world === null) && (
              <p className="mt-2 text-[11px] text-muted-foreground">In deiner Welt fand diese Wahl nicht statt oder vor dieser Version des Spiels.</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

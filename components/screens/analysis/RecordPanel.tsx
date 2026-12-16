'use client';

import type { World } from '@/lib/types/world';
import { termRecord } from '@/lib/game-engine/term-record';
import { Panel, PanelLink } from '@/components/shell/primitives';

const num = (value: number, digits = 1) => value.toLocaleString('de-DE', { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** "+1,0", "−0,9", and "±0,0" when the value rounds to zero (screen audit 2: "−0,0 Punkte" read as a small loss). */
const signed = (value: number, digits = 1) => {
  const rounded = Number(value.toFixed(digits));
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : '±'}${num(Math.abs(rounded), digits)}`;
};

/**
 * "Deine Bilanz" (G58, December 15, 2026; concept board Analyse, in the look
 * of "Wer gewinnt durch dein Gesetz?"): what the laws in force do against the
 * problems, which of them are the player's and what voters credit them with.
 */
export function RecordPanel({ world, onSettings, final = false }: { world: World; onSettings?: () => void; final?: boolean }) {
  const record = termRecord(world);
  if (!record.available) return null;
  const rows = record.rows.slice(0, 6);
  const widest = Math.max(0.5, ...rows.map(row => Math.abs(row.points)));
  const ownLaws = new Set(record.rows.flatMap(row => row.laws.filter(law => law.own).map(law => law.label))).size;
  return (
    <Panel title="Deine Bilanz" hint={final ? 'was deine Gesetze gegen die Probleme bewirkt haben' : 'was die Gesetze in Kraft gegen die Probleme bewirken'}
      action={onSettings && <PanelLink onClick={onSettings}>Annahme</PanelLink>}>
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Noch wirkt kein Gesetz gegen ein Problem. Programme brauchen Monate, bis sie ankommen; erst dann rechnen Wählerinnen und Wähler sie dir an.
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-xs text-muted-foreground">Deine Umfrage</dt>
              <dd className="font-numeric text-2xl">{signed(record.pollPoints)}<span className="ml-1 text-xs text-muted-foreground">Punkte</span></dd>
            </div>
            {record.governing && (
              <div>
                <dt className="text-xs text-muted-foreground">Zustimmung zur Regierung</dt>
                <dd className="font-numeric text-2xl">{signed(record.approvalPoints)}<span className="ml-1 text-xs text-muted-foreground">Punkte</span></dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted-foreground">Deine Gesetze, die wirken</dt>
              <dd className="font-numeric text-2xl">{ownLaws}</dd>
            </div>
          </dl>
          <p className="mt-1 text-xs text-muted-foreground">So viel bringt dir die Bilanz heute, verglichen mit einer Welt, in der Wähler sie nicht anrechnen.</p>
          <ul className="mt-4 space-y-3" aria-label="Bilanz nach Thema">
            {rows.map(row => (
              <li key={row.issue} className="text-sm">
                <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <span className="font-medium leading-tight">{row.label}</span>
                  <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className="block h-full rounded-full" style={{ width: `${(Math.abs(row.points) / widest) * 100}%`, background: row.points < 0 ? 'var(--color-nein)' : 'var(--color-ja)' }} />
                  </span>
                  <span className="font-numeric text-right">{signed(row.points)}</span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {row.laws.slice(0, 2).map((law, index) => (
                    <span key={law.label}>{index > 0 && ' · '}{law.label}{law.own ? ' (dein Gesetz)' : law.authorName ? ` (${law.authorName})` : ''}{law.phasing ? ', wirkt noch nicht voll' : ''}</span>
                  ))}
                  {row.laws.length > 2 && ` · ${row.laws.length - 2} weitere`}
                  {row.claim > 0.005 && ` · dir angerechnet: ${Math.round(row.claim * 100)} %`}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Entlastung in Punkten Problemdruck (0–100), wie Wähler sie anrechnen: Ein Gesetz zählt erst, wenn es wirkt, und erreicht nach einem Jahr die Hälfte seines vollen Gewichts. Minus heißt: Die Gesetze machen das Problem größer.
            {record.assumption && ` Modellrechnung; sie hängt an der Annahme „${record.assumption.question}“ (${record.assumption.option}).`}
          </p>
        </>
      )}
    </Panel>
  );
}

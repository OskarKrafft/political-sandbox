/**
 * Plain-language statements for negotiation moves, assembled from the
 * computed reasons. A model may later voice them (NegotiationVoiceInput);
 * the content stays what the engine decided.
 */

import type { NegotiationReason, NegotiationTurn } from '@/lib/types/negotiation';
import { partyName, type NegotiationContext } from './model';

function list(reasons: NegotiationReason[], limit = 3): string {
  return reasons.slice(0, limit).map(reason => reason.label).join('; ');
}

export function turnStatement(ctx: NegotiationContext, turn: NegotiationTurn): string {
  const partner = partyName(ctx, ctx.partner);
  const player = partyName(ctx, ctx.player);
  const changes = turn.reasons.filter(reason => reason.kind === 'ministry' || reason.kind === 'cluster');
  const redLines = turn.reasons.filter(reason => reason.kind === 'red_line');
  const lines = redLines.length ? ` Rote Linie berührt: ${list(redLines)}.` : '';
  switch (turn.move) {
    case 'offer':
      return changes.length
        ? `Angebot der ${player}-Delegation. Geändert gegenüber der Union: ${list(changes)}.${lines}`
        : `Eröffnungsangebot der ${player}-Delegation nach deinem Mandat.${lines}`;
    case 'counter':
      return `Die ${partner} legt ein Gegenangebot vor.${changes.length ? ` Ihre wichtigsten Änderungen: ${list(changes)}.` : ''}${lines}`;
    case 'final':
      return `Letztes Angebot der ${partner}.${changes.length ? ` Sie besteht auf: ${list(changes)}.` : ''}${lines}`;
    case 'accept':
      return turn.by === ctx.partner ? `Die ${partner} nimmt das Angebot an.` : `Die ${player}-Delegation nimmt das Angebot an.`;
    case 'renegotiate': {
      const vote = turn.reasons.find(reason => reason.kind === 'member_vote');
      return `${vote ? `${vote.label}. ` : ''}Die ${partner} legt nach.${changes.length ? ` Sie bietet: ${list(changes)}.` : ''}`;
    }
  }
}

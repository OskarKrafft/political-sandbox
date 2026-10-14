import type { IdeaFeedItem } from '@/lib/game-engine/idea';

type Card = Extract<IdeaFeedItem, { kind: 'vote' }>['cards'][number];

const VOTE_WORD: Record<Card['vote'], string> = { yes: 'Ja', no: 'Nein', abstain: 'Enthaltung' };

/**
 * A vote as the Bundestag's Stimmkarten: blue for yes, red for no, white for
 * abstention, each voter's width by its weight (seats, Land votes), with the
 * voter's colour as a stripe on top. The label reads the same in words.
 */
export function VoteCards({ cards, label }: { cards: Card[]; label: string }) {
  const total = cards.reduce((sum, card) => sum + card.weight, 0) || 1;
  const ordered = [...cards].sort((a, b) => order(a.vote) - order(b.vote));
  const words = (['yes', 'no', 'abstain'] as const)
    .map(vote => {
      const group = ordered.filter(card => card.vote === vote);
      return group.length ? `${VOTE_WORD[vote]}: ${group.map(card => `${card.label} (${card.weight})`).join(', ')}` : '';
    })
    .filter(Boolean)
    .join('; ');
  return (
    <div role="img" aria-label={`${label}. ${words}`} className="flex h-7 w-full overflow-hidden rounded-md border border-border">
      {ordered.map((card, index) => (
        <span
          key={`${card.label}:${index}`}
          title={`${card.label}: ${VOTE_WORD[card.vote]} (${card.weight})`}
          className="h-full border-r border-background/60 last:border-r-0"
          style={{
            width: `${(card.weight / total) * 100}%`,
            minWidth: 3,
            background: card.vote === 'yes' ? 'var(--color-ja)' : card.vote === 'no' ? 'var(--color-nein)' : 'var(--color-card)',
            boxShadow: `inset 0 3px 0 ${card.color}`,
          }}
        />
      ))}
    </div>
  );
}

const order = (vote: Card['vote']) => (vote === 'yes' ? 0 : vote === 'abstain' ? 1 : 2);

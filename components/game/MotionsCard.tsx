"use client";

import { subjectName, verbFor, withArticle } from '@/lib/game-engine/world/party-names';
import { useId, useState } from 'react';
import { Check } from 'lucide-react';
import type { PartyLine, World } from '@/lib/types/world';
import { motionView, pendingMotions } from '@/lib/game-engine/motions';
import { useDetailLevel } from '@/lib/store/uiPreferences';
import { cn } from '@/lib/utils';
import { GlossaryText } from './GlossaryText';

/** The voting cards of the Bundestag: blue yes, red no, white for a free vote. */
const CARD: Record<PartyLine, { background: string; border?: string }> = {
  no: { background: 'var(--color-nein)' },
  yes: { background: 'var(--color-ja)' },
  free: { background: 'var(--color-card)', border: 'var(--color-border)' },
};

/**
 * The opposition's motions before their vote in the Bundestag (M3, third
 * slice; owner: "Sie, als Entscheidung"), as the month's lead when no other
 * decision waits (owner, October 15: the design canvas's "Jetzt entscheiden").
 * Without a decision the player's party rejects them with the coalition; the manager can
 * let the group vote freely or vote with the opposition. Each option is a
 * voting card with how the vote would go today and who would remember it.
 */
export function MotionsCard({ world, onLine, blocked, only }: {
  world: World; onLine: (proposalId: string, vote: PartyLine) => void; blocked: string | null;
  /** On the desk (`Desk`): this motion alone, under a row that names it, who tabled it and what happens without the player. */
  only?: string;
}) {
  const level = useDetailLevel();
  const id = useId();
  // A line the player already set (here or in a decision) is shown as set, not asked again (persona run 10); it can be reopened.
  const [reopened, setReopened] = useState<string[]>([]);
  const all = pendingMotions(world).filter(proposal => !only || proposal.id === only).map(proposal => motionView(world, proposal));
  if (!all.length) return null;
  // A motion the SPD rejects anyway (a firewall) offers no choice: one line, not a ballot (vision 9.1: decisions, not noise).
  const motions = all.filter(view => !view.firewall);
  const settled = all.filter(view => view.firewall);
  const isSet = (view: (typeof all)[number]) => view.line !== undefined && !reopened.includes(view.proposal.id);
  const open = motions.filter(view => !isSet(view));
  const set = motions.filter(isSet);
  const choice = open.length > 0;
  // In opposition the SPD votes on the government's bills too, and without a decision by its own judgement (several terms).
  const opposition = !world.meta.governingParties.includes(world.meta.player);
  // The player's party in a sentence (Level 5: any party).
  const own = world.actors[world.meta.player]?.displayName ?? world.meta.player;
  const ownNominative = withArticle(own, 'nominative');
  const verb = (singular: string, plural: string) => verbFor(own, singular, plural);
  // In opposition the SPD also decides how the Länder it co-governs vote on the government's bills (vision 4.2).
  const bundesrat = all.some(view => view.chamber === 'bundesrat');
  const title = opposition ? (bundesrat ? 'Abstimmungen in Bundestag und Bundesrat' : 'Abstimmungen im Bundestag') : 'Anträge der Opposition';
  return (
    <section aria-label={only ? all[0].proposal.title : title} className={only ? 'space-y-5' : 'space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6'}>
      {!only && <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded-md border border-border px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-foreground">Abstimmung</span>
          <GlossaryText text={title} />
        </p>
        {choice && <span className="text-xs text-muted-foreground">{opposition ? `Ohne deine Entscheidung ${verb('stimmt', 'stimmen')} ${ownNominative} nach eigener Linie.` : `Ohne deine Entscheidung ${verb('lehnt', 'lehnen')} ${ownNominative} mit der Koalition ab.`}</span>}
      </div>}
      {open.map((view, at) => {
        const proposal = view.proposal;
        const current = view.line ?? view.standing;
        const lead = at === 0;
        return (
          <article key={proposal.id} aria-label={proposal.title} className={cn('space-y-3', at > 0 && 'border-t border-border pt-5')}>
            <div>
              {!only && <p className="text-xs text-muted-foreground">{view.chamber === 'bundesrat' ? 'Bundesrat' : 'Abstimmung'} {view.decides}</p>}
              <h2 className={cn('mt-1 font-serif leading-tight', only ? 'text-xl' : lead ? 'text-2xl sm:text-[1.75rem]' : 'text-lg')}>
                {!only && proposal.title}<span className="block text-muted-foreground italic">{view.chamber === 'bundesrat' ? `Wie stimmen die Länder, in denen ${ownNominative} ${verb('regiert', 'regieren')}?` : `Wie ${verb('stimmt', 'stimmen')} ${ownNominative}?`}</span>
              </h2>
              {view.chamber === 'bundesrat' && (
                <p className="mt-2 text-sm text-foreground/80">
                  {proposal.mediated && <>Der Vermittlungsausschuss schlägt diese auf {Math.round(proposal.mediated.scale * 100)} % abgeschwächte Fassung vor; scheitert sie, ist der Entwurf endgültig gescheitert. </>}
                  {subjectName(own)} {verb('regiert', 'regieren')} mit in {view.lands.map(land => `${land.name} (${land.votes})`).join(', ')}. Deine Linie bindet {withArticle(own, 'accusative')} in diesen Landesregierungen; zieht ein Partner nicht mit, enthält sich das Land – bei einem Zustimmungsgesetz zählt das wie ein Nein.
                </p>
              )}
              {view.options.length > 1 && view.options.every(option => option.passes === view.options[0].passes) && (
                <p className="mt-2 text-sm font-medium">{view.options[0].passes ? 'Der Antrag geht so oder so durch' : 'Der Antrag scheitert so oder so'}: Deine Linie entscheidet, wen du verärgerst und wer sich an dich erinnert.</p>
              )}
              <p className="mt-2 text-sm text-foreground/80">{view.changes}.{level !== 'simple' && (view.wingsFor.length > 0 || view.wingsAgainst.length > 0) && <> In {withArticle(own, 'dative')} {view.wingsFor.length ? `dafür: ${view.wingsFor.join(', ')}` : 'niemand dafür'}{view.wingsAgainst.length ? `; dagegen: ${view.wingsAgainst.join(', ')}` : ''}.</>}</p>
            </div>
            <ul className="space-y-2" aria-label={`Linie ${withArticle(own, 'genitive')} zu ${proposal.title}`}>
              {view.options.map((option, number) => {
                const chosen = option.vote === current;
                const described = `${id}-${proposal.id}-${option.vote}`;
                return (
                  <li key={option.vote}>
                    <button type="button" aria-pressed={chosen} aria-label={option.label} aria-describedby={described} disabled={!!blocked || chosen} onClick={() => onLine(proposal.id, option.vote)}
                      className={cn('grid w-full grid-cols-[auto_auto_minmax(0,1fr)] items-start gap-x-3 gap-y-1 rounded-xl border p-3.5 text-left transition-colors sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:items-center',
                        chosen ? 'border-primary/60 bg-primary/10' : 'border-border bg-background/40 hover:border-primary/60', blocked && !chosen && 'cursor-not-allowed opacity-60')}>
                      <span className="mt-0.5 w-4 font-numeric text-xs text-muted-foreground sm:mt-0" aria-hidden="true">{String(number + 1).padStart(2, '0')}</span>
                      <span className="mt-0.5 flex h-7 w-5 items-center justify-center rounded-[3px] sm:mt-0" style={{ background: CARD[option.vote].background, border: CARD[option.vote].border ? `1.5px solid ${CARD[option.vote].border}` : undefined }} aria-hidden="true">
                        {chosen && <Check className={cn('h-3.5 w-3.5', option.vote === 'free' ? 'text-foreground' : 'text-white')} />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{option.label}</span>
                        <span id={described} className="block text-sm text-muted-foreground">{option.consequence} <span className="sm:hidden">Heute: {option.outcome}</span></span>
                      </span>
                      <span className={cn('col-start-3 text-sm sm:col-start-auto sm:text-right', option.passes ? 'text-success' : 'text-muted-foreground')} aria-hidden="true">
                        <span className="hidden text-xs sm:block">Heute</span>
                        <span className="hidden font-numeric font-semibold sm:block">{option.outcome}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </article>
        );
      })}
      {set.length > 0 && (
        <ul className={cn('space-y-3 text-sm', open.length > 0 && 'border-t border-border pt-4')} aria-label={`Linien ${withArticle(own, 'genitive')}, schon entschieden`}>
          {set.map(view => {
            const option = view.options.find(entry => entry.vote === view.line)!;
            return (
              <li key={view.proposal.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                <span className="flex min-w-0 items-start gap-2.5">
                  <span className="mt-0.5 h-5 w-3.5 shrink-0 rounded-[2px]" style={{ background: CARD[option.vote].background, border: CARD[option.vote].border ? `1.5px solid ${CARD[option.vote].border}` : undefined }} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block font-medium">{view.proposal.title}</span>
                    <span className="block text-muted-foreground">Deine Linie: {option.label}. {view.chamber === 'bundesrat' ? 'Bundesrat' : 'Abstimmung'} {view.decides}, heute {option.outcome}.</span>
                  </span>
                </span>
                {!blocked && <button type="button" className="text-sm font-medium text-primary underline-offset-2 hover:underline" onClick={() => setReopened(ids => [...ids, view.proposal.id])}>Linie ändern</button>}
              </li>
            );
          })}
        </ul>
      )}
      {settled.length > 0 && (
        <ul className={cn('space-y-1.5 text-sm', (choice || set.length > 0) && 'border-t border-border pt-4')} aria-label="Anträge ohne Wahl">
          {settled.map(view => (
            <li key={view.proposal.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-medium">{view.proposal.title}</span>
              <span className="text-muted-foreground">Abstimmung {view.decides}: {level !== 'simple' ? view.firewall : opposition ? `${subjectName(own)} ${verb('lehnt', 'lehnen')} ab.` : `${subjectName(own)} ${verb('lehnt', 'lehnen')} mit der Koalition ab.`}</span>
            </li>
          ))}
        </ul>
      )}
      {blocked && <p className="text-xs text-warning">{blocked}</p>}
    </section>
  );
}

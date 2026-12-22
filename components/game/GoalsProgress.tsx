import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import type { GoalEvaluation } from '@/lib/types/world';
import { describeCondition, evaluateGoal, goalVocabulary, measureRef, measureWords } from '@/lib/game-engine/goals';
import { ModelText } from '@/components/game/GlossaryText';

/**
 * The player's own goals with their current (or, at the end, final) values.
 * `final` switches the wording from "on track" to "reached / missed".
 */
export function GoalsProgress({ state, evaluations, final = false }: { state: GameState; evaluations?: GoalEvaluation[]; final?: boolean }) {
  const world = state.world;
  const goals = world?.goals ?? [];
  if (!world || goals.length === 0) return <p className="text-sm text-muted-foreground">Keine eigenen Ziele erfasst.</p>;
  const units = new Map(goalVocabulary(world).map(option => [option.ref, option]));
  const byGoal = new Map((evaluations ?? goals.map(goal => evaluateGoal(state, goal))).map(evaluation => [evaluation.goalId, evaluation]));
  return (
    <ul className="space-y-3">
      {goals.map(goal => {
        const evaluation = byGoal.get(goal.id) ?? evaluateGoal(state, goal);
        const status = evaluation.met ? (final ? 'erreicht' : 'derzeit erfüllt') : (final ? 'verfehlt' : 'noch nicht erfüllt');
        const Icon = evaluation.met ? CheckCircle2 : final ? XCircle : Circle;
        return (
          <li key={goal.id} className="rounded-lg border border-border p-3" aria-label={`Ziel: ${goal.text}`}>
            <div className="flex items-start gap-2">
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${evaluation.met ? 'text-success' : final ? 'text-destructive' : 'text-muted-foreground'}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{goal.text}</p>
                <p className="text-xs text-muted-foreground">{goal.summary} · <strong>{status}</strong></p>
                <ul className="mt-2 space-y-1">
                  {goal.conditions.map((condition, index) => {
                    const option = units.get(measureRef(condition.measure));
                    const value = evaluation.conditions[index]?.value ?? NaN;
                    return (
                      <li key={index} className="flex flex-wrap justify-between gap-2 text-xs">
                        <span className="text-muted-foreground"><ModelText text={describeCondition(world, condition)} /></span>
                        <span className={evaluation.conditions[index]?.met ? 'text-success' : 'text-foreground'}>
                          {final ? 'Ende' : 'Jetzt'}: {option ? <ModelText text={measureWords(world, option, value)} /> : '–'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

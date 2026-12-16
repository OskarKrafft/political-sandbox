"use client";

import { GraduationCap } from 'lucide-react';
import type { GameState } from '@/lib/types/game-state';
import { Button } from '@/components/ui/button';
import { lessonMonth, nextLesson, type LessonAnchor } from '@/lib/game-engine/onboarding';
import { useUiPreferences } from '@/lib/store/uiPreferences';

/**
 * The chief of staff on a situation the world just made matter (a shock, a fight over the rules), next to the
 * briefing. "Verstanden" puts it away; "Keine Hinweise mehr" silences her. Nothing in the world depends on it.
 */
export function Lesson({ state, anchor }: { state: GameState; anchor: LessonAnchor }) {
  const seen = useUiPreferences(preferences => preferences.lessonsSeen);
  const last = useUiPreferences(preferences => preferences.lessonMonth);
  const off = useUiPreferences(preferences => preferences.lessonsOff);
  const dismiss = useUiPreferences(preferences => preferences.dismissLesson);
  const setOff = useUiPreferences(preferences => preferences.setLessonsOff);
  const lesson = off ? null : nextLesson(state, seen, last);
  if (!lesson || lesson.anchor !== anchor) return null;
  return (
    <div role="note" aria-label={`Hinweis: ${lesson.title}`} className="flex gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
      <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
      <div className="min-w-0 space-y-1">
        <p className="text-xs font-medium text-muted-foreground">Deine Büroleiterin · Zur Lage</p>
        <p className="font-semibold">{lesson.title}</p>
        <p className="text-sm leading-relaxed">{lesson.text}</p>
        <div className="flex flex-wrap gap-2 pt-1.5">
          <Button size="sm" onClick={() => dismiss(lesson.id, lessonMonth(state))}>Verstanden</Button>
          <Button size="sm" variant="ghost" onClick={() => setOff(true)}>Keine Hinweise mehr</Button>
        </div>
      </div>
    </div>
  );
}

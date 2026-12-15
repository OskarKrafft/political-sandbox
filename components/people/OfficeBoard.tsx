"use client";

import { useState, type ReactNode } from 'react';
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, useDraggable, useDroppable, useSensor, useSensors,
  type Announcements, type DragEndEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Portrait, type PortraitPerson } from './Portrait';

/**
 * Drag and drop for people and offices (owner: "drag and drop to put people
 * into positions"). A person is dragged from the bench or from another office
 * onto an office, or back to the bench; pointer, touch and keyboard (Space to
 * lift, arrows to move, Space to drop, Escape to cancel) all work, and every
 * office keeps its own select as the plain alternative. The board only says
 * who goes where; the caller decides (a swap, a preview of consequences).
 */

export interface BoardPerson extends PortraitPerson { id: string }

export const BENCH = 'bench';

const ANNOUNCE = (name: (id: string) => string, place: (id: string) => string): Announcements => ({
  onDragStart: ({ active }) => `${name(String(active.id))} aufgenommen.`,
  onDragOver: ({ active, over }) => (over ? `${name(String(active.id))} über ${place(String(over.id))}.` : `${name(String(active.id))} ist über keinem Amt.`),
  onDragEnd: ({ active, over }) => (over ? `${name(String(active.id))} abgelegt: ${place(String(over.id))}.` : `${name(String(active.id))} zurückgelegt.`),
  onDragCancel: ({ active }) => `Abgebrochen. ${name(String(active.id))} bleibt, wo die Person war.`,
});

export function OfficeBoard({ people, placeName, onDrop, children }: {
  people: Map<string, BoardPerson>;
  /** "Ministerium Finanzen", or "die Bank" for the bench. */
  placeName: (id: string) => string;
  /** A person dropped on an office (or the bench). */
  onDrop: (person: string, place: string) => void;
  children: (dragging: BoardPerson | null) => ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );
  const [dragging, setDragging] = useState<BoardPerson | null>(null);
  const name = (id: string) => people.get(id)?.name ?? id;
  // While someone is carried, the page does not select text under the pointer.
  const lock = (on: boolean) => { if (typeof document !== 'undefined') document.body.style.userSelect = on ? 'none' : ''; };
  const start = (event: DragStartEvent) => { lock(true); setDragging(people.get(String(event.active.id)) ?? null); };
  const end = (event: DragEndEvent) => {
    lock(false);
    setDragging(null);
    if (event.over) onDrop(String(event.active.id), String(event.over.id));
  };
  return (
    <DndContext
      sensors={sensors}
      onDragStart={start}
      onDragEnd={end}
      onDragCancel={() => { lock(false); setDragging(null); }}
      accessibility={{
        announcements: ANNOUNCE(name, placeName),
        screenReaderInstructions: { draggable: 'Leertaste zum Aufnehmen, Pfeiltasten zum Bewegen, Leertaste zum Ablegen auf einem Amt, Escape zum Abbrechen.' },
      }}
    >
      {children(dragging)}
      <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }}>
        {dragging ? <PersonChip person={dragging} lifted /> : null}
      </DragOverlay>
    </DndContext>
  );
}

/** A person as a chip: portrait, name and a line (a strength, the office now). */
export function PersonChip({ person, note, lifted, className }: { person: BoardPerson; note?: string; lifted?: boolean; className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card px-2.5 py-2 text-left', lifted && 'rotate-[-2deg] shadow-xl ring-2 ring-primary', className)}>
      <Portrait person={person} size="md" />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold leading-tight">{person.name}{!person.real && <span className="ml-1 rounded bg-muted px-1 text-[10px] font-normal text-muted-foreground align-middle">Nachwuchs</span>}</span>
        {note && <span className="block truncate text-xs text-muted-foreground">{note}</span>}
      </span>
    </span>
  );
}

/** A person that can be picked up (from the bench or an office). */
export function DraggablePerson({ person, note, className }: { person: BoardPerson; note?: string; className?: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: person.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      aria-label={`${person.name} verschieben${note ? ` (${note})` : ''}`}
      className={cn('block w-full cursor-grab touch-none select-none rounded-xl text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:cursor-grabbing', isDragging && 'opacity-30', className)}
    >
      <PersonChip person={person} note={note} />
    </button>
  );
}

/** A place to drop someone: an office, or the bench. */
export function DropZone({ id, children, className, hint, tone = 'neutral' }: {
  id: string;
  children: ReactNode;
  className?: string;
  /** What dropping the dragged person here would mean ("passt gut, kennt das Fachgebiet"). */
  hint?: string | null;
  tone?: 'good' | 'neutral' | 'weak';
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        'relative transition-[box-shadow,background-color] duration-150',
        hint && 'ring-2 ring-offset-2 ring-offset-background',
        hint && (tone === 'good' ? 'ring-success/60' : tone === 'weak' ? 'ring-warning/60' : 'ring-primary/40'),
        isOver && 'bg-primary/5 ring-primary',
        className,
      )}
    >
      {hint && <span className={cn('pointer-events-none absolute -top-3 right-3 z-10 rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm', tone === 'good' ? 'bg-success text-success-foreground' : tone === 'weak' ? 'bg-warning text-warning-foreground' : 'bg-primary text-primary-foreground')}>{hint}</span>}
      {children}
    </div>
  );
}

/** A small handle that picks up a person whose card holds other controls. */
export function DragHandle({ person, className }: { person: BoardPerson; className?: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: person.id });
  return (
    <button
      ref={setNodeRef}
      type="button"
      {...attributes}
      {...listeners}
      aria-label={`${person.name} in ein Amt ziehen`}
      title="In ein Amt ziehen"
      className={cn('inline-flex h-8 w-8 cursor-grab touch-none select-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing', isDragging && 'opacity-40', className)}
    >
      <GripVertical className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

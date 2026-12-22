"use client";

import { PenLine, Sparkles, type LucideProps } from 'lucide-react';
import { useLook } from '@/lib/look';

/** The sign of the player's own move: a pen in the new looks (the AI sparkle is part of what reads as generic). */
export function OwnMoveIcon(props: LucideProps) {
  return useLook() === 'heute' ? <Sparkles {...props} /> : <PenLine {...props} />;
}

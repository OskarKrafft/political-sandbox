import type { GameEffect } from '../types/game-state';
import { PARTY_DISPLAY_NAMES, SPD_FACTION_DISPLAY_NAMES } from '../types/enums';

export function effectLabel(effect: GameEffect): string {
  const delta = `${effect.delta > 0 ? '+' : effect.delta < 0 ? '−' : ''}${Math.abs(effect.delta).toLocaleString('de-DE')}`;
  switch (effect.type) {
    case 'adjust_public_approval': return `Zustimmung ${delta}`;
    case 'adjust_member_approval': return `Mitglieder ${delta}`;
    case 'adjust_coalition_stability': return `Stabilität ${delta}`;
    case 'adjust_poll': return `${PARTY_DISPLAY_NAMES[effect.party]}-Umfrage ${delta}`;
    case 'adjust_faction_approval': return `${SPD_FACTION_DISPLAY_NAMES[effect.faction]} ${delta}`;
    case 'adjust_party_relationship': return `Vertrauen ${PARTY_DISPLAY_NAMES[effect.party]} ${delta}`;
  }
}

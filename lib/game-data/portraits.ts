/**
 * Portraits of the fictional cast (owner, December 15, 2026: everyone is
 * invented; "Bilder für die jeweiligen Politiker, so wie im Concept Art").
 * Each entry names the file under `public/portraits/`, its author, licence
 * and source; the portrait shows author and licence in its title, the
 * credits list them all. `scripts/images/generate-portraits.py` makes them
 * with gpt-image-2 (studio headshots in the concept art's style, looks in
 * `scripts/images/cast.py`) and writes this list. A person without an entry
 * (a newcomer the world generates later) is drawn as an illustrated bust.
 */

import manifest from './portraits.json';

export interface PortraitPhoto {
  file: string;
  author: string;
  license: string;
  source: string;
}

const PHOTOS = manifest as Record<string, PortraitPhoto>;

export const portraitOf = (id: string): PortraitPhoto | null => PHOTOS[id] ?? null;

/** Every photo with its credit, for the credits. */
export const portraitCredits = (): (PortraitPhoto & { id: string })[] => Object.entries(PHOTOS).map(([id, photo]) => ({ id, ...photo }));

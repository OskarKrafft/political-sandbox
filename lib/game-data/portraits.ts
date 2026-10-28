/**
 * Licensed photos of real politicians for their portraits (owner: "portraits
 * of politicians"). Each entry names the file under `public/portraits/`, its
 * author, licence and source page; the portrait shows author and licence in
 * its title, the credits list them all. Fill it with
 * `node scripts/fetch-portraits.mjs` on a machine that reaches Wikimedia
 * Commons, check the result, and commit files and list together. Without an
 * entry a real person is shown as a monogram of their initials, never as a made-up
 * likeness.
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

"use client";

import { create } from 'zustand';

/** Where in the game the player is, for the moment a playtest note keeps ("Cockpit: Gesetzgebung"). */
export const useScreenStore = create<{ screen: string; setScreen: (screen: string) => void }>(set => ({
  screen: 'Startseite',
  setScreen: (screen) => set(current => (current.screen === screen ? current : { screen })),
}));

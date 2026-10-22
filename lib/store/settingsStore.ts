import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface SettingsStore {
    language: 'en' | 'de';
    setLanguage: (lang: 'en' | 'de') => void;
}

export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set) => ({
            language: 'en',
            setLanguage: (lang) => set({ language: lang }),
        }),
        {
            name: 'political-sandbox-settings',
        }
    )
);

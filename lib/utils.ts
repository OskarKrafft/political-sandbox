import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Utility function to merge Tailwind CSS classes with proper precedence.
 * Used by shadcn/ui components.
 */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export type LocalizedString = string | { [key: string]: string };

export function resolveLocalized(content: LocalizedString | undefined, locale: string): string {
    if (!content) return '';
    if (typeof content === 'string') return content;
    return content[locale] || content['en'] || Object.values(content)[0] || '';
}

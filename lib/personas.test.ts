
import { describe, it, expect } from 'vitest';
import { getPersona } from './personas';

describe('getPersona', () => {
    it('should return content for all valid types', () => {
        expect(getPersona('bild')).toBeTruthy();
        expect(getPersona('taz')).toBeTruthy();
        expect(getPersona('faz')).toBeTruthy();
        expect(getPersona('analyst')).toBeTruthy();
    });

    it('should contain format instructions in analyst persona (German)', () => {
        const analystPrompt = getPersona('analyst', 'de');
        expect(analystPrompt).toContain('valides JSON-Objekt');
        expect(analystPrompt).toContain('summary');
        expect(analystPrompt).toContain('strengths');
        expect(analystPrompt).toContain('weaknesses');
        expect(analystPrompt).toContain('recommendation');
        expect(analystPrompt).toContain('interpretation');
        expect(analystPrompt).toContain('housing: Wohnen & Mieten');
        // The model interprets; it never sets metrics (vision 11.2, shortcut 2).
        expect(analystPrompt).not.toContain('publicApproval');
        expect(analystPrompt).not.toContain('pollImpacts');
        expect(analystPrompt).not.toContain('{{ISSUES}}');
    });

    it('should contain format instructions in analyst persona (English)', () => {
        const analystPrompt = getPersona('analyst', 'en');
        expect(analystPrompt).toContain('valid JSON object');
        expect(analystPrompt).toContain('summary');
    });

    it('should specify correct language for media personas', () => {
        expect(getPersona('bild', 'de')).toContain('Schreibe auf Deutsch');
        expect(getPersona('bild', 'en')).toContain('Write in English');

        expect(getPersona('taz', 'de')).toContain('Schreibe auf Deutsch');
        expect(getPersona('taz', 'en')).toContain('Write in English');

        expect(getPersona('faz', 'de')).toContain('Schreibe auf Deutsch');
        expect(getPersona('faz', 'en')).toContain('Write in English');
    });

    it('should not be empty strings', () => {
        ['bild', 'taz', 'faz', 'analyst'].forEach(type => {
            expect(getPersona(type, 'de').length).toBeGreaterThan(50);
            expect(getPersona(type, 'en').length).toBeGreaterThan(50);
        });
    });
});

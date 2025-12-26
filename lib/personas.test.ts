
import { describe, it, expect } from 'vitest';
import { PERSONAS } from './personas';

describe('PERSONAS', () => {
    it('should have all required persona keys', () => {
        expect(PERSONAS).toHaveProperty('bild');
        expect(PERSONAS).toHaveProperty('taz');
        expect(PERSONAS).toHaveProperty('faz');
        expect(PERSONAS).toHaveProperty('analyst');
    });

    it('should contain format instructions in analyst persona', () => {
        const analystPrompt = PERSONAS.analyst;
        expect(analystPrompt).toContain('valides JSON-Objekt');
        expect(analystPrompt).toContain('summary');
        expect(analystPrompt).toContain('strengths');
        expect(analystPrompt).toContain('weaknesses');
        expect(analystPrompt).toContain('recommendation');
        expect(analystPrompt).toContain('publicSentiment');
        expect(analystPrompt).toContain('partyCohesion');
        expect(analystPrompt).toContain('budgetImpact');
    });

    it('should specify German language for media personas', () => {
        expect(PERSONAS.bild).toContain('Schreibe auf Deutsch');
        expect(PERSONAS.taz).toContain('Schreibe auf Deutsch');
        expect(PERSONAS.faz).toContain('Schreibe auf Deutsch');
    });

    it('should not be empty strings', () => {
        Object.values(PERSONAS).forEach(persona => {
            expect(persona.length).toBeGreaterThan(50);
        });
    });
});

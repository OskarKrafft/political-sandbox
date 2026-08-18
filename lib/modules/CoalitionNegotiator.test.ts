import { describe, it, expect } from 'vitest';
import { CoalitionNegotiator } from './CoalitionNegotiator';
import type { ElectionResult } from '@/lib/types/static-data';

const MOCK_ELECTION: ElectionResult = {
    totalSeats: 630,
    majorityThreshold: 316,
    results: {}
};

describe('CoalitionNegotiator', () => {
    it('should generate agreement for Grand Coalition (DE)', async () => {
        const result = await CoalitionNegotiator.generateAgreement(
            MOCK_ELECTION,
            ['CDU', 'SPD'],
            'de'
        );
        expect(result.summary).toContain('Nach zähen Verhandlungen');
        expect(result.stabilityScore).toBe(65);
    });

    it('should generate agreement for Grand Coalition (EN)', async () => {
        const result = await CoalitionNegotiator.generateAgreement(
            MOCK_ELECTION,
            ['CDU', 'SPD'],
            'en'
        );
        expect(result.summary).toContain('After tense negotiations');
    });

    it('should throw error for unsupported coalition', async () => {
        await expect(CoalitionNegotiator.generateAgreement(
            MOCK_ELECTION,
            ['SPD', 'GRUNE'],
            'en'
        )).rejects.toThrow('Unsupported coalition');
    });
});

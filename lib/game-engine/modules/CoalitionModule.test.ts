import { describe, it, expect } from 'vitest';
import { CoalitionModule } from './CoalitionModule';
import type { ElectionResult } from '@/lib/types/static-data';

const MOCK_ELECTION_2025: ElectionResult = {
    totalSeats: 630,
    majorityThreshold: 316,
    results: {
        'CDU': { seats: 208, percentage: 33.0 },
        'AFD': { seats: 152, percentage: 24.1 },
        'SPD': { seats: 120, percentage: 19.0 },
        'GRUNE': { seats: 85, percentage: 13.5 },
        'LINKE': { seats: 64, percentage: 10.2 },
        'SSW': { seats: 1, percentage: 0.2 },
        'FDP': { seats: 0, percentage: 3.5 },
        'BSW': { seats: 0, percentage: 3.7 }
    }
};

describe('CoalitionModule', () => {
    it('should identify Grand Coalition (GroKo) as viable', () => {
        const options = CoalitionModule.calculateOptions(MOCK_ELECTION_2025);
        const groko = options.find(o => o.id === 'groko');

        expect(groko).toBeDefined();
        expect(groko?.isMajority).toBe(true);
        expect(groko?.isViable).toBe(true);
        expect(groko?.partners).toContain('CDU');
        expect(groko?.partners).toContain('SPD');
    });

    it('should identify Union+AfD as majority but NOT viable', () => {
        const options = CoalitionModule.calculateOptions(MOCK_ELECTION_2025);
        const afdOption = options.find(o => o.partners.includes('AFD'));

        expect(afdOption).toBeDefined();
        expect(afdOption?.isMajority).toBe(true); // 360 > 316
        expect(afdOption?.isViable).toBe(false); // Firewall constraint
    });

    it('should identify Black-Green as minority', () => {
        const options = CoalitionModule.calculateOptions(MOCK_ELECTION_2025);
        const blackGreen = options.find(o => o.id === 'black_green');

        expect(blackGreen).toBeDefined();
        expect(blackGreen?.isMajority).toBe(false); // 293 < 316
    });

    it('should assign correct ministries for MVP', () => {
        const ministries = CoalitionModule.assignMinistries();

        expect(ministries['Finanzen']).toBe('SPD');
        expect(ministries['Kanzleramt']).toBe('CDU');
        expect(ministries['Inneres']).toBe('CDU');
        expect(ministries['Verteidigung']).toBe('SPD');
        expect(ministries['Umwelt']).toBe('SPD');
    });
});

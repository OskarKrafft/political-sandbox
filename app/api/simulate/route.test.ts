
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/app/api/simulate/route';
import { NextRequest } from 'next/server';

// Define the mock function outside
const mockCreate = vi.fn();

// Mock OpenAI with a standard function (constructible)
vi.mock('openai', () => {
    const MockOpenAI = vi.fn(function () {
        return {
            apiKey: 'test-key',
            chat: {
                completions: {
                    create: mockCreate
                }
            }
        };
    });
    return { default: MockOpenAI };
});

describe('POST /api/simulate', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.OPENAI_API_KEY = 'test-key';

        // Default mock response
        mockCreate.mockResolvedValue({
            choices: [{
                message: { content: 'Mock response' }
            }]
        });
    });

    it('should return 400 if pressRelease is missing', async () => {
        const request = new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({ model: 'gpt-5-nano' })
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(400);
        expect(data.error).toBeDefined();
    });

    it('should return 500 if API key is missing', async () => {
        delete process.env.OPENAI_API_KEY;

        const request = new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({ pressRelease: 'Test', model: 'gpt-5-nano' })
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(500);
        expect(data.error).toContain('API key');
    });

    it('should return valid response structure', async () => {
        const analystResponse = {
            analysis: {
                summary: 'Test summary',
                strengths: 'Test strengths',
                weaknesses: 'Test weaknesses',
                recommendation: 'Test recommendation'
            },
            gameState: {
                publicSentiment: 5,
                partyCohesion: 3,
                budgetImpact: 100
            }
        };

        mockCreate.mockImplementation(async (params) => {
            // If response_format is json_object, it's the analyst
            if (params.response_format?.type === 'json_object') {
                return {
                    choices: [{ message: { content: JSON.stringify(analystResponse) } }]
                };
            }
            // Otherwise media
            return {
                choices: [{ message: { content: '# Media Response' } }]
            };
        });

        const request = new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({
                pressRelease: 'Test press release',
                model: 'gpt-5-nano'
            })
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        expect(data).toHaveProperty('bild');
        expect(data.bild.headline).toBe('Media Response');
        expect(data.bild.text).toBe('# Media Response');
        expect(data.analyst.summary).toBe('Test summary');
        expect(data.impacts.publicApproval).toBe(5);
    });

    it('should clamp canonical AI impacts and discard unknown metric keys', async () => {
        const analystResponse = {
            analysis: {
                summary: 'Test summary',
                strengths: 'Test strengths',
                weaknesses: 'Test weaknesses',
                recommendation: 'Test recommendation'
            },
            impacts: {
                publicApproval: 99,
                factionImpacts: { jusos: -99, unknownFaction: 4 },
                pollImpacts: { SPD: 12, UNKNOWN: 3 }
            }
        };

        mockCreate.mockImplementation(async (params) => ({
            choices: [{
                message: {
                    content: params.response_format?.type === 'json_object'
                        ? JSON.stringify(analystResponse)
                        : '# Media Response'
                }
            }]
        }));

        const response = await POST(new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({ pressRelease: 'Test', model: 'gpt-5-nano' })
        }));
        const data = await response.json();

        expect(data.impacts).toEqual({
            publicApproval: 10,
            factionImpacts: { jusos: -10 },
            pollImpacts: { SPD: 5 }
        });
    });

    it('should handle analyst JSON parse error', async () => {
        // Analyst returns invalid JSON
        mockCreate.mockImplementation(async (params) => {
            if (params.response_format?.type === 'json_object') {
                return {
                    choices: [{ message: { content: 'Invalid JSON' } }]
                };
            }
            return { choices: [{ message: { content: '# Media' } }] };
        });

        const request = new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({ pressRelease: 'Test', model: 'gpt-5-nano' })
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(200);
        // Should fallback to default error object
        expect(data.analyst.summary).toContain('Fehler');
    });

    it('should handle internal server errors', async () => {
        // Force an error in flow
        mockCreate.mockRejectedValue(new Error('OpenAI Down'));

        const request = new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({ pressRelease: 'Test', model: 'gpt-5-nano' })
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(500);
        expect(data.error).toBe('OpenAI Down');
    });
});

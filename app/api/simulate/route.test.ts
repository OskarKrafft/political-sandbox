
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

    it('should say plainly that no model is configured', async () => {
        delete process.env.OPENAI_API_KEY;

        const request = new NextRequest('http://localhost/api/simulate', {
            method: 'POST',
            body: JSON.stringify({ pressRelease: 'Test', model: 'gpt-5-nano' })
        });

        const response = await POST(request);
        const data = await response.json();

        expect(response.status).toBe(503);
        expect(data.error).toBe('no_model');
        expect(data.message).toContain('OPENAI_API_KEY');
    });

    it('should return valid response structure', async () => {
        const analystResponse = {
            analysis: {
                summary: 'Test summary',
                strengths: 'Test strengths',
                weaknesses: 'Test weaknesses',
                recommendation: 'Test recommendation'
            },
            interpretation: { issue: 'housing', stance: 0.8, frame: 'promise' }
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
        expect(data.interpretation).toEqual({ issue: 'housing', stance: 0.8, frame: 'promise' });
        expect(data).not.toHaveProperty('impacts');
    });

    it('validates the interpretation and never passes on metric deltas from the model', async () => {
        const analystResponse = {
            analysis: { summary: 'Test summary', strengths: '', weaknesses: '', recommendation: '' },
            interpretation: { issue: 'not_an_issue', stance: 7, frame: 'revolution' },
            impacts: { publicApproval: 99, pollImpacts: { SPD: 12 } },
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

        expect(data.interpretation).toEqual({ issue: 'democracy_society', stance: 1, frame: 'profile' });
        expect(data).not.toHaveProperty('impacts');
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

        expect(response.status).toBe(502);
        expect(data.error).toBe('unknown');
        expect(data.message).toContain('OpenAI Down');
    });
});

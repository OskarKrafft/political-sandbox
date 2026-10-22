import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    test: {
        globals: true,
        environment: 'jsdom',
        setupFiles: './vitest.setup.ts',
        exclude: [...configDefaults.exclude, 'e2e/**'],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'lcov'],
            exclude: [
                'node_modules/',
                '**/*.config.ts',
                '**/*.d.ts',
                '__tests__/',
                'e2e/**',
            ],
            thresholds: {
                // Private-alpha regression floor. Raise these as critical-path
                // tests replace the current shallow coalition smoke tests.
                statements: 55,
                branches: 40,
                functions: 43,
                lines: 57,
                'lib/game-engine/{GameLoop,GameState}.ts': {
                    statements: 90,
                    branches: 75,
                    functions: 90,
                    lines: 90,
                },
                'app/api/simulate/route.ts': {
                    statements: 90,
                    branches: 70,
                    functions: 85,
                    lines: 95,
                },
                'lib/store/gameStore.ts': {
                    statements: 90,
                    lines: 90,
                },
            }
        },
    },
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './'),
        },
    },
});

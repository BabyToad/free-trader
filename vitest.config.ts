import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'node',
    include: ['packages/**/__tests__/**/*.test.{ts,tsx}'],
    environmentMatchGlobs: [
      // Use jsdom for UI component tests
      ['packages/ui/**/*.test.tsx', 'jsdom'],
    ],
    setupFiles: ['./packages/ui/__tests__/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      include: ['packages/*/src/**/*.{ts,tsx}'],
      exclude: ['**/__tests__/**', '**/index.ts'],
    },
  },
});

import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['app/**/*.spec.ts'],
    exclude: ['app/**/e2e/**'],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: 'v8',
      all: true,
      include: ['app/**/*.ts', 'app/**/*.vue'],
      exclude: [
        'app/**/*.spec.ts',
        'app/**/e2e/**',
        'app/modules/**/runtime/types/**',
        'app/**/*.d.ts',
      ],
      reporter: ['text', 'text-summary', 'html', 'json', 'json-summary'],
      reportsDirectory: 'test-results/coverage',
    },
  },
})

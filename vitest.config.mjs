import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.mjs'],
    coverage: {
      reporter: ['text', 'html'],
      include: ['renderer/json-scanner.js']
    }
  }
});

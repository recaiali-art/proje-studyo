// Birim testleri (F2). Drawnix gerekmez; vite.config.ts'ten ayrı tutulur.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['test/kurulum.ts'],
  },
});

import { defineConfig } from 'vitest/config'

/** Runs the built extension in real browsers. Pick one with `--project chrome` or `--project firefox`. */
export default defineConfig({
  test: {
    projects: ['chrome', 'firefox'].map((browser) => ({
      test: {
        name: browser,
        include: ['tests/browser/*.test.ts'],
        env: { BROWSER: browser },
        testTimeout: 30_000,
        hookTimeout: 60_000,
      },
    })),
  },
})

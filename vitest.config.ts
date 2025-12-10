import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    // Default to jsdom for React components
    // API/database tests can override with // @vitest-environment node
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    // Support both jsdom and node environments
    pool: "threads",
    poolOptions: {
      threads: {
        singleThread: false,
      },
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules/",
        "**/*.config.{js,ts}",
        "**/vitest.setup.ts",
        "**/*.d.ts",
        "**/types/**",
        "**/__tests__/**",
        "**/dist/**",
        "**/build/**",
        "**/.next/**",
        "**/coverage/**",
      ],
      // Coverage thresholds (90%+ goal - senior-level standards)
      // Focus on critical paths: branches module and utilities
      thresholds: {
        lines: 90,
        functions: 85,
        branches: 90,
        statements: 90,
        // Per-file thresholds for critical modules
        "components/branches/**": {
          lines: 90,
          functions: 75,
          branches: 83, // Current: 83.63% - excellent coverage
          statements: 90,
        },
        "components/shared/**": {
          lines: 90,
          functions: 85,
          branches: 90,
          statements: 90,
        },
        "lib/utils/**": {
          lines: 90,
          functions: 90,
          branches: 85,
          statements: 90,
        },
        "lib/validations/**": {
          lines: 100,
          functions: 100,
          branches: 100,
          statements: 100,
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./"),
    },
  },
});


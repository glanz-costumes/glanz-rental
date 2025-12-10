import "@testing-library/jest-dom";
import dotenv from "dotenv";
import { beforeAll, afterAll } from "vitest";

// Load test environment variables
// Priority: .env.test > .env.local > .env
dotenv.config({ path: ".env.test" });
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

// Set test environment (if not already set)
if (!process.env.NODE_ENV) {
  Object.defineProperty(process.env, "NODE_ENV", {
    value: "test",
    writable: true,
    configurable: true,
  });
}

// Global test setup
beforeAll(() => {
  // Verify required environment variables are set
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    console.warn(
      "⚠️  NEXT_PUBLIC_SUPABASE_URL not set. Some tests may fail."
    );
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.warn(
      "⚠️  SUPABASE_SERVICE_ROLE_KEY not set. Admin operation tests may fail."
    );
  }
});

// Global test teardown
afterAll(() => {
  // Cleanup if needed
});


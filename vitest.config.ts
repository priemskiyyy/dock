import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import type { Plugin } from "vitest/config";

// A specifier like `src/utils/dock` belongs to the package whose `/src/` folder holds the importer.
const sources: Plugin = {
  name: "dock-package-sources",
  enforce: "pre",
  resolveId(specifier, importer) {
    if (!specifier.startsWith("src/") || importer === undefined) {
      return null;
    }

    // A config stands beside `src`, and not in it.
    const boundary = importer.endsWith("/relay.config.ts")
      ? path.dirname(importer).length
      : importer.indexOf("/src/");

    if (boundary < 0) {
      return null;
    }

    const file = path.resolve(importer.slice(0, boundary), `${specifier}.ts`);

    if (!existsSync(file)) {
      return null;
    }

    return file;
  },
};

const readSource = (file: string) =>
  fileURLToPath(new URL(file, import.meta.url));

export default defineConfig({
  plugins: [sources],
  // The tests of the command see the sources of Dock, not what was built last.
  resolve: {
    alias: [
      {
        find: /^@priemskiy{3}\/dock\/testing$/,
        replacement: readSource("./packages/dock/src/testing.ts"),
      },
      {
        find: /^@priemskiy{3}\/dock\/(\w+)$/,
        replacement: readSource("./packages/dock/src/senders/$1.ts"),
      },
      {
        find: "@priemskiyyy/dock",
        replacement: readSource("./packages/dock/src/index.ts"),
      },
    ],
  },
  test: {
    globals: false,
    allowOnly: false,
    restoreMocks: true,
    projects: [
      {
        extends: true,
        test: {
          name: "packages",
          include: ["packages/*/src/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "postgres",
          include: ["{proofs,examples/*}/src/**/*.test.ts"],
          globalSetup: "./scripts/vitest-postgres.mjs",
          // For the example, which does not start without its secrets.
          env: {
            STRIPE_WEBHOOK_SECRET: "only-for-tests",
            GITHUB_WEBHOOK_SECRET: "only-for-tests",
            WHATSAPP_APP_SECRET: "only-for-tests",
            WHATSAPP_VERIFY_TOKEN: "only-for-tests",
            RESEND_WEBHOOK_SECRET: "b25seS1mb3ItdGVzdHM=",
          },
          // They open databases first.
          hookTimeout: 60_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
});

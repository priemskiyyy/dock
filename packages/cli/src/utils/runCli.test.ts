import { inspect } from "node:util";
import { dock } from "@priemskiyyy/dock";
import { stripe } from "@priemskiyyy/dock/stripe";
import { Relay } from "@priemskiyyy/relay";
import type { Tree } from "@priemskiyyy/relay";
import { memory } from "@priemskiyyy/relay/testing";
import { createShop } from "src/commands/shop.fixture";
import { runCli } from "src/utils/runCli";
import { expect, test } from "vitest";
import { z } from "zod";

const names = ["send", "storm", "learn", "check", "again"];

/** Types `dock ...` in an app that `load` gives. */
const type = async (words: string[], load: () => Promise<unknown>) => {
  const lines: string[] = [];

  const write = (line: string) => {
    lines.push(line);
  };

  const code = await runCli(words, {
    say: write,
    complain: write,
    load,
    read: async () => "{}",
    lookup: async () => ["127.0.0.1"],
    fetch: async () => Response.json({ answer: "queued" }),
  });

  return { code, output: lines.join("\n") };
};

test.each([[[]], [["--help"]], [["send", "--help"]]])(
  "%j lists the commands, and needs no app for that",
  async (args) => {
    const { code, output } = await type(args, async () => {
      throw new Error("nobody asked for the app");
    });

    expect(code).toBe(0);

    for (const name of names) {
      expect(output).toContain(`dock ${name}`);
    }
  },
);

test.each([[["sent"]], [["hooks", "send"]], [["constructor"]]])(
  "%j is none, so it lists them, and is not well",
  async (args) => {
    const { code, output } = await createShop().run(...args);

    expect(code).toBe(2);
    expect(output).toContain(`dock: there is no command "${args.join(" ")}".`);
    expect(output).toContain("dock send");
  },
);

test.each([undefined, {}, { relay: null }, { relay: {} }, { default: 1 }])(
  "a config that exports no relay: %j",
  async (config) => {
    expect(await type(["again"], async () => config)).toEqual({
      code: 2,
      output:
        'dock: the relay.config exports no `relay`. Write: export { relay } from "./src/relay";',
    });
  },
);

test("a database without the table, also when Drizzle says only that it failed", async () => {
  const missing = Object.assign(new Error('relation "jobs" does not exist'), {
    code: "42P01",
  });

  for (const [error, message] of [
    [missing, 'relation "jobs" does not exist'],
    [
      new Error("Failed query", { cause: missing }),
      'Failed query: relation "jobs" does not exist',
    ],
  ] satisfies [Error, string][]) {
    const { output } = await type(["again"], async () => {
      throw error;
    });

    expect(output).toBe(
      `dock: ${message}\n-> Run \`schema\` of @priemskiyyy/relay-postgres, or look whether this is the database of your app`,
    );
  }
});

test("what goes wrong is said in one line, and nothing is thrown", async () => {
  const answer = await type(["again"], async () => {
    throw new Error("password authentication failed");
  });

  expect(answer).toEqual({
    code: 2,
    output: "dock: password authentication failed",
  });
});

test("a program reads the list too", async () => {
  for (const words of [["--json"], ["send", "--help", "--json"]]) {
    const { code, output } = await createShop().run(...words);

    const { ok, commands, next } = z
      .looseObject({ commands: z.array(z.unknown()) })
      .parse(JSON.parse(output));

    expect([code, ok, next]).toEqual([0, true, []]);
    expect(commands).toHaveLength(names.length);
    expect(commands[0]).toEqual({
      usage:
        "dock send <sender> <type> <file> [--envelope <file>] [--to <address>] [--id <id>]",
      about: "Sends one signed event to your server on this machine",
    });
  }
});

test("what could not run is told to a person, and to a program", async () => {
  const { run } = createShop({ input: "{" });
  const words = ["send", "stripe", "invoice.paid", "-"];
  const { code, output } = await run(...words, "--json", "--to", "nowhere");

  expect(code).toBe(2);

  expect(JSON.parse(output)).toEqual({
    ok: false,
    error: '"nowhere" is no address.',
    next: ["One looks like http://localhost:3000/webhooks/stripe"],
  });

  expect(await run(...words, "--to", "nowhere")).toEqual({
    code: 2,
    isOk: false,
    output: `dock: "nowhere" is no address.
-> One looks like http://localhost:3000/webhooks/stripe`,
  });
});

test("no log writes the secrets that the command finds", () => {
  const { webhooks } = createShop().relay.jobs;

  for (const text of [
    JSON.stringify(webhooks),
    inspect(webhooks, { depth: null, showHidden: true }),
  ]) {
    expect(text).not.toContain("the-secret");
  }
});

const typeWith = (jobs: Tree, words: string[]) =>
  type(words, async () => ({ relay: new Relay({ store: memory(), jobs }) }));

test("a relay without webhooks", async () => {
  const { code, output } = await typeWith({ mails: {} }, ["again"]);

  expect(code).toBe(2);
  expect(output).toContain("dock: this relay takes no webhooks.");
});

const createDock = () =>
  dock({ stripe: stripe({ secrets: ["whsec_a-test"], events: {} }) });

test("webhooks in a group, and in several", async () => {
  const jobs = { shop: { webhooks: createDock() }, others: createDock() };
  const to = ["--to", "http://localhost:3000/"];
  const send = ["send", "stripe", "a", "-", ...to];

  expect((await typeWith({ shop: jobs.shop }, send)).code).toBe(0);

  expect((await typeWith(jobs, send)).output).toBe(
    'dock: two senders are called "stripe".',
  );

  const { output } = await typeWith(jobs, ["again", "--json"]);

  // One for each of them.
  expect(JSON.parse(output)).toMatchObject({ ok: true, ordered: 2 });
});

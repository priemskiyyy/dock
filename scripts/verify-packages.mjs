import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import ts from "typescript";
import { assertReleasable } from "./assertReleasable.mjs";
import { packages, workspace } from "./packages.mjs";
import { startPostgres } from "./startPostgres.mjs";

// Builds and packs every package as it would be published, installs the tarballs into an empty app, and uses them there.

const artifacts = path.join(workspace, ".artifacts");
const consumer = mkdtempSync(path.join(tmpdir(), "dock-consumer-"));

const run = (command, args, cwd = consumer) => {
  try {
    return execFileSync(command, args, {
      cwd,
      encoding: "utf8",
      stdio: "pipe",
    });
  } catch (error) {
    throw new Error(
      `${command} ${args.join(" ")} failed:\n${error.stdout}\n${error.stderr}`,
      { cause: error },
    );
  }
};

const { engines } = JSON.parse(
  readFileSync(path.join(workspace, "package.json"), "utf8"),
);

/** Whether what is installed there is what the packages ask for. Otherwise a wrong range shows only at somebody else. */
const verifyPeers = () => {
  const { status, stdout } = spawnSync("npm", ["ls", "--json", "--all"], {
    cwd: consumer,
    encoding: "utf8",
  });

  const { problems = [] } = JSON.parse(stdout);

  // They were copied there and not installed, so they are extraneous.
  const wrong = problems.filter((problem) => !/^extraneous:/.test(problem));

  assert.deepEqual(wrong, [], `npm ls (${status}) finds a wrong peer`);
};

const FORBIDDEN = [ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.ReadonlyKeyword];

const verifyDeclaration = (file) => {
  const source = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
  );

  const visit = (node) => {
    // `-readonly` takes one away.
    if (ts.isMappedTypeNode(node)) {
      assert(
        node.readonlyToken === undefined ||
          node.readonlyToken.kind === ts.SyntaxKind.MinusToken,
        `${file} adds readonly`,
      );
    }

    assert(
      !FORBIDDEN.includes(node.kind),
      `${file} exposes ${ts.SyntaxKind[node.kind]}`,
    );
    ts.forEachChild(node, visit);
  };

  visit(source);
};

const write = (name, text) => {
  const file = path.join(consumer, name);

  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
};

/** Types `dock ...` in the installed app, as somebody would, and with an app that was written for a bundler. */
const verifyCommand = async () => {
  const { url, stop } = await startPostgres();

  const expectAnswer = (
    words,
    status,
    text,
    { cwd = consumer, input = { total: 20 } } = {},
  ) => {
    const answer = spawnSync(
      path.join(consumer, "node_modules", ".bin", "dock"),
      words,
      {
        cwd,
        encoding: "utf8",
        input: JSON.stringify(input),
        timeout: 20_000,
        env: {
          ...process.env,
          SHOP_DATABASE_URL: url,
          STRIPE_WEBHOOK_SECRET: "whsec_a-test",
          GITHUB_WEBHOOK_SECRET: "only-for-tests",
          WHATSAPP_APP_SECRET: "only-for-tests",
          WHATSAPP_VERIFY_TOKEN: "only-for-tests",
          // Nobody is there. What goes to this machine may not go through another one.
          HTTP_PROXY: "http://127.0.0.1:3",
          NODE_USE_ENV_PROXY: "1",
          NO_PROXY: "",
          no_proxy: "",
        },
      },
    );

    assert.equal(answer.status, status, JSON.stringify(answer));
    assert.match(`${answer.stdout}${answer.stderr}`, text);

    return answer;
  };

  const toNobody = [
    ...["send", "stripe", "invoice.paid", "-"],
    ...["--to", "http://127.0.0.1:2"],
  ];

  try {
    expectAnswer(toNobody, 2, /there is no relay\.config\.ts/);

    write("relay.config.ts", 'export { relay } from "./shop";');
    write("shop/index.ts", 'export { relay } from "@/relay.js";');
    write(
      "shop/relay.ts",
      `import { Relay } from "@priemskiyyy/relay";
import { postgres } from "@priemskiyyy/relay-postgres";
import { jobs } from "@/jobs";
import { sql } from "@/sql";

export const relay = new Relay({ store: postgres({ sql }), jobs });
`,
    );
    write(
      "shop/jobs.ts",
      `import { dock } from "@priemskiyyy/dock";
import { stripe } from "@priemskiyyy/dock/stripe";
import * as z from "zod";

const events: { [name: string]: z.ZodType } = { "invoice.paid": z.unknown() };

export const jobs = {
  webhooks: dock({ stripe: stripe({ secrets: ["whsec_a-test"], events }) }),
};
`,
    );
    write(
      "shop/sql.ts",
      `import postgres from "postgres";

export const sql = postgres(process.env.SHOP_DATABASE_URL ?? "", { onnotice: () => {} });
`,
    );
    write(
      "shop/start.ts",
      `import { schema } from "@priemskiyyy/relay-postgres";
import { sql } from "@/sql";

await sql.unsafe(schema);
`,
    );

    // The same files, with a config that Node cannot load and one that can.
    expectAnswer(toNobody, 2, /cannot be loaded[\s\S]*--import tsx/);
    write(
      "tsconfig.json",
      '{ "compilerOptions": { /* as in Next.js */ "paths": { "@/*": ["./shop/*"], } } }',
    );
    expectAnswer(
      toNobody,
      1,
      /Nobody answers at http:\/\/127\.0\.0\.1:2\/, .*ECONNREFUSED 127\.0\.0\.1:2\b/,
    );

    // The client of the app stays connected, and the command ends all the same.
    expectAnswer(
      ["again"],
      2,
      /relation "jobs\w*" does not exist\n-> Run `schema`/,
    );
    write(
      "relay.config.ts",
      'import "@/start";\n\nexport { relay } from "./shop";',
    );
    expectAnswer(["again", "--since", "3d"], 0, /Your workers ask stripe/);

    // A program reads one JSON, whatever the app has to say when it starts.
    write(
      "shop/hello.ts",
      'console.log("[env] injecting 2");\nconsole.info("hello");\nprocess.stdout.write("hello\\n");\n\nexport const hello = true;\n',
    );
    write(
      "relay.config.ts",
      'import "@/hello";\n\nexport { relay } from "./shop";',
    );

    const program = expectAnswer(
      ["again", "--json"],
      0,
      /injecting 2\nhello\nhello\n/,
    );

    assert.equal(JSON.parse(program.stdout).ok, true);

    // The app of the docs, where its own `relay.config.ts` stands.
    expectAnswer(
      ["check", "stripe", "-"],
      1,
      /^https:\/\/a\.test: not switched on, and you wait for it: customer\.subscription\.\*/,
      {
        cwd: path.join(workspace, "examples/webhooks"),
        input: { url: "https://a.test", enabled_events: ["invoice.paid"] },
      },
    );
  } finally {
    stop();
  }
};

try {
  mkdirSync(artifacts, { recursive: true });
  run("pnpm", ["build"], workspace);

  const tarballs = packages.map(({ directory, manifest }) => {
    const root = path.join(workspace, directory);

    // The first version is published by hand, and only this looks at it before.
    if (manifest.version !== "0.0.0") {
      assertReleasable({ directory, manifest });
    }

    run("pnpm", ["exec", "publint", "--strict", directory], workspace);

    // pnpm writes the real version where the workspace says `workspace:`, as it does when it publishes.
    const packed = JSON.parse(
      run("pnpm", ["pack", "--json", "--pack-destination", artifacts], root),
    );

    const files = packed.files.map((file) => file.path);

    // Nobody imports a command.
    const entries =
      manifest.bin === undefined
        ? ["dist/index.js", "dist/index.d.ts"]
        : ["dist/dock.js"];

    for (const required of ["README.md", "LICENSE", ...entries]) {
      assert(files.includes(required), `${manifest.name} ships no ${required}`);
    }

    // MIT asks for the notice in every copy.
    assert(
      files.includes("dist/noon/LICENSE") ||
        manifest.devDependencies["@priemskiyyy/noon"] === undefined,
      `${manifest.name} bundles Noon without its license`,
    );

    assert.deepEqual(
      files.filter((file) => file.includes("node_modules")),
      [],
      `${manifest.name} ships a part of another package`,
    );

    assert.deepEqual(
      files.filter((file) =>
        /^src\/|\.(?:test|fixture|contracts)\.|\/contracts\//.test(file),
      ),
      [],
      `${manifest.name} ships files that nobody needs`,
    );

    // TanStack Intent finds the skills of a package by this keyword.
    assert.equal(
      manifest.keywords.includes("tanstack-intent"),
      files.some((file) => file.endsWith("/SKILL.md")),
      `The keyword "tanstack-intent" and the skills of ${manifest.name} do not say the same`,
    );

    for (const field of ["dependencies", "optionalDependencies"]) {
      assert.equal(manifest[field], undefined, `${manifest.name} has ${field}`);
    }

    assert.deepEqual(
      manifest.engines,
      engines,
      `${manifest.name} does not name the versions of Node that CI runs`,
    );

    assert(
      manifest.scripts?.["lint:typescript"] !== undefined,
      `${manifest.name} has no lint:typescript, so nobody checks its types`,
    );

    for (const file of readdirSync(path.join(root, "dist"), {
      recursive: true,
    })) {
      const source = path.join(root, "dist", file);

      if (!/\.(?:js|d\.ts)$/.test(file)) {
        continue;
      }

      assert(
        !/from\s+["']src\//.test(readFileSync(source, "utf8")),
        `${file} kept the src alias`,
      );

      if (file.endsWith(".d.ts")) {
        verifyDeclaration(source);
      }
    }

    return packed.filename;
  });

  writeFileSync(
    path.join(consumer, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );
  // Nothing comes from the registry, so npm must not look for the peers either.
  run("npm", [
    ...[
      "install",
      "--offline",
      "--legacy-peer-deps",
      "--no-audit",
      "--no-fund",
    ],
    ...tarballs,
  ]);

  // The app brings these itself, and here they are the copies of this workspace.
  for (const [name, directory] of [
    ["zod", "."],
    ["postgres", "proofs"],
    ["@priemskiyyy/relay", "packages/dock"],
    ["@priemskiyyy/relay-postgres", "proofs"],
  ]) {
    cpSync(
      realpathSync(path.join(workspace, directory, "node_modules", name)),
      path.join(consumer, "node_modules", name),
      { recursive: true },
    );
  }

  verifyPeers();

  writeFileSync(
    path.join(consumer, "index.ts"),
    `import { Relay } from "@priemskiyyy/relay";
import { memory, simulate } from "@priemskiyyy/relay/testing";
import { dock } from "@priemskiyyy/dock";
import { standard } from "@priemskiyyy/dock/standard";
import { stripe } from "@priemskiyyy/dock/stripe";
import * as z from "zod";

const secrets = ["whsec_YS1zZWNyZXQ="];

const webhooks = dock({
  stripe: stripe({ secrets, events: { "invoice.paid": z.object({ total: z.number() }) } }),
  mails: standard({ secrets, events: { "email.bounced": z.object({ to: z.string() }) } }),
});

// Exported, so an app that writes its own declarations can name every type in it.
export const shop = simulate(new Relay({ store: memory(), jobs: { webhooks } }), {
  world: () => ({ paid: [0] }),
  work: ({ paid }) => ({
    webhooks: {
      stripe: {
        "invoice.paid": async ({ total }, { event }) => {
          paid.push(total, event.id.length);
        },
        missed: null,
      },
      mails: { "email.bounced": async () => {} },
    },
  }),
});

const answers = await shop.receive.webhooks.stripe("invoice.paid", { total: 20 }, { times: 2 });
await shop.run();

console.log(answers.join(), shop.world.paid.join());
`,
  );

  // The packages are ES modules, and an app in CommonJS may ask for them with `require`.
  writeFileSync(
    path.join(consumer, "common.cts"),
    `import { dock } from "@priemskiyyy/dock";
import { Relay } from "@priemskiyyy/relay";
import { anyOrder } from "@priemskiyyy/dock/testing";

console.log([dock, Relay, anyOrder].map((one) => typeof one).join(" "));
`,
  );

  writeFileSync(
    path.join(consumer, "dock.ts"),
    `import { Relay } from "@priemskiyyy/relay";
import { memory, simulate } from "@priemskiyyy/relay/testing";
import { dock, follow } from "@priemskiyyy/dock";
import { stripe } from "@priemskiyyy/dock/stripe";
import { anyOrder } from "@priemskiyyy/dock/testing";
import * as z from "zod";

// Exported, so an app that writes its own declarations can name every type in it.
export const webhooks = dock({
  stripe: stripe({
    secrets: ["a-long-secret"],
    events: { "invoice.paid": z.object({ customer: z.string() }) },
    follow: {
      customer: follow({
        on: ["customer.*"],
        data: z.object({ id: z.string() }),
        id: ({ id }) => id,
      }),
    },
  }),
});

const relay = new Relay({ store: memory(), jobs: { webhooks } });

export const start = () =>
  simulate(relay, {
    world: () => ({ thanked: new Set<string>(), copied: new Set<string>() }),
    work: ({ thanked, copied }) => ({
      webhooks: {
        stripe: {
          "invoice.paid": async ({ customer }) => {
            thanked.add(customer);
          },
          missed: null,
          follow: {
            customer: {
              look: async ({ id }) => {
                copied.add(id);
              },
              everyone: () => ["cus_1"],
            },
          },
        },
      },
    }),
  });

const { stories } = await anyOrder(start, {
  events: {
    paid: ({ receive }) => receive.webhooks.stripe("invoice.paid", { customer: "cus_1" }, { times: 2 }),
    created: ({ receive }) => receive.webhooks.stripe("customer.created", { id: "cus_1" }),
  },
  lost: "never",
  check: ({ world: { thanked, copied } }) => {
    if (thanked.size !== 1 || copied.size !== 1) {
      throw new Error("Not done once");
    }
  },
});

console.log(stories);
`,
  );

  for (const [file, project, skipLibCheck] of [
    ["index.ts", "tsconfig.json", false],
    ["dock.ts", "tsconfig.dock.json", false],
    ["common.cts", "tsconfig.common.json", true],
  ]) {
    writeFileSync(
      path.join(consumer, project),
      JSON.stringify({
        files: [file],
        compilerOptions: {
          strict: true,
          exactOptionalPropertyTypes: true,
          declaration: true,
          skipLibCheck,
          target: "es2023",
          module: "nodenext",
          lib: ["es2023", "dom"],
          types: [],
        },
      }),
    );
  }

  for (const compiler of [
    "node_modules/.bin/tsc",
    "tools/typescript-7/node_modules/.bin/tsc",
  ]) {
    run(path.join(workspace, compiler), ["-p", "."]);
    run(path.join(workspace, compiler), ["-p", "tsconfig.common.json"]);
    assert.match(
      readFileSync(path.join(consumer, "common.cjs"), "utf8"),
      /require\(/,
    );
    assert.equal(
      run("node", ["common.cjs"]).trim(),
      "function function function",
    );
    run(path.join(workspace, compiler), ["-p", "tsconfig.dock.json"]);
    assert.equal(run("node", ["dock.js"]).trim(), "6");
    assert.equal(run("node", ["index.js"]).trim(), "200,200 0,20,8");
  }

  await verifyCommand();

  console.log(
    `${packages.length} packages: packed, installed, type-checked on TypeScript 6 and 7, and run on Node ${process.version}.`,
  );
} finally {
  rmSync(consumer, { recursive: true, force: true });
}

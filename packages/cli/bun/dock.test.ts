import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { expect, test } from "bun:test";

const find = (file: string) =>
  fileURLToPath(new URL(`../../../${file}`, import.meta.url));

/** A server that writes down who was asked. */
const listen = async (name: string, asked: string[]) => {
  const server = createServer((_, response) => {
    asked.push(name);
    response.end('{ "answer": "queued" }');
  });

  server.listen(0, "127.0.0.1");
  await once(server, "listening");

  const address = server.address();
  const port = typeof address === "object" ? address?.port : address;

  return { server, url: `http://127.0.0.1:${port}` };
};

// The command that was built, in the example, whose files Bun finds by its tsconfig.
test("a webhook for this machine goes to no proxy", async () => {
  const asked: string[] = [];
  const app = await listen("app", asked);
  const proxy = await listen("proxy", asked);

  const command = spawn(
    process.execPath,
    [
      find("packages/cli/dist/dock.js"),
      ...["send", "stripe", "invoice.paid", "-", "--to", app.url],
    ],
    {
      cwd: find("examples/webhooks"),
      env: {
        ...process.env,
        STRIPE_WEBHOOK_SECRET: "only-for-tests",
        GITHUB_WEBHOOK_SECRET: "only-for-tests",
        WHATSAPP_APP_SECRET: "only-for-tests",
        WHATSAPP_VERIFY_TOKEN: "only-for-tests",
        HTTP_PROXY: proxy.url,
        NO_PROXY: "",
        no_proxy: "",
      },
    },
  );

  command.stdin.end('{ "customer": "cus_1", "total": 20 }');

  const code = await new Promise((resolve) => {
    command.on("close", resolve);
  });

  app.server.close();
  proxy.server.close();

  expect(asked).toEqual(["app"]);
  expect(code).toBe(0);
});

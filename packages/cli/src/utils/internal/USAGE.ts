import { commands } from "src/utils/commands";

const LIST = Array.from(
  commands.values(),
  ({ usage, about }) => `dock ${usage}\n    ${about}.`,
);

/** What there is, for somebody who does not know it yet. */
export const USAGE = `${LIST.join("\n\n")}

With \`--json\` each of them answers a program. For a file, "-" reads what is piped in.

They read your webhooks from your app. Beside your package.json they need a relay.config.ts:

    export { relay } from "./src/relay";
`;

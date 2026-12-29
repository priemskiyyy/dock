# Contributing

Use a Node version of `engines` in `package.json` and the pnpm version named there. Run `pnpm install --frozen-lockfile`, then `pnpm check` before you hand in a change, and read its output.

## Layout

- `packages/dock`: webhooks as a part of Relay. It knows how senders sign, and nothing about stores. `src/senders/` has one file for each sender, and `src/types/names/` what they call their events. `node scripts/write-names.mjs` writes these names again from the packages of the senders. `src/testing/` is what `@priemskiyyy/dock/testing` ships.
- `packages/cli`: the command `dock`. `src/commands/` has one file for each command.
- `proofs`: what is true only over many tries, with a real PostgreSQL: broken and forged webhooks, crashes, and the libraries of the senders.
- `examples/webhooks`: an app that uses all of Dock.
- `docs/`, and the READMEs: every sample stands word for word in a file of `examples` that a test runs.
- `*.contracts.ts`: mistakes that must not compile. They never run.

Relay comes from npm, and Dock uses only what it exports there. `part` of Relay is the seam between them. To try both together, build and pack Relay, and name its files under `overrides` in `pnpm-workspace.yaml`. Do not commit that.

## Checks

| Command                              | What it proves                                                                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `pnpm lint:typescript`               | types on TypeScript 6 and 7, also without `exactOptionalPropertyTypes`                                       |
| `pnpm lint:eslint`, `pnpm test:lint` | the style, and that each rule still notices what it is there for                                             |
| `pnpm test:unit`                     | behaviour                                                                                                    |
| `pnpm test:outage`                   | 3,000 webhooks are written once each, while the database crashes, machines are killed and the secrets change |
| `pnpm test:contracts`                | each mistake is refused for the reason on record. `--update` writes the messages down again                  |
| `pnpm test:any`                      | nothing that TypeScript inferred is `any`                                                                    |
| `pnpm test:docs`                     | every sample of the docs stands in a file that a test runs, and no link is dead                              |
| `pnpm test:package`                  | the packed package installs, compiles and runs in an empty app                                               |
| `pnpm lint:words`                    | no em dashes, no emojis, no generated-by lines                                                               |

These take longer or need more, so they are not part of `pnpm check`. CI runs them too:

| Command             | What it proves                                                                                                                                                                                                                       |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm test:bugs`    | each bug that somebody plants is noticed by a test that fails                                                                                                                                                                        |
| `pnpm test:senders` | the libraries of the senders sign, and Dock takes it. It loads them from npm into an empty folder, and CI does not run it                                                                                                            |
| `pnpm test:bun`     | the command `dock` with Bun                                                                                                                                                                                                          |
| `pnpm test:svix`    | webhooks of a real sender, the server of Svix, over crashes and a change of its secret. It needs Docker                                                                                                                              |
| `pnpm test:stripe`  | the real Stripe: a webhook that it signs is done once, and one that is lost on purpose is found again. It needs the command `stripe` and `STRIPE_TEST_KEY`, the key of a test account, where it makes two customers and deletes them |

## Code

ESLint enforces what it can. The rest:

- **Overload pairs** keep an assertion away where code forgets a type relation that the caller has. Each has one line that says which relation it restores. In `dock`, a walk over the senders forgets which name belongs to which. In `follow` it is whether somebody gave a schema for the envelope, and in `sender` whether somebody gave events.
- **Errors**: misuse throws a `RelayError` with a `code`. A job that fails throws nothing, it is tried again and kept.
- **Unions** are closed with `assertUnreachable`, or with a table that `satisfies` a type with every variant.
- **Times** are milliseconds inside, and texts like `"10m"` where somebody writes them.
- **Comments** say why. Public exports have a JSDoc with an example.
- **Prose**: short sentences, no em dashes, no emojis, no generated-by footers or attribution trailers, also in commit messages.

A new test is watched failing once. When the code came first, break it on purpose and see the test go red.

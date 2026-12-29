# @priemskiyyy/dock-cli

The command `dock` for [Dock](https://github.com/priemskiyyy/dock): it sends signed webhooks to your server on this machine, learns a schema from real events, and says what you wait for in vain.

**Not released yet.**

No runtime dependencies besides Dock, ESM only.

Write a `relay.config.ts` beside your `package.json`:

<!-- examples/webhooks/relay.config.ts -->

```ts
export { relay } from "src/relay";

/** Where the server listens on this machine. The name of the sender comes behind it. */
export const address = "http://localhost:3000/webhooks";
```

This app has `paths` for `src/*` in its `tsconfig.json`. Without them write `"./src/relay"`. The command `relay` reads the same file.

| Command                                  | What it does                                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------------------------ |
| `dock send <sender> <type> <file.json>`  | Sends a webhook to your server on this machine, signed as its sender would                 |
| `dock storm <sender> <type> <file.json>` | Sends thousands, with copies and forged ones between them, and knows what has to come back |
| `dock learn <type> <file.json>`          | Writes a schema from real events                                                           |
| `dock check <sender> <file.json>`        | Compares what is switched on at the sender with what you listen to                         |
| `dock again`                             | Looks at everybody you follow, and with `--since 3d` asks for webhooks that never came     |

With `--json` each of them answers a program.

Run it with `pnpm exec dock`, `npx --no-install dock` or `bun run --bun dock`. Not with `npx dock` or `bunx dock`: where this package is not installed, they fetch one of somebody else that is called `dock`.

[The page about the commands](https://github.com/priemskiyyy/dock/blob/main/docs/commands.md) shows each of them.

## License

MIT

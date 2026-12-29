# Dock

Webhooks among the jobs of [Relay](https://github.com/priemskiyyy/relay), for TypeScript. Each one is checked, stored, answered, and then done by a worker. It is right when they come twice, late, in the wrong order, or never.

```sh
npm install @priemskiyyy/dock @priemskiyyy/relay @priemskiyyy/relay-postgres
```

Relay keeps the jobs in your own PostgreSQL, so [its table](https://github.com/priemskiyyy/relay/blob/main/docs/getting-started.md) comes first.

<!-- examples/webhooks/src/invoices.test.ts -->

```ts
const webhooks = dock({
  stripe: stripe({
    secrets: [readSecret("STRIPE_WEBHOOK_SECRET")],
    events: {
      "invoice.paid": z.object({ customer: z.string(), total: z.number() }),
    },
  }),
});
```

They are jobs like all others, and each sender is a function from a `Request` to a `Response`:

<!-- examples/webhooks/src/relay.ts -->

```ts
export const relay = new Relay({
  store: postgres({ sql }),
  jobs: { webhooks },
});
```

## In any order

`anyOrder` tells your work every order of them, one twice and one never. The end has to be the same each time:

<!-- examples/webhooks/src/work.test.ts -->

```ts
const { stories } = await anyOrder(start, {
  events,
  check: ({ world: { plans } }) => {
    expect(plans.get("cus_ada")).toBe("free");
  },
});
```

## Docs

1. [Webhooks](docs/webhooks.md): what to take, the address, the work, and what to do when something is wrong.
2. [The senders](docs/webhook-senders.md): Stripe, GitHub and the others, and how to write one.
3. [Testing](docs/webhook-testing.md): any order, storms, and what never came.
4. [The command `dock`](docs/commands.md): try a webhook on this machine, or thousands, and learn a schema from real ones.

[An app](examples/webhooks) uses all of it: what it wants to hear, its work, its server and its tests.

## Packages

| Package                                 | What it is                                                                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`@priemskiyyy/dock`](packages/dock)    | Webhooks among your jobs, from eleven senders and from any other. No runtime dependencies. `/testing` has `anyOrder`, `storm`, `createWebhook` and `testSender` |
| [`@priemskiyyy/dock-cli`](packages/cli) | The command `dock`: `send`, `storm`, `learn`, `check` and `again`                                                                                               |

## License

MIT

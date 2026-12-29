# Commands

`@priemskiyyy/dock-cli` brings the command `dock`. It sends webhooks to your server on this machine, and says what you wait for in vain. It reads your senders and their secrets from your app, so it needs to know where your `Relay` is. Write a `relay.config.ts` beside your `package.json`:

<!-- examples/webhooks/relay.config.ts -->

```ts
export { relay } from "src/relay";

/** Where the server listens on this machine. The name of the sender comes behind it. */
export const address = "http://localhost:3000/webhooks";
```

[The command `relay`](https://github.com/priemskiyyy/relay/blob/main/docs/commands.md) reads the same file. It is about the jobs, and webhooks are jobs too: why one does not run, and how to take the failed ones again.

This app has `paths` for `src/*` in its `tsconfig.json`. Without them write `"./src/relay"`.

Node 22.18 or newer reads that file and your app as they are. Files without their ending are found, `.ts` or `.js`, and so are an `index` in a folder and the `paths` of your `tsconfig.json`. An app that needs more than that, such as enums or JSX, brings its own loader: `NODE_OPTIONS="--import tsx" pnpm exec dock again`.

Run it with `pnpm exec dock`, `npx --no-install dock` or `bun run --bun dock`. **Not with `npx dock` or `bunx dock`**: where the package is not installed, they fetch one of somebody else that is called `dock`.

The command sees the same environment as your app, so it signs with the secrets that your app has. It ends with 0 when all is fine, with 1 when there is something to look at, and with 2 when it could not do what you asked.

## Try a webhook

It sends what the sender would send, signed with the first secret of your own [`webhooks`](webhooks.md). So your server takes it as a real one, and needs no switch for tests.

```text
$ dock send stripe invoice.paid ./paid.json --to http://localhost:3000/webhooks/stripe
stripe invoice.paid made_up_1f0c...: 200 queued
```

The file has in it what the event says, or the whole event as its sender wrote it. With `-` it reads what is piped in. It gets a new id each time, also when the file has one, or the second one would be a `duplicate`. `--id` sends the same one again. [What stands around the event](webhooks.md#whose-event-is-it) comes from the whole event, or from a file of its own: `--envelope shop.json`. Shopify writes it into headers, so there it is `{ "x-shopify-shop-domain": "ada.myshopify.com" }`.

With an `address` in your `relay.config.ts` you need no `--to`.

It goes only to this machine, whatever you say. A name like `shop.localhost` has to lead here, too. A made up event may do real things elsewhere. Your workers here do it like any other, so look at which keys they have.

When something is wrong, it says so, and what to do now:

```text
$ dock send stripe invoice.paid ./paid.json
stripe invoice.paid made_up_77ab...: 200 queued
-> Your schema does not take it, so the job fails: total: Invalid input: expected number, received string
```

## A storm

```text
$ dock storm stripe invoice.paid ./paid.json --events 3000 --at-once 100
3000 events of stripe, each 2 times, 100 at once: 3000 queued, 3000 duplicate
50 forged ones: 50 refused
618 answers a second. Half of them in 160.0 ms, 99 of 100 in 229.4 ms, the slowest in 320.6 ms
Each was taken once, and nobody else was believed.
```

It sends each event several times and in any order, with forged ones between them, and it knows what has to come back: one job for each event, `duplicate` for each copy, and `refused` for whatever is forged. It ends with 1 when that is not so. `--times` and `--forged` say how many.

That is the way in. What your work does with it, in every order, is for [`anyOrder` and `storm` in your tests](webhook-testing.md).

## Learn a schema

```text
$ stripe events list --type invoice.paid | dock learn invoice.paid --only customer,total,status
"invoice.paid": z.object({
  customer: z.string(),
  total: z.number(),
  status: z.string(), // so far: open, paid
}),
```

It reads events in files or from `|`: one, a list, a page of a list, or one in each line. A field that some of them do not have is `.optional()`. The words of a `status`, a `type` and the like are told in a comment when they come again, and never become a closed list, because a new word would stop your jobs.

`--envelope` writes the schema of [what stands around the events](webhooks.md#whose-event-is-it) instead, for example `--envelope --only account`.

Real events have real people in them. Only field names and such words are written, and nothing leaves this machine.

## What do you wait for in vain?

```text
$ stripe webhook_endpoints list --live | dock check stripe
https://shop.example/webhooks/stripe: not switched on, and you wait for it: invoice.payment_failed
https://shop.example/webhooks/stripe: of customer.subscription.* only these are switched on: customer.subscription.updated. Are these all that you need?
https://shop.example/webhooks/stripe: switched on, and nobody listens: charge.updated
```

It ends with 1 when no address is switched on with all that you wait for. Which events a star stands for is known to the sender alone, so for a star it shows what is switched on, and you decide.

The same with GitHub: `gh api repos/you/app/hooks | dock check github`. The command itself asks nobody and needs no key.

## After a long outage

`dock again --since 3d` asks the senders that have a list for events that never came, and looks at everybody whom you follow. Without `--since` it does only the second. `--since` also takes a day, like `2026-12-24`, and goes back as far as [`keep`](webhooks.md#what-you-hear). Your workers do it, and what they find goes to `onReceive`. With `--since` it ends with 1 when none of your senders has such a list.

## For a program

With `--json` every command answers with one JSON and nothing else: what your app says when it starts goes to stderr. Only what writes past `process.stdout` still stands before it, such as a program that your app starts. `ok` is true when the command ends with 0, `error` says why it could not run, and `next` is a list of what to do now.

# Releasing

A push publishes nothing. A release on GitHub does, one package at a time. Its tag is the name of the package without `@priemskiyyy/`, and the version: `dock-v0.1.1`, `dock-cli-v0.1.0`.

## Each time

1. Write the new version into the `package.json` of the package, and what changed into `CHANGELOG.md`, under `## @priemskiyyy/dock 0.1.1 - 2027-01-31`.
2. Run `pnpm check`, `pnpm test:bugs`, `pnpm test:senders`, `pnpm test:bun` and `pnpm test:svix`. When `dock` changed, also `STRIPE_TEST_KEY=sk_test_... pnpm test:stripe`, which CI does not run.
3. Merge that into `main`.
4. Make the release on GitHub, with that tag. A version such as `0.2.0-beta.1` is a pre-release there, and gets the tag `next` on npm.
5. Say yes to the job `publish`, which waits in the environment `npm`.

The workflow looks at the tag, the version and the changelog, runs all checks, and publishes the file that was tested.

`@priemskiyyy/dock` goes first, and then `dock-cli`, which asks for it. A new middle number of `@priemskiyyy/relay` needs a release of `dock`, and one of `dock` a release of `dock-cli`: as long as the versions begin with `0.`, `^0.1.0` does not take `0.2.0`.

A version that is on npm is never used again. A mistake gets a new one.

## The first time

**First make the repository public.** From a private one, npm refuses the proof of where a package was built, and GitHub asks nobody before it publishes. The workflow stops there.

Then create the environment `npm` on GitHub, with yourself as the one who has to say yes. Without that, a release is published as soon as its checks pass.

`@priemskiyyy/dock` 0.1.0 was published from the repository of Relay. So npm has to hear that this one may publish it now, with npm 11.15 or newer. When npm trusts the repository of Relay for this package, take that away first:

```sh
npm login
npm trust list @priemskiyyy/dock
npm trust github @priemskiyyy/dock --file publish.yml --repository priemskiyyy/dock --environment npm --allow-publish
```

npm lets a workflow publish only a package that is there already. So somebody publishes the first version of `@priemskiyyy/dock-cli` by hand. Write its version, and the date into its entry in the changelog, and take "Not released yet" out of its README and of the one of this repository. Then:

```sh
pnpm test:package
npm publish .artifacts/priemskiyyy-dock-cli-0.1.0.tgz --access public
npm trust github @priemskiyyy/dock-cli --file publish.yml --repository priemskiyyy/dock --environment npm --allow-publish
```

That version gets no release on GitHub, because the workflow would try to publish it again.

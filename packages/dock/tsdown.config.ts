import { defineConfig } from "tsdown";

export default defineConfig({
  // Each sender is an entry of its own, so nobody loads one that is not used.
  entry: [
    "src/index.ts",
    "src/testing.ts",
    "src/senders/*.ts",
    "!src/**/*.test.ts",
  ],
  format: ["esm"],
  target: "es2023",
  platform: "neutral",
  dts: true,
  unbundle: true,
  clean: true,
  sourcemap: true,
  // Any other package that gets in would be a mistake, and fails the build.
  deps: { onlyBundle: ["@priemskiyyy/noon"] },
  // Its license has to go along with every copy.
  copy: [{ from: "node_modules/@priemskiyyy/noon/LICENSE", to: "dist/noon" }],
  outputOptions: {
    // Without this the path has the version of Noon in it, and changes with each update.
    entryFileNames: ({ name }) =>
      `${name.replace(/^node_modules\/.*\/noon\/dist\//, "noon/")}.js`,
  },
});

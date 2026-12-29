import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/dock.ts"],
  format: ["esm"],
  target: "es2023",
  platform: "node",
  // The package is ESM by its type, so `bin` can name a plain .js file.
  fixedExtension: false,
  // Nobody imports a command.
  dts: false,
  clean: true,
  sourcemap: false,
  // Any other package that gets in would be a mistake, and fails the build.
  deps: { onlyBundle: ["@priemskiyyy/noon"] },
  // Its license has to go along with every copy.
  copy: [{ from: "node_modules/@priemskiyyy/noon/LICENSE", to: "dist/noon" }],
});

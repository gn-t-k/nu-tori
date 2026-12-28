"use strict";

const { existsSync, readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

const readWorkspacePackages = (root, name) => {
  const catalog = readCatalog(join(root, name, "pnpm-workspace.yaml"));
  const members = readdirSync(join(root, name), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "node_modules" && existsSync(join(root, name, entry.name, "package.json")))
    .map((entry) => `${name}/${entry.name}`)
    .sort();
  return [name, ...members].map((path) => ({
    name: path,
    manifest: resolveCatalog(JSON.parse(readFileSync(join(root, path, "package.json"), "utf8")), catalog),
  }));
};

const readCatalog = (path) => {
  const block = existsSync(path) ? readFileSync(path, "utf8").match(/^catalog:\n((?:[ \t]+.*\n?)*)/mu) : null;
  return new Map([...(block?.[1] ?? "").matchAll(/^\s+"?([^\s":#]+)"?:\s*"?([^\s"#]+)"?/gmu)].map((match) => [match[1], match[2]]));
};

const resolveCatalog = (manifest, catalog) => ({
  ...manifest,
  ...Object.fromEntries(
    FIELDS.filter((field) => field in manifest).map((field) => [
      field,
      Object.fromEntries(
        Object.entries(manifest[field]).map(([dependency, version]) => [dependency, version === "catalog:" ? (catalog.get(dependency) ?? version) : version]),
      ),
    ]),
  ),
});

module.exports = { FIELDS, readWorkspacePackages };

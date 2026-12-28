"use strict";

const { existsSync, readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");

const FIELDS = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

const readWorkspacePackages = (root, name) => {
  const members = readdirSync(join(root, name), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== "node_modules" && existsSync(join(root, name, entry.name, "package.json")))
    .map((entry) => `${name}/${entry.name}`)
    .sort();
  return [name, ...members].map((path) => ({
    name: path,
    manifest: JSON.parse(readFileSync(join(root, path, "package.json"), "utf8")),
  }));
};

module.exports = { FIELDS, readWorkspacePackages };

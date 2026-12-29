"use strict";

const { existsSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { readWorkspacePackages } = require("../workspace-packages.js");

const PACKAGES = ["server", "site", "eating-out-server"];
// @praha/byethrow-oxlint は peer 依存で @praha/byethrow の版を固定する
const SAME_VERSION_FAMILIES = [/^@praha\/byethrow(-.+)?$/u];

const check = (root) => {
  const workspaces = PACKAGES.map((name) => readWorkspace(root, name));
  const packages = workspaces.flatMap((workspace) => workspace.packages);
  const problems = [];
  const compare = (what, versions) => {
    if (new Set(versions.map(({ version }) => version)).size <= 1) return;
    const listed = versions.map(({ name, version }) => `${name} は ${version ?? "（無い）"}`).join("、");
    problems.push(`${what}: ${listed}。すべてを同じ版にそろえて一緒に上げる`);
  };
  compare(".node-version", workspaces.map(({ name, node }) => ({ name, version: node })));
  compare("package.json の packageManager", workspaces.map(({ name, packages: [{ manifest }] }) => ({ name, version: manifest.packageManager })));
  for (const dependency of new Set(packages.flatMap(({ manifest }) => Object.keys(dependencies(manifest))))) {
    const users = packages.filter(({ manifest }) => dependency in dependencies(manifest));
    compare(`package.json の ${dependency}`, users.map(({ name, manifest }) => ({ name, version: dependencies(manifest)[dependency] })));
  }
  for (const { name, manifest } of packages) {
    for (const family of SAME_VERSION_FAMILIES) {
      const members = Object.entries(dependencies(manifest)).filter(([dependency]) => family.test(dependency));
      if (new Set(members.map(([, version]) => version)).size > 1) {
        problems.push(
          `${name}/package.json: ${members.map(([dependency, version]) => `${dependency}@${version}`).join("、")}。同じ一族の依存は同じ版で上げる`,
        );
      }
    }
  }
  return problems;
};

const readWorkspace = (root, name) => {
  const nodeVersionPath = join(root, name, ".node-version");
  return {
    name,
    packages: readWorkspacePackages(root, name),
    node: existsSync(nodeVersionPath) ? readFileSync(nodeVersionPath, "utf8").trim() : undefined,
  };
};

const dependencies = (manifest) => ({ ...manifest.dependencies, ...manifest.devDependencies, ...manifest.optionalDependencies });

module.exports = {
  name: "server と site と eating-out-server で、2つ以上にある依存と Node・pnpm の版がそろっているか",
  check,
};

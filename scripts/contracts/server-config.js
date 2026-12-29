"use strict";

const { readdirSync, readFileSync, statSync } = require("node:fs");
const { join } = require("node:path");

const BINDING_KEYS = {
  durable_objects: (value) => (value?.bindings ?? []).map((binding) => binding.name),
  d1_databases: (value) => (value ?? []).map((binding) => binding.binding),
  r2_buckets: (value) => (value ?? []).map((binding) => binding.binding),
  kv_namespaces: (value) => (value ?? []).map((binding) => binding.binding),
  services: (value) => (value ?? []).map((binding) => binding.binding),
  ratelimits: (value) => (value ?? []).map((binding) => binding.name),
  queues: (value) => (value?.producers ?? []).map((binding) => binding.binding),
  ai: (value) => (value === undefined ? [] : [value.binding]),
  exports: (value) => Object.keys(value ?? {}),
};
const ENHANCED_ERROR_SERIALIZATION_DATE = "2026-04-21";

const check = (root) => {
  const server = join(root, "server");
  const config = parseJsoncKeepingSlashesInStrings(read(server, "wrangler.jsonc"));
  return [
    ...checkWrangler(config, read(server, "vitest.config.ts")),
    ...checkPackage(JSON.parse(read(server, "package.json"))),
    ...checkOperationIds(JSON.parse(read(server, "openapi.json"))),
    ...checkDurableObjectsWrapped(config, sourceFiles(join(server, "src")).map((file) => readFileSync(file, "utf8"))),
    ...checkTableDesignInMigrations(sqlFiles(server, "durable-object-migrations"), sqlFiles(server, "d1-migrations")),
  ];
};

const read = (server, name) => readFileSync(join(server, name), "utf8");

const checkWrangler = (config, vitestConfig) => {
  const problems = [];
  const environments = Object.entries(config.env ?? {});
  for (const [name, environment] of environments) {
    for (const [key, namesOf] of Object.entries(BINDING_KEYS)) {
      const top = namesOf(config[key]).sort().join(", ");
      const own = namesOf(environment[key]).sort().join(", ");
      if (top !== own) {
        problems.push(
          `server/wrangler.jsonc: ${key} のつなぎが、上の階層（${top || "なし"}）と env.${name}（${own || "なし"}）で違う。つなぎは環境に受け継がれないので、足すときは両方に書く`,
        );
      }
    }
  }
  for (const [label, scope] of [["上の階層", config], ...environments.map(([name, environment]) => [`env.${name}`, environment])]) {
    const flags = scope.compatibility_flags ?? [];
    if (flags.includes("legacy_error_serialization")) {
      problems.push(
        `server/wrangler.jsonc: ${label} の compatibility_flags から legacy_error_serialization を外す。足すと Durable Object の RPC を越えたエラーの name が "Error" になり、独自のフィールドも消える（自分たちのエラーは name で見分ける）`,
      );
    }
  }
  if ((config.compatibility_date ?? "") < ENHANCED_ERROR_SERIALIZATION_DATE && !(config.compatibility_flags ?? []).includes("enhanced_error_serialization")) {
    problems.push(
      `server/wrangler.jsonc: compatibility_date を ${ENHANCED_ERROR_SERIALIZATION_DATE} 以降にする（それより前は enhanced_error_serialization が既定で効かず、Durable Object の RPC を越えたエラーの name と独自のフィールドが届かない）`,
    );
  }
  const topSecrets = config.secrets?.required ?? [];
  for (const secret of topSecrets) {
    if (!new RegExp(`\\b${secret}\\s*:`).test(vitestConfig)) {
      problems.push(
        `server/vitest.config.ts: 秘密の値 ${secret}（wrangler.jsonc の上の階層の secrets.required）のテストの値が無い。secrets に足す`,
      );
    }
  }
  for (const [name, environment] of environments) {
    for (const secret of environment.secrets?.required ?? []) {
      if (!topSecrets.includes(secret) && new RegExp(`\\b${secret}\\b`).test(vitestConfig)) {
        problems.push(
          `server/vitest.config.ts: env.${name} だけの秘密の値 ${secret} を書かない。テストは開発用の設定で動くので、使うテストの中で env に足す`,
        );
      }
    }
  }
  return problems;
};

const checkPackage = (manifest) =>
  ["dependencies", "devDependencies"].some((field) => manifest[field]?.["drizzle-kit"] !== undefined)
    ? ["server/package.json: drizzle-kit を外す。表は Drizzle で手で宣言し、移行は手書きの SQL で持つ（ADR-0021）"]
    : [];

const checkOperationIds = (document) =>
  Object.entries(document.paths ?? {}).flatMap(([path, operations]) =>
    Object.entries(operations)
      .filter(([method, operation]) => ["get", "put", "post", "delete", "patch"].includes(method) && !operation.operationId)
      .map(
        ([method]) =>
          `server/openapi.json: ${method.toUpperCase()} ${path} に operationId が無い。経路の定義に operationId を付ける（アプリで生成するクライアントのメソッドの名前になる）`,
      ),
  );

const checkDurableObjectsWrapped = (config, sources) =>
  [...new Set([config, ...Object.values(config.env ?? {})].flatMap((scope) => (scope.durable_objects?.bindings ?? []).map((binding) => binding.class_name)))]
    .filter((className) => !sources.some((source) => new RegExp(`export const ${className} = instrumentDurableObjectWithSentry\\(`).test(source)))
    .map(
      (className) =>
        `server/src: Durable Object のクラス ${className} を export const ${className} = instrumentDurableObjectWithSentry(createSentryOptions の設定, クラス) で包む。包まないと、アラームの例外が Sentry に届かない`,
    );

const sqlFiles = (server, dir) =>
  readdirSync(join(server, dir))
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => ({ path: `server/${dir}/${name}`, sql: readFileSync(join(server, dir, name), "utf8") }));

const checkTableDesignInMigrations = (durableObjectMigrations, d1Migrations) => {
  const problems = [];
  const withoutComments = (sql) => sql.replace(/--.*$/gm, "");
  for (const { path, sql } of [...durableObjectMigrations, ...d1Migrations]) {
    if (/\bCHECK\s*\(/i.test(withoutComments(sql))) {
      problems.push(`${path}: CHECK 制約を使わない。区分と値の範囲はアプリ（ドメイン層と text({ enum })）で確かめる。CHECK は値を足すたびに表を作り直す移行が要る`);
    }
    const sentinel = /\bDEFAULT\s+(''|-1\b|'N\/A')/i.exec(withoutComments(sql));
    if (sentinel) {
      problems.push(`${path}: ${sentinel[0]} のように値が無いことを既定値で表さず、NULL か表の分け方で表す。まだ入っていないのか、ユーザーが空や -1 を入れたのか区別できない`);
    }
  }
  for (const { path, sql } of durableObjectMigrations) {
    const body = withoutComments(sql);
    if (/\baccount_id\b/i.test(body)) {
      problems.push(`${path}: 記録の表にアカウントを指す列を置かない。記録の DB はアカウントごとに1つ（ADR-0012）で、1人分の記録だけが入る`);
    }
    const timestamp = /\b(created|updated)_at\b/i.exec(body);
    if (timestamp) {
      problems.push(`${path}: ${timestamp[0]} を一律に付けず、時刻の列はその列が記録する事実の名前（posted_at・read_at など）にする`);
    }
  }
  return problems;
};

const sourceFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });

const parseJsoncKeepingSlashesInStrings = (text) => {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      const end = /"(?:[^"\\]|\\.)*"/y;
      end.lastIndex = i;
      const match = end.exec(text);
      out += match[0];
      i += match[0].length - 1;
    } else if (char === "/" && text[i + 1] === "/") {
      while (i < text.length && text[i] !== "\n") i++;
      out += "\n";
    } else if (char === "/" && text[i + 1] === "*") {
      const close = text.indexOf("*/", i + 2);
      if (close === -1) throw new SyntaxError(`閉じていない /* が ${i} 文字目にある`);
      i = close + 1;
    } else {
      out += char;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, "$1"));
};

module.exports = {
  name: "wrangler.jsonc・vitest.config.ts・package.json と Durable Object の包み方",
  check,
  checkWrangler,
  checkPackage,
  checkOperationIds,
  checkTableDesignInMigrations,
  checkDurableObjectsWrapped,
  parseJsoncKeepingSlashesInStrings,
};

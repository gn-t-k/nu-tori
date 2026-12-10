import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

export default {
  meta: { name: "nu-tori" },
  rules: {
    "no-switch-statement": {
      create: (context) => ({
        SwitchStatement: (node) => {
          context.report({
            node,
            message:
              "switch は使わず、ts-pattern の match(...).exhaustive() で分ける。switch は場合を足したときの漏れが型エラーにならない",
          });
        },
      }),
    },
    "no-extends-error": {
      create: (context) => {
        const check = (node) => {
          if (node.superClass?.type === "Identifier" && node.superClass.name === "Error") {
            context.report({
              node: node.superClass,
              message:
                "エラーのクラスは Error を直に継がず、@praha/error-factory の ErrorFactory で作る（docs/agents/languages/typescript.md「失敗の扱い」）",
            });
          }
        };
        return { ClassDeclaration: check, ClassExpression: check };
      },
    },
    "error-factory-requires-name": {
      create: (context) => ({
        CallExpression: (node) => {
          if (node.callee.type !== "Identifier" || node.callee.name !== "ErrorFactory") {
            return;
          }
          const [options] = node.arguments;
          if (
            options !== undefined &&
            (options.type !== "ObjectExpression" ||
              options.properties.some(
                (property) =>
                  property.type === "SpreadElement" || propertyName(property) === "name",
              ))
          ) {
            return;
          }
          context.report({
            node,
            message:
              'ErrorFactory には name を渡す。省くと name の型が string になり、match の { name: "..." } で絞れない',
          });
        },
      }),
    },
    "no-setup-in-describe": {
      create: (context) => ({
        CallExpression: (node) => {
          if (!isDescribe(node.callee)) {
            return;
          }
          for (const statement of callbackStatements(node)) {
            if (
              statement.type === "VariableDeclaration" &&
              statement.declarations.some(
                (declarator) => declarator.init !== null && !isFunction(declarator.init),
              )
            ) {
              context.report({
                node: statement,
                message:
                  "入力と準備は、describe の直下で作らず、beforeEach で作る。describe の直下には、let の宣言と準備の補助の関数だけを置く（docs/agents/testing.md「テストの構造」）",
              });
            }
          }
        },
      }),
    },
    "no-mock-in-test": {
      create: (context) => ({
        CallExpression: (node) => {
          if (!isMock(node.callee)) {
            return;
          }
          for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
            if (ancestor.type === "CallExpression" && isTest(ancestor.callee)) {
              context.report({
                node,
                message:
                  "依存の差し替え（mockXxx・vi.spyOn）は、テストの本体で呼ばず、その条件の describe の beforeEach で呼ぶ（docs/agents/testing.md「テストの構造」、docs/agents/languages/typescript.md「依存の差し替え」）",
              });
              return;
            }
          }
        },
      }),
    },
    "no-object-in-test": {
      create: (context) => ({
        CallExpression: (node) => {
          if (!isTest(node.callee)) {
            return;
          }
          for (const statement of callbackStatements(node)) {
            if (
              statement.type === "VariableDeclaration" &&
              statement.declarations.some(
                (declarator) => withoutTypeAssertion(declarator.init)?.type === "ObjectExpression",
              )
            ) {
              context.report({
                node: statement,
                message:
                  "入力と準備のオブジェクトは、テストの本体に置かず、その条件の describe の beforeEach で作る。テストの本体は、振る舞いの実行と検証だけにする（docs/agents/testing.md「テストの構造」）",
              });
            }
          }
        },
      }),
    },
    "test-title-ends-with-koto": {
      create: (context) => ({
        CallExpression: (node) => {
          if (!isTest(node.callee)) {
            return;
          }
          const title = titleText(node.arguments[0]);
          if (title !== undefined && !/こと(（[^）]*）)?$/u.test(title)) {
            context.report({
              node: node.arguments[0],
              message:
                "テストの名前は「〜こと」の形で、確かめる振る舞いを書く。条件は describe の名前に書くので、並べると振る舞いの一覧として読める。後ろに「（…）」の補足を付けてよい",
            });
          }
        },
      }),
    },
    "japanese-describe-title": {
      create: (context) => ({
        CallExpression: (node) => {
          if (!isDescribe(node.callee)) {
            return;
          }
          const title = titleText(node.arguments[0]);
          if (title !== undefined && !japaneseText.test(title)) {
            context.report({
              node: node.arguments[0],
              message: "まとまりの名前は日本語で書く（docs/agents/testing.md「テストの構造」）",
            });
          }
        },
      }),
    },
    "filename-matches-export": {
      create: (context) => ({
        Program: (node) => {
          const names = localExportNames(node);
          if (names.length === 0) {
            return;
          }
          const fileName = context.filename.split("/").at(-1).split(".")[0];
          if (names.some((name) => sameWords(name, fileName))) {
            return;
          }
          context.report({
            node,
            message: `ファイル名「${fileName}」を、export する名前（${names.join("、")}）のどれかのケバブケースにする（compute-weight-trend.ts → computeWeightTrend）。ファイル名から、中で公開するものを引けるようにするため。1つのファイルから出すものの決まりは docs/agents/languages/typescript.md「ファイルと公開するもの」`,
          });
        },
      }),
    },
    "no-random-uuid": {
      create: (context) => ({
        MemberExpression: (node) => {
          if (
            node.object.type === "Identifier" &&
            node.object.name === "crypto" &&
            node.property.type === "Identifier" &&
            node.property.name === "randomUUID"
          ) {
            context.report({
              node,
              message:
                "DB と API に出す ID は src/domain/record-id の generateRecordId で振る。綴りを小文字の正規形にそろえる口を1つにするため（#362）",
            });
          }
        },
      }),
    },
    "import-through-index": {
      create: (context) => {
        const check = (source) => {
          if (
            source?.type !== "Literal" ||
            typeof source.value !== "string" ||
            !source.value.startsWith(".")
          ) {
            return;
          }
          const importer = path.dirname(context.filename);
          const target = resolveModule(path.resolve(importer, source.value));
          if (target === undefined) {
            return;
          }
          for (
            let directory = path.dirname(target);
            !isInside(importer, directory);
            directory = path.dirname(directory)
          ) {
            const index = resolveModule(path.join(directory, "index"));
            if (index !== undefined && reexportedModules(index).includes(target)) {
              context.report({
                node: source,
                message: `${relativeSpecifier(importer, directory)}/index.ts が再 export しているので、中のファイルを直に import せず ${relativeSpecifier(importer, directory)} から import する。要る名前を index.ts が出していなければ足す（docs/agents/languages/typescript.md「ファイルと公開するもの」）`,
              });
              return;
            }
          }
        };
        return {
          ImportDeclaration: (node) => check(node.source),
          ImportExpression: (node) => check(node.source),
          ExportNamedDeclaration: (node) => check(node.source),
          ExportAllDeclaration: (node) => check(node.source),
        };
      },
    },
    "no-wrapped-comment": {
      create: (context) => ({
        Program: () => {
          const comments = context.sourceCode
            .getAllComments()
            .filter(
              (comment) => comment.type === "Line" && isWholeLine(context.sourceCode, comment),
            );
          for (const [index, comment] of comments.entries()) {
            const next = comments[index + 1];
            if (
              next !== undefined &&
              next.loc.start.line === comment.loc.end.line + 1 &&
              /(、|を|が|は|に|で|へ|て|(?<!も)の)\s*$/u.test(comment.value) &&
              !/^\s*- /u.test(next.value)
            ) {
              context.report({
                node: comment,
                message:
                  "コメントの文を途中で折り返さず、1行で書く。改行は人が必要と思ったときに文の切れ目で入れる（docs/agents/coding-style.md「コードを説明する情報」）",
              });
            }
          }
        },
      }),
    },
    "no-parameterized-test": {
      create: (context) => ({
        MemberExpression: (node) => {
          if (!isParameterizedTest(node)) {
            return;
          }
          const table =
            node.parent.type === "CallExpression" && node.parent.callee === node
              ? node.parent.arguments[0]
              : undefined;
          if (
            table !== undefined &&
            isSharedTestCases(context.sourceCode.ast, rootIdentifier(table))
          ) {
            return;
          }
          context.report({
            node,
            message:
              "既定では、表で回すパラメータ化テスト（test・it・describe の .each・.for）にせず、条件を名前にした describe と個別の test をベタ書きする。読むときに表と本体を行き来せずに済み、テストを足すときは1つ足すだけになる。shared/*.test-cases.json を import して回すテストは通す。ほかに要るときは、理由を添えて抑止する（docs/agents/testing.md「テストの構造」）",
          });
        },
      }),
    },
    "no-otherwise": {
      create: (context) => ({
        CallExpression: (node) => {
          if (
            node.callee.type === "MemberExpression" &&
            node.callee.property.type === "Identifier" &&
            node.callee.property.name === "otherwise"
          ) {
            context.report({
              node: node.callee.property,
              message:
                "自分たちのユニオンは .otherwise() で残りをまとめず、すべての場合を .with で書いて .exhaustive() で閉じる。場合を足したときの漏れが型エラーになる。外から来る値（Apple の通知の種類の文字列など）を分けるときだけ、理由を添えて抑止する（docs/agents/languages/typescript.md「関数は処理の流れで分ける」）",
            });
          }
        },
      }),
    },
    "no-raw-sql": {
      create: (context) => ({
        CallExpression: (node) => {
          const callee = node.callee;
          if (callee.type !== "MemberExpression" || callee.property.type !== "Identifier") {
            return;
          }
          const object = callee.object;
          const isSqlRaw =
            callee.property.name === "raw" && object.type === "Identifier" && object.name === "sql";
          const isSqlExec =
            callee.property.name === "exec" &&
            object.type === "MemberExpression" &&
            object.property.type === "Identifier" &&
            object.property.name === "sql";
          const isPrepare =
            callee.property.name === "prepare" && d1BindingNames.has(receiverTrailingName(object));
          if (isSqlRaw || isSqlExec || isPrepare) {
            context.report({
              node,
              message: `置き場のクエリは Drizzle の宣言（text({ enum }) などの列）で書く。sql.raw()・storage.sql.exec()・D1 の prepare() で自分で組んだ SQL は、宣言とのずれを型で止められない。列を渡す sql\`...\` のテンプレートはよい。移行を当てる口とテストの道具（testing/）では使ってよい。D1 は wrangler.jsonc のつなぎの名前（${[...d1BindingNames].join("・")}）で呼ぶ prepare() だけを見分け、別の名前に入れた D1 の prepare() は見分けない`,
            });
          }
        },
      }),
    },
    "no-instanceof-own-class": {
      create: (context) => ({
        BinaryExpression: (node) => {
          if (node.operator !== "instanceof") {
            return;
          }
          const name = rootIdentifier(node.right)?.name;
          if (name !== undefined && ownNames(context.sourceCode.ast).has(name)) {
            context.report({
              node: node.right,
              message:
                '自分たちのエラーは instanceof でなく name で見分ける（match の { name: "..." } など）。Durable Object の RPC を越えたエラーには name・独自のフィールド・cause は届くが、instanceof は効かない。グローバル（Error など）とパッケージのクラスは instanceof で見分けてよい',
            });
          }
        },
      }),
    },
    "mock-export-name": {
      create: (context) => ({
        Program: (node) => {
          for (const name of localExportNames(node)) {
            if (!/^mock[A-Z]\w*(Ok|Error)$/u.test(name)) {
              context.report({
                node,
                message: `mock のファイルが export する「${name}」を、成功の差し替えなら mockXxxOk、失敗の差し替えなら mockXxxError の名前にする。使う側で、どちらの条件を作るかが名前から読めるようにするため（docs/agents/languages/typescript.md「依存の差し替え」）`,
              });
            }
          }
        },
      }),
    },
    "no-wording-in-test": {
      create: (context) => {
        const check = (node, text) => {
          if (japaneseText.test(text) && !isTitleOfTest(node) && !isInsideSetup(node)) {
            context.report({
              node,
              message:
                "文言はテストで照らさず、書き出したページを開いて見る。テストは状態・ヘッダー・Cookie・リンクと目印の id を見る（site/AGENTS.md「確かめる」）",
            });
          }
        };
        return {
          Literal: (node) => {
            if (typeof node.value === "string") {
              check(node, node.value);
            }
          },
          TemplateLiteral: (node) =>
            check(node, node.quasis.map((quasi) => quasi.value.cooked).join("")),
        };
      },
    },
  },
};

const d1BindingNames = new Set(
  [
    ...readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8").matchAll(
      /"d1_databases"\s*:\s*\[([^\]]*)\]/gu,
    ),
  ].flatMap((block) =>
    [...block[1].matchAll(/"binding"\s*:\s*"(\w+)"/gu)].map((match) => match[1]),
  ),
);
if (d1BindingNames.size === 0) {
  throw new Error("server/wrangler.jsonc の d1_databases から binding を読めない");
}

const receiverTrailingName = (node) =>
  node.type === "Identifier"
    ? node.name
    : node.type === "MemberExpression" && node.property.type === "Identifier"
      ? node.property.name
      : undefined;

const isFunction = (node) =>
  node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression";

const isDescribe = (callee) => isPlainCallOf(callee, ["describe"]);

const isTest = (callee) => isPlainCallOf(callee, ["test", "it"]);

const isPlainCallOf = (callee, names) =>
  (callee.type === "Identifier" && names.includes(callee.name)) ||
  (callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    names.includes(callee.object.name) &&
    callee.property.type === "Identifier" &&
    !["each", "for"].includes(callee.property.name));

const isParameterizedTest = (node) =>
  ["test", "it", "describe"].includes(rootIdentifier(node.object)?.name) &&
  node.property.type === "Identifier" &&
  ["each", "for"].includes(node.property.name);

const rootIdentifier = (node) => {
  if (node === undefined || node === null) {
    return undefined;
  }
  if (node.type === "Identifier") {
    return node;
  }
  if (node.type === "MemberExpression") {
    return rootIdentifier(node.object);
  }
  if (node.type === "CallExpression") {
    return rootIdentifier(node.callee);
  }
  return node.type === "TSAsExpression" || node.type === "TSSatisfiesExpression"
    ? rootIdentifier(node.expression)
    : undefined;
};

const importedNames = (program, isSource) =>
  new Set(
    program.body
      .filter(
        (statement) =>
          statement.type === "ImportDeclaration" &&
          typeof statement.source.value === "string" &&
          isSource(statement.source.value),
      )
      .flatMap((statement) => statement.specifiers.map((specifier) => specifier.local.name)),
  );

const isSharedTestCases = (program, identifier) =>
  identifier !== undefined &&
  importedNames(program, (source) => source.endsWith(".test-cases.json")).has(identifier.name);

const ownNames = (program) => {
  const names = importedNames(program, (source) => source.startsWith("."));
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration"
        ? statement.declaration
        : statement;
    if (declaration?.type === "ClassDeclaration" && declaration.id !== null) {
      names.add(declaration.id.name);
    }
    if (declaration?.type === "VariableDeclaration") {
      for (const declarator of declaration.declarations) {
        if (declarator.init?.type === "ClassExpression" && declarator.id.type === "Identifier") {
          names.add(declarator.id.name);
        }
      }
    }
  }
  return names;
};

const callbackStatements = (node) => {
  const callback = node.arguments.at(-1);
  if (callback === undefined || !isFunction(callback) || callback.body.type !== "BlockStatement") {
    return [];
  }
  return callback.body.body;
};

const withoutTypeAssertion = (node) =>
  node?.type === "TSAsExpression" || node?.type === "TSSatisfiesExpression"
    ? withoutTypeAssertion(node.expression)
    : node;

const isMock = (callee) =>
  (callee.type === "Identifier" && /^mock[A-Z]/u.test(callee.name)) ||
  (callee.type === "MemberExpression" &&
    callee.object.type === "Identifier" &&
    callee.object.name === "vi" &&
    callee.property.type === "Identifier" &&
    callee.property.name === "spyOn");

const titleText = (node) => {
  if (node?.type === "Literal" && typeof node.value === "string") {
    return node.value;
  }
  if (node?.type === "TemplateLiteral") {
    return node.quasis.map((quasi) => quasi.value.cooked).join("");
  }
  return undefined;
};

const localExportNames = (program) =>
  program.body
    .filter((statement) => statement.type === "ExportNamedDeclaration" && statement.source === null)
    .flatMap((statement) =>
      statement.declaration === null
        ? statement.specifiers.map((specifier) => moduleExportName(specifier.exported))
        : declaredNames(statement.declaration),
    )
    .filter((name) => name !== "default");

const declaredNames = (declaration) =>
  declaration.type === "VariableDeclaration"
    ? declaration.declarations.flatMap((declarator) =>
        declarator.id.type === "Identifier" ? [declarator.id.name] : [],
      )
    : declaration.id?.type === "Identifier"
      ? [declaration.id.name]
      : [];

const propertyName = (property) =>
  property.computed
    ? undefined
    : property.key.type === "Identifier"
      ? property.key.name
      : property.key.value;

const moduleExportName = (node) => (node.type === "Identifier" ? node.name : node.value);

const sameWords = (name, fileName) =>
  name.toLowerCase() === fileName.replaceAll("-", "").toLowerCase();

const japaneseText = /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u;

const isTitleOfTest = (node) =>
  node.parent?.type === "CallExpression" &&
  node.parent.arguments[0] === node &&
  (isDescribe(node.parent.callee) || isTest(node.parent.callee));

// beforeEach・beforeAll で作るのは、照らす文言でなく、テストに渡す入力
const isInsideSetup = (node) =>
  node.parent !== undefined &&
  node.parent !== null &&
  ((node.parent.type === "CallExpression" &&
    isPlainCallOf(node.parent.callee, ["beforeEach", "beforeAll"])) ||
    isInsideSetup(node.parent));

const isWholeLine = (sourceCode, comment) =>
  sourceCode.lines[comment.loc.start.line - 1].slice(0, comment.loc.start.column).trim() === "";

const resolveModule = (specifierPath) =>
  [
    specifierPath,
    `${specifierPath}.ts`,
    `${specifierPath}.tsx`,
    path.join(specifierPath, "index.ts"),
    path.join(specifierPath, "index.tsx"),
  ].find((candidate) => existsSync(candidate) && statSync(candidate).isFile());

const isInside = (directory, ancestor) => !path.relative(ancestor, directory).startsWith("..");

const relativeSpecifier = (from, to) => {
  const relative = path.relative(from, to);
  return relative.startsWith(".") ? relative : `./${relative}`;
};

const reexportedModulesByIndex = new Map();

const reexportedModules = (index) => {
  const { mtimeMs } = statSync(index);
  const cached = reexportedModulesByIndex.get(index);
  if (cached?.mtimeMs === mtimeMs) {
    return cached.modules;
  }
  const specifiers = [
    ...readFileSync(index, "utf8").matchAll(/^export\b[^;]*?\bfrom\s*["'](\.{1,2}\/[^"']+)["']/gmu),
  ].map((match) => match[1]);
  const modules = specifiers.map((specifier) =>
    resolveModule(path.resolve(path.dirname(index), specifier)),
  );
  reexportedModulesByIndex.set(index, { mtimeMs, modules });
  return modules;
};

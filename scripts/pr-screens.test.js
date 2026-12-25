"use strict";

const assert = require("node:assert/strict");
const { execFileSync, spawnSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { describe, it, before, after } = require("node:test");
const { decodePng, encodePng } = require("./png.js");

const HEAD = "a".repeat(40);
const BASE = "b".repeat(40);
const LAUNCH = "LaunchUITests/test_起動すること()";
const WIDTH = 200;
const HEIGHT = 600;

const screen = (...boxes) => {
  const pixels = Buffer.alloc(WIDTH * HEIGHT * 3, 245);
  for (const { x, y, width, height, gray } of boxes) {
    for (let row = y; row < y + height; row += 1) pixels.fill(gray, (row * WIDTH + x) * 3, (row * WIDTH + x + width) * 3);
  }
  return encodePng({ width: WIDTH, height: HEIGHT, pixels });
};
const button = { x: 40, y: 400, width: 80, height: 40, gray: 60 };
const movedButton = { ...button, y: 460 };
const caret = { x: 20, y: 300, width: 6, height: 81, gray: 60 };
const clock = { x: 10, y: 20, width: 100, height: 100, gray: 0 };
const blurNoise = { x: 0, y: 200, width: WIDTH, height: 300, gray: 240 };

const openPull = (pull = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "pr-screens-"));
  const git = (...args) => execFileSync("git", args, { cwd: join(dir, "work"), encoding: "utf8" }).trim();
  mkdirSync(join(dir, "work"));
  copyFileSync(join(__dirname, "testing/gh-pull-body"), join(dir, "gh"));
  execFileSync("git", ["init", "--quiet", "--bare", join(dir, "remote")]);
  git("init", "--quiet");
  git("remote", "add", "origin", join(dir, "remote"));
  const state = join(dir, "pull.json");
  const readPull = () => JSON.parse(readFileSync(state, "utf8"));
  const changePull = (fields) => writeFileSync(state, JSON.stringify({ ...readPull(), ...fields }));
  writeFileSync(state, JSON.stringify({ head: HEAD, body: null, ...pull }));

  const run = (args, env = {}) =>
    spawnSync(join(__dirname, "pr-screens"), args, {
      cwd: join(dir, "work"),
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        FAKE_PULL: state,
        GITHUB_REPOSITORY: "gn-t-k/nu-tori",
        GITHUB_SERVER_URL: "https://github.com",
        GITHUB_RUN_ID: "77",
        PR_NUMBER: "12",
        HEAD_SHA: HEAD,
        BASE_SHA: BASE,
        ...env,
      },
    });
  const writeSide = (name, side) => {
    const folder = join(dir, name);
    rmSync(folder, { recursive: true, force: true });
    if (side === null) return folder;
    mkdirSync(join(folder, "attachments"), { recursive: true });
    const manifest = side.shots.map(({ test = LAUNCH, name: shotName, image }, index) => {
      writeFileSync(join(folder, `attachments/${index}.png`), image);
      const suggestedHumanReadableName = `${shotName}_0_${randomUUID().toUpperCase()}.png`;
      return { testIdentifier: test, attachments: [{ exportedFileName: `${index}.png`, suggestedHumanReadableName }] };
    });
    writeFileSync(join(folder, "attachments/manifest.json"), JSON.stringify(manifest));
    const testFailures = (side.failedTests ?? []).map((testIdentifierString) => ({ testIdentifierString }));
    writeFileSync(join(folder, "summary.json"), JSON.stringify({ testFailures }));
    return folder;
  };
  const publish = (sides, env) => run(["publish", writeSide("before", sides.before), writeSide("after", sides.after)], env);
  const publishedImages = () => {
    const refs = git("ls-remote", "origin", "refs/pr-screens/12");
    return refs === "" ? null : { commit: refs.split("\t")[0] };
  };
  const readImage = (url) => {
    const [, commit, file] = /^https:\/\/raw\.githubusercontent\.com\/gn-t-k\/nu-tori\/([0-9a-f]{40})\/(.+)$/.exec(url);
    return decodePng(execFileSync("git", ["-C", join(dir, "remote"), "show", `${commit}:${file}`]));
  };
  const close = () => rmSync(dir, { recursive: true, force: true });
  return { run, publish, readPull, changePull, publishedImages, readImage, close };
};

const sectionOf = (pull) => pull.readPull().body;
const imageUrls = (body) => [...body.matchAll(/<img src="([^"]+)"/g)].map((match) => match[1]);
const grayAt = (image, x, y) => image.pixels[(y * image.width + x) * 3];

const describePublished = (title, { sides, env }, check) =>
  describe(title, () => {
    const context = {};
    before(() => {
      context.pull = openPull();
      context.result = context.pull.publish(sides, env);
      assert.equal(context.result.status, 0, context.result.stderr);
      context.section = sectionOf(context.pull);
    });
    after(() => context.pull.close());
    check(context);
  });

describe("撮った画面を比べて PR の本文に載せること", () => {
  describePublished(
    "見た目が変わった画面があるとき",
    {
      sides: {
        before: { shots: [{ name: "起動した画面", image: screen(button) }, { name: "変わらない画面", image: screen() }] },
        after: { shots: [{ name: "起動した画面", image: screen(movedButton) }, { name: "変わらない画面", image: screen() }] },
      },
    },
    (context) => {
      it("変わった画面だけを載せること", () => {
        assert.match(context.section, /\*\*変わった画面 1\*\*/);
        assert.match(context.section, /\*\*起動した画面\*\*（LaunchUITests）/);
        assert.doesNotMatch(context.section, /変わらない画面/);
      });

      it("左に変更前、右に変更後を並べた画像を載せること", () => {
        const image = context.pull.readImage(imageUrls(context.section)[0]);
        const right = image.width - WIDTH / 2;
        assert.deepEqual([grayAt(image, 30, 210), grayAt(image, 30, 240)], [60, 245]);
        assert.deepEqual([grayAt(image, right + 30, 210), grayAt(image, right + 30, 240)], [245, 60]);
      });

      it("撮った画面の数を書くこと", () => {
        assert.match(context.section, /撮ったのは 2 画面/);
      });
    },
  );

  describePublished(
    "見た目が変わった画面が無いとき",
    { sides: { before: { shots: [{ name: "a", image: screen(button) }] }, after: { shots: [{ name: "a", image: screen(button) }] } } },
    (context) => {
      it("差が無いと書き、画像を置かないこと", () => {
        assert.match(context.section, /撮った画面に見た目の差なし/);
        assert.equal(context.pull.publishedImages(), null);
      });
    },
  );

  for (const [title, box] of Object.entries({
    カーソルの点滅: caret,
    ぼかしの誤差: blurNoise,
    状態の表示の時刻: clock,
  })) {
    describePublished(
      `${title}だけが違うとき`,
      { sides: { before: { shots: [{ name: "a", image: screen() }] }, after: { shots: [{ name: "a", image: screen(box) }] } } },
      (context) => {
        it("差とみなさないこと", () => {
          assert.match(context.section, /撮った画面に見た目の差なし/);
        });
      },
    );
  }

  describePublished(
    "片側にだけある画面があるとき",
    {
      sides: {
        before: { shots: [{ name: "同じ", image: screen() }, { name: "古い画面", image: screen(button) }] },
        after: { shots: [{ name: "同じ", image: screen() }, { name: "足した画面", image: screen(button) }] },
      },
    },
    (context) => {
      it("新しい画面と消えた画面に分けて載せること", () => {
        assert.match(context.section, /\*\*新しい画面 1、消えた画面 1\*\*/);
        assert.match(context.section, /### 新しい画面[^#]+\*\*足した画面\*\*/);
        assert.match(context.section, /### 消えた画面[^#]+\*\*古い画面\*\*/);
      });
    },
  );

  describePublished(
    "変更前のテストが途中で落ちて、画面が欠けたとき",
    {
      sides: {
        before: { shots: [{ name: "1", image: screen() }], failedTests: [LAUNCH] },
        after: { shots: [{ name: "1", image: screen() }, { name: "2", image: screen(button) }] },
      },
    },
    (context) => {
      it("新しい画面とせず、変更前を撮れなかった画面とすること", () => {
        assert.match(context.section, /\*\*変更前を撮れなかった画面 1\*\*/);
      });

      it("落ちたテストの名前を書くこと", () => {
        assert.match(context.section, /変更前で落ちた UI テスト[^\n]*LaunchUITests\/test&#95;起動すること/);
      });
    },
  );

  describePublished(
    "変更前が丸ごと撮れなかったとき",
    { sides: { before: null, after: { shots: [{ name: "a", image: screen(button) }] } } },
    (context) => {
      it("変更後の画面を、比べていないと書いて載せること", () => {
        assert.match(context.section, /\*\*変更前を撮れなかった画面 1\*\*/);
        assert.match(context.section, /変更前は1画面も撮れなかった/);
        assert.equal(imageUrls(context.section).length, 1);
      });
    },
  );

  describePublished(
    "変更後が丸ごと撮れなかったとき",
    { sides: { before: { shots: [{ name: "a", image: screen() }] }, after: null } },
    (context) => {
      it("撮れなかったことと、回のリンクを書くこと", () => {
        assert.match(context.section, /スクリーンショットを撮れなかった/);
        assert.match(context.section, /https:\/\/github\.com\/gn-t-k\/nu-tori\/actions\/runs\/77/);
        assert.doesNotMatch(context.section, /差なし/);
      });
    },
  );

  describePublished(
    "変わった画面が多く、撮らなかった UI テストもあるとき",
    {
      sides: {
        before: { shots: ["1", "2", "3", "4", "5"].map((name) => ({ name, image: screen(button) })) },
        after: { shots: ["1", "2", "3", "4", "5"].map((name) => ({ name, image: screen(movedButton) })) },
      },
      env: { OMITTED_CLASSES: "YUITests ZUITests" },
    },
    (context) => {
      it("4 画面めからはたたむこと", () => {
        const [open, folded] = context.section.split("<details><summary>ほか 2 画面</summary>");
        assert.deepEqual([imageUrls(open).length, imageUrls(folded).length], [3, 2]);
      });

      it("撮らなかった UI テストの名前を書くこと", () => {
        assert.match(context.section, /撮っていない: YUITests、ZUITests/);
      });
    },
  );
});

describe("本文の節を1つに保ち、ほかの所に触らないこと", () => {
  const sides = { before: { shots: [{ name: "a", image: screen(button) }] }, after: { shots: [{ name: "a", image: screen(movedButton) }] } };
  const written = "## Summary\n\n費用は $& と $1 のまま";
  const countSections = (pull) => sectionOf(pull).split("<!-- pr-screens -->").length - 1;

  describe("撮り始めたとき", () => {
    let pull;
    before(() => {
      pull = openPull({ body: written });
      pull.run(["announce"]);
    });
    after(() => pull.close());

    it("書いてあった本文のうしろに、撮影中の節を足すこと", () => {
      assert.ok(sectionOf(pull).startsWith(`${written}\n\n<!-- pr-screens -->`));
      assert.match(sectionOf(pull), /スクショ撮影中…/);
    });
  });

  describe("節の前とうしろに本文があるとき", () => {
    let pull;
    before(() => {
      pull = openPull({ body: `${written}\n\n<!-- pr-screens -->\n古い節\n<!-- /pr-screens -->\n\n## 確かめ` });
      pull.publish(sides);
    });
    after(() => pull.close());

    it("節だけを差し替えること", () => {
      assert.ok(sectionOf(pull).startsWith(`${written}\n\n<!-- pr-screens -->`));
      assert.ok(sectionOf(pull).endsWith("<!-- /pr-screens -->\n\n## 確かめ"));
      assert.doesNotMatch(sectionOf(pull), /古い節/);
    });
  });

  describe("撮っているあいだに、本文が節ごと書き直されたとき", () => {
    let pull;
    before(() => {
      pull = openPull({ body: written });
      pull.run(["announce"]);
      pull.changePull({ body: "書き直した本文" });
      pull.publish(sides);
    });
    after(() => pull.close());

    it("書き直した本文を残して、節を足し直すこと", () => {
      assert.ok(sectionOf(pull).startsWith("書き直した本文\n\n<!-- pr-screens -->"));
      assert.match(sectionOf(pull), /変わった画面 1/);
    });
  });

  describe("どの段も2回ずつ走ったとき", () => {
    let pull;
    before(() => {
      pull = openPull({ body: written });
      pull.run(["announce"]);
      pull.run(["announce"]);
      pull.publish(sides);
      pull.publish(sides);
    });
    after(() => pull.close());

    it("1つの節が、いま置いてある画像を指すこと", () => {
      assert.equal(countSections(pull), 1);
      assert.match(sectionOf(pull), /変わった画面 1/);
      assert.ok(imageUrls(sectionOf(pull))[0].includes(pull.publishedImages().commit));
    });
  });

  describe("画像を置いたあと、本文を書けずに止まったとき", () => {
    let pull;
    let interrupted;
    let afterGivingUp;
    before(() => {
      pull = openPull();
      pull.run(["announce"]);
      pull.changePull({ refusesWrites: true });
      interrupted = pull.publish(sides);
      pull.changePull({ refusesWrites: false });
      pull.run(["give-up"]);
      afterGivingUp = sectionOf(pull);
      pull.publish(sides);
    });
    after(() => pull.close());

    it("落ちて、give-up で撮れなかったことに変わること", () => {
      assert.equal(interrupted.status, 1);
      assert.match(afterGivingUp, /スクリーンショットを撮れなかった/);
    });

    it("走らせ直すと、同じ節が結果になること", () => {
      assert.equal(countSections(pull), 1);
      assert.match(sectionOf(pull), /変わった画面 1/);
    });
  });

  describe("撮っているあいだに PR の先頭が進んだとき", () => {
    let pull;
    let results;
    before(() => {
      pull = openPull();
      pull.run(["announce"]);
      pull.changePull({ head: "c".repeat(40) });
      results = [pull.publish(sides), pull.run(["give-up"])];
    });
    after(() => pull.close());

    it("本文も画像も書かずに、0 で終わること", () => {
      assert.deepEqual(results.map(({ status }) => status), [0, 0]);
      assert.match(sectionOf(pull), /スクショ撮影中…/);
      assert.equal(pull.publishedImages(), null);
    });
  });
});

describe("撮る UI テストを選ぶこと", () => {
  const pick = (lines) => spawnSync(join(__dirname, "pr-screens"), ["classes"], { input: `${lines.join("\n")}\n`, encoding: "utf8" }).stdout;

  it("足したクラスは変更後だけ、消したクラスは変更前だけ、直したクラスは両方で撮ること", () => {
    const changes = ["A\tios/NuToriUITests/AddUITests.swift", "D\tios/NuToriUITests/DropUITests.swift", "M\tios/NuToriUITests/EditUITests.swift"];
    assert.equal(pick(changes), "before=DropUITests EditUITests\nafter=AddUITests EditUITests\nomitted=\n");
  });

  it("実機でだけ回すクラスと、クラスでないファイルは選ばないこと", () => {
    const changes = ["M\tios/NuToriUITests/HealthOnDeviceUITests.swift", "M\tios/NuToriUITests/UITestNow.swift", "M\tios/NuTori/App.swift"];
    assert.equal(pick(changes), "before=\nafter=\nomitted=\n");
  });

  it("10 クラスを超えたぶんは、どちらでも撮らないこと", () => {
    const changes = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"].map((name) => `M\tios/NuToriUITests/${name}UITests.swift`);
    assert.match(pick(changes), /^omitted=KUITests$/m);
    assert.doesNotMatch(pick(changes), /^(before|after)=.*KUITests/m);
  });
});

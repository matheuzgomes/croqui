import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test, { after, before } from "node:test";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));
const sampleSpec = path.join(packageRoot, "fixtures", "sample-spec");
const LIMIT_BYTES = 50_000_000;

let dir: string;
let croqui: string;

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "croqui-bundle-"));
  croqui = path.join(dir, "croqui");
  const built = spawnSync(
    process.execPath,
    [path.join(packageRoot, "scripts/bundle.mjs"), croqui],
    { cwd: packageRoot, encoding: "utf8" },
  );
  assert.equal(built.status, 0, built.stderr);
});

after(() => fs.rm(dir, { recursive: true, force: true }));

async function filesOf(root: string) {
  const entries = await fs.readdir(root, {
    recursive: true,
    withFileTypes: true,
  });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name));
}

test("the whole package stays under 50 MB", async () => {
  const stats = await Promise.all(
    (await filesOf(croqui)).map((f) => fs.stat(f)),
  );
  const bytes = stats.reduce((sum, stat) => sum + stat.blocks * 512, 0);
  assert.ok(bytes < LIMIT_BYTES, `${bytes} bytes`);
});

test("it serves a document from outside the repository, with no install", async () => {
  const child = spawn(
    process.execPath,
    ["croqui/bin.js", "serve", sampleSpec],
    {
      cwd: dir,
    },
  );
  try {
    const [line] = (await once(child.stdout, "data")) as [Buffer];
    const url = /http:\/\/127\.0\.0\.1:\d+/.exec(String(line))?.[0];
    assert.ok(url !== undefined, String(line));
    const page = await (await fetch(url)).text();
    const script = /src="(\/assets\/[^"]+\.js)"/.exec(page)?.[1];
    assert.equal((await fetch(`${url}${script}`)).status, 200);
  } finally {
    child.kill();
  }
});

test("it shows referenced lines without TypeScript, and says what a symbol needs", async () => {
  await fs.writeFile(path.join(dir, "code.ts"), "one\ntwo\nthree\n");
  const child = spawn(
    process.execPath,
    ["croqui/bin.js", "serve", sampleSpec],
    {
      cwd: dir,
    },
  );
  try {
    const [line] = (await once(child.stdout, "data")) as [Buffer];
    const url = /http:\/\/127\.0\.0\.1:\d+/.exec(String(line))?.[0];
    const get = async (query: string) => {
      const response = await fetch(`${url}/__diffmap/${query}`);
      return {
        status: response.status,
        body: (await response.json()) as unknown,
      };
    };
    assert.deepEqual(await get("source?path=code.ts&start=2&end=3"), {
      status: 200,
      body: {
        definition: {
          path: "code.ts",
          contents: "one\ntwo\nthree\n",
          start: 2,
          end: 3,
        },
      },
    });
    const missing = {
      status: 400,
      body: {
        error:
          "Finding a symbol needs the typescript package, which this viewer does not include. Link to lines instead, such as path#L10-L20.",
      },
    };
    assert.deepEqual(await get("source?path=code.ts&symbol=Thing"), missing);
    assert.deepEqual(
      await get("definition?path=code.ts&line=1&column=0&text=one"),
      missing,
    );
  } finally {
    child.kill();
  }
});

test("its screens builder starts with no install", () => {
  const result = spawnSync(
    process.execPath,
    ["croqui/lib/screens/build.js", "missing/.product-doc"],
    {
      cwd: dir,
      encoding: "utf8",
      env: { ...process.env, PRODUCT_DOC_OUT: "out" },
    },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing\/\.product-doc\/stack\.json/);
});

test("no file can reach the original's sharing, telemetry or update hosts", async () => {
  const hosts =
    /posthog\.com|share\.productdoc\.dev|registry\.npmjs\.org|api\.github\.com|raw\.githubusercontent\.com/;
  const own = (await filesOf(croqui)).filter(
    (file) =>
      /\.(js|mjs|css|html)$/.test(file) && !file.includes("/node_modules/"),
  );
  const found: string[] = [];
  for (const file of own)
    if (hosts.test(await fs.readFile(file, "utf8")))
      found.push(path.relative(croqui, file));
  assert.deepEqual(found, []);
});

test("it carries the original's license and one notice per library", async () => {
  const license = await fs.readFile(path.join(croqui, "LICENSE"), "utf8");
  assert.match(license, /Copyright \(c\) 2026 Tanishq Kancharla/);
  const notices = await fs.readFile(
    path.join(croqui, "THIRD-PARTY.md"),
    "utf8",
  );
  for (const name of [
    "@pierre/diffs",
    "beautiful-mermaid",
    "md4x",
    "elkjs",
    "react",
    "@tanishqkancharla/maui",
    "esbuild",
    "storybook",
  ])
    assert.match(notices, new RegExp(`^## ${name} \\d`, "m"));
  const bare = notices
    .split(/^(?=## )/m)
    .filter((notice) => notice.includes("ships no license text"))
    .map((notice) => notice.split(" ")[1]);
  assert.deepEqual(bare, ["errore", "tuple-database"]);
  assert.match(notices, /^## elkjs .*\n\nLicense: EPL-2\.0\nSource: https:/m);
});

test("it never empties a folder that is not a package", async () => {
  const other = path.join(dir, "other");
  await fs.mkdir(other);
  await fs.writeFile(path.join(other, "work.txt"), "keep me");
  const result = spawnSync(
    process.execPath,
    [path.join(packageRoot, "scripts/bundle.mjs"), other],
    { cwd: packageRoot, encoding: "utf8" },
  );
  assert.equal(result.status, 1);
  assert.equal(
    await fs.readFile(path.join(other, "work.txt"), "utf8"),
    "keep me",
  );
});

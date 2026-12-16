import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";

const execFileAsync = promisify(execFile);
const srcDir = fileURLToPath(new URL(".", import.meta.url));
const packageRoot = path.resolve(srcDir, "..");
const cliPath = path.join(srcDir, "cli.ts");
// The published entry point: compiled JavaScript run by plain Node, with no TypeScript loader.
const binPath = path.join(packageRoot, "bin.js");

async function runCli(args: string[]) {
  try {
    const result = await execFileAsync(process.execPath, [binPath, ...args], {
      cwd: packageRoot,
      timeout: 20_000,
      maxBuffer: 1_000_000,
    });
    return { exitCode: 0, stdout: result.stdout, stderr: result.stderr };
  } catch (cause) {
    if (typeof cause !== "object" || !cause) throw cause;
    const exitCode =
      "code" in cause && typeof cause.code === "number"
        ? cause.code
        : undefined;
    const stdout =
      "stdout" in cause && typeof cause.stdout === "string" ? cause.stdout : "";
    const stderr =
      "stderr" in cause && typeof cause.stderr === "string" ? cause.stderr : "";
    return { exitCode, stdout, stderr };
  }
}

test("--version matches package.json", async () => {
  const pkg = JSON.parse(
    await fs.readFile(path.join(packageRoot, "package.json"), "utf8"),
  ) as { version: string };
  const source = await fs.readFile(cliPath, "utf8");
  assert.doesNotMatch(source, /version:\s*["'`]\d+\.\d+\.\d+/);
  const result = await runCli(["--version"]);
  assert.equal(result.exitCode, 0, result.stderr);
  const printed = `${result.stdout}${result.stderr}`.trim();
  assert.equal(printed, pkg.version);
});

test("help lists exactly serve, validate and list", async () => {
  const result = await runCli(["--help"]);
  assert.equal(result.exitCode, 0, result.stderr);
  const commands = [...result.stdout.matchAll(/^  croqui (\w+)/gm)].map(
    (match) => match[1],
  );
  assert.deepEqual(commands, ["serve", "validate", "list"]);
});

for (const command of ["share", "login", "update", "guide", "mcp"]) {
  test(`${command} is refused as an unknown command`, async () => {
    const result = await runCli([command]);
    assert.equal(result.exitCode, 1);
    assert.equal(result.stdout, "");
    assert.equal(
      result.stderr.split("\n")[0],
      `croqui: unknown command "${command}"`,
    );
  });
}

test("serve without a directory exits 1 and names what is missing", async () => {
  const result = await runCli(["serve"]);
  assert.equal(result.exitCode, 1);
  assert.equal(result.stderr.split("\n")[0], "croqui: serve needs a folder");
});

test("serve prints the URL it answers on, and list shows it until it stops", async () => {
  const spec = path.join(packageRoot, "fixtures", "sample-spec");
  const child = spawn(process.execPath, [
    binPath,
    "serve",
    spec,
    "--root",
    packageRoot,
  ]);
  try {
    const [chunk] = (await once(child.stdout, "data")) as [Buffer];
    const url = /^Serving .+ at (http:\/\/127\.0\.0\.1:\d+) \(\d+ pages?/.exec(
      String(chunk),
    )?.[1];
    assert.ok(url !== undefined, String(chunk));
    assert.equal((await fetch(url)).status, 200);
    const listed = await runCli(["list"]);
    assert.ok(listed.stdout.includes(`${url}  ${spec}`), listed.stdout);
    await fetch(`${url}/__diffmap/shutdown`, { method: "POST" });
    const [code] = (await once(child, "exit")) as [number];
    assert.equal(code, 0);
    assert.ok(!(await runCli(["list"])).stdout.includes(url));
  } finally {
    child.kill();
  }
});

test("validate checks specs without starting a server", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "diffmap-validate-"));
  const cover = path.join(dir, "README.md");
  try {
    await fs.writeFile(
      cover,
      "```ts\nsave(record);\nsave(record);\n// [!note L2 save] Second line.\n```\n",
    );
    const valid = await runCli(["validate", dir]);
    assert.equal(valid.exitCode, 0, valid.stderr);
    assert.equal(valid.stdout, "valid: true\npages: README.md\n");
    for (const [source, message] of [
      [
        "```ts\nsave(record);\n// [!note L2 save] Out of range.\n```\n",
        /outside the 1-line code fence/,
      ],
      ["```mermaid\nflwochart TD\n A --> B\n```\n", /Invalid mermaid header/],
      [
        '```services\nservice API\nstep "Send"\n  API -> Auth: hi\n```\n',
        /Unknown service Auth/,
      ],
    ] as const) {
      await fs.writeFile(cover, source);
      const invalid = await runCli(["validate", dir]);
      assert.equal(invalid.exitCode, 1, invalid.stdout + invalid.stderr);
      assert.match(invalid.stdout + invalid.stderr, message);
      // Every error names the page it came from.
      assert.match(invalid.stdout + invalid.stderr, /README\.md/);
    }

    // A spec is a directory; a Markdown file alone is not one.
    const file = await runCli(["validate", cover]);
    assert.equal(file.exitCode, 1);
    assert.match(
      file.stdout + file.stderr,
      /a document is a folder, not a file\. Pass the folder of this page/,
    );
    await fs.unlink(cover);
    const noCover = await runCli(["validate", dir]);
    assert.equal(noCover.exitCode, 1);
    assert.match(noCover.stdout + noCover.stderr, /no README\.md/);

    // Every page parses, and a failure names its page.
    await fs.writeFile(cover, "# Spec\n");
    await fs.writeFile(path.join(dir, "10-last.md"), "# Last\n");
    await fs.writeFile(
      path.join(dir, "2-broken.md"),
      "```mermaid\nflwochart TD\n A --> B\n```\n",
    );
    const broken = await runCli(["validate", dir]);
    assert.equal(broken.exitCode, 1);
    assert.match(broken.stdout + broken.stderr, /2-broken\.md/);
    await fs.writeFile(path.join(dir, "2-broken.md"), "# Fixed\n");
    const pages = await runCli(["validate", dir]);
    assert.equal(pages.exitCode, 0, pages.stderr);
    assert.equal(
      pages.stdout,
      "valid: true\npages: README.md, 2-broken.md, 10-last.md\n",
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("validate rejects references to code that does not exist", async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "croqui-refs-"));
  const dir = path.join(root, "design");
  const cover = path.join(dir, "README.md");
  const git = (...args: string[]) =>
    execFileAsync("git", args, {
      cwd: root,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: "t",
        GIT_AUTHOR_EMAIL: "t@example.com",
        GIT_COMMITTER_NAME: "t",
        GIT_COMMITTER_EMAIL: "t@example.com",
      },
    });
  try {
    await fs.mkdir(dir);
    await fs.writeFile(path.join(root, "total.py"), "one\ntwo\nthree\n");
    await git("init", "-q");
    await git("add", "total.py");
    await git("-c", "commit.gpgsign=false", "commit", "-qm", "first");
    const sha = (await git("rev-parse", "--short=7", "HEAD")).stdout.trim();

    await fs.writeFile(
      cover,
      `# Design\n\nSee [[total.py#L1-L3]] and [[${sha}:total.py#L2]].\n`,
    );
    const valid = await runCli(["validate", dir, "--root", root]);
    assert.equal(valid.exitCode, 0, valid.stderr);

    for (const [reference, message] of [
      ["[[missing.py]]", /README\.md: Could not read missing\.py/],
      ["[[total.py#L2-L99]]", /README\.md: Invalid line range for total\.py/],
      ["[[total.py#L4]]", /README\.md: Invalid line range for total\.py/],
      [`[[${sha}:total.py#L2-L99]]`, /README\.md: .*line 99 is past the end/],
      ["[[0000000:total.py]]", /README\.md: .*0000000/],
    ] as const) {
      await fs.writeFile(cover, `# Design\n\nSee ${reference}.\n`);
      const invalid = await runCli(["validate", dir, "--root", root]);
      assert.equal(invalid.exitCode, 1, `${reference}: ${invalid.stdout}`);
      assert.match(invalid.stderr, message);
    }
  } finally {
    await fs.rm(root, { recursive: true, force: true });
  }
});

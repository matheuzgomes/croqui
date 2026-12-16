import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import test from "node:test";

const packageRoot = fileURLToPath(new URL("../..", import.meta.url));
const builder = path.join(packageRoot, "lib/screens/build.js");

type Stack = Record<string, unknown>;

/** A repository with one spec whose preview shows Button, and the `.product-doc` folder setup writes. */
async function withRepo(
  stack: Stack,
  files: Record<string, string>,
  run: (repo: string, out: string) => Promise<void>,
) {
  const repo = await fs.mkdtemp(path.join(os.tmpdir(), "croqui-screens-"));
  const out = path.join(repo, "out");
  const all: Record<string, string> = {
    "package.json": "{}",
    "tsconfig.json":
      '{ // comment\n "compilerOptions": { "paths": { "@/*": ["./app/*"], } } }',
    "app/Button.tsx":
      'import "./button.css";\nexport const Button = () => <button className="buy">button-from-app</button>;\n',
    "app/button.css": ".buy { color: rebeccapurple; }\n",
    "docs/.product-doc/stack.json": JSON.stringify({
      repo,
      framework: "vite",
      nextCookies: false,
      ...stack,
    }),
    "docs/.product-doc/local/aliases.mjs": "export default [];\n",
    "docs/.product-doc/public/vendor/icons.css": ".icon {}\n",
    "docs/.product-doc/previews.html":
      '<!doctype html>\n<html>\n  <head>\n    <title>p</title>\n  </head>\n  <body>\n    <div id="root"></div>\n    <script type="module" src="./previews.tsx"></script>\n  </body>\n</html>\n',
    "docs/.product-doc/previews.tsx":
      'import { createRoot } from "react-dom/client";\nimport { setProjectAnnotations } from "@storybook/react";\nimport { PreviewRoute } from "product-doc/preview";\nsetProjectAnnotations([]);\nconst files = import.meta.glob("../**/*.preview.tsx");\ncreateRoot(document.getElementById("root")!).render(<PreviewRoute files={files} />);\n',
    "docs/buttons/media/Buy.preview.tsx":
      'import { expect } from "storybook/test";\nimport { Button } from "@/Button";\nexport default { component: Button };\nexport const Plain = { play: () => expect(1).toBe(1) };\n',
    ...files,
  };
  try {
    for (const [file, text] of Object.entries(all)) {
      await fs.mkdir(path.dirname(path.join(repo, file)), { recursive: true });
      await fs.writeFile(path.join(repo, file), text);
    }
    await fs.symlink(
      path.join(packageRoot, "node_modules"),
      path.join(repo, "node_modules"),
    );
    await run(repo, out);
  } finally {
    await fs.rm(repo, { recursive: true, force: true });
  }
}

function build(repo: string, out: string) {
  return spawnSync(process.execPath, [builder, "docs/.product-doc"], {
    cwd: repo,
    encoding: "utf8",
    env: { ...process.env, PRODUCT_DOC_OUT: out },
  });
}

async function assets(out: string, extension: string) {
  const names = await fs.readdir(path.join(out, "assets"));
  const texts = names
    .filter((name) => name.endsWith(extension))
    .map((name) => fs.readFile(path.join(out, "assets", name), "utf8"));
  return (await Promise.all(texts)).join("\n");
}

test("a preview is built with its component, its CSS and the public files", async () => {
  await withRepo({}, {}, async (repo, out) => {
    const result = build(repo, out);
    assert.equal(result.status, 0, result.stderr);
    const page = await fs.readFile(path.join(out, "previews.html"), "utf8");
    assert.match(page, /<script type="module" src="\.\/assets\/previews\.js">/);
    const script = await assets(out, ".js");
    assert.ok(script.includes("button-from-app"));
    assert.ok(script.includes("../buttons/media/Buy.preview.tsx"));
    const linked = [...page.matchAll(/href="\.\/(assets\/[^"]+\.css)"/g)];
    const styles = await Promise.all(
      linked.map(([, file]) => fs.readFile(path.join(out, file!), "utf8")),
    );
    assert.match(styles.join("\n"), /\.buy/);
    await fs.access(path.join(out, "vendor/icons.css"));
  });
});

test("the page links only stylesheets the build wrote", async () => {
  await withRepo(
    {},
    { "app/Button.tsx": "export const Button = () => <b>no-css</b>;\n" },
    async (repo, out) => {
      assert.equal(build(repo, out).status, 0);
      const page = await fs.readFile(path.join(out, "previews.html"), "utf8");
      const linked = [...page.matchAll(/href="\.\/(assets\/[^"]+)"/g)];
      for (const [, file] of linked) await fs.access(path.join(out, file!));
    },
  );
});

test("a local alias wins over the repository's @ alias", async () => {
  await withRepo(
    {},
    {
      "docs/.product-doc/local/aliases.mjs":
        'export default [{ find: /^@\\/Button$/, replacement: new URL("./Fake.tsx", import.meta.url).pathname }];\n',
      "docs/.product-doc/local/Fake.tsx":
        "export const Button = () => <b>button-from-stub</b>;\n",
    },
    async (repo, out) => {
      assert.equal(build(repo, out).status, 0);
      const script = await assets(out, ".js");
      assert.ok(script.includes("button-from-stub"));
      assert.ok(!script.includes("button-from-app"));
    },
  );
});

test("a Next server action is replaced by the stub that answers for it", async () => {
  await withRepo(
    { framework: "next" },
    {
      "app/actions.ts":
        '"use server";\nexport async function saveMember() { return "real-database-write"; }\n',
      "app/Button.tsx":
        'import { saveMember } from "@/actions";\nexport const Button = () => <button onClick={() => saveMember()}>save</button>;\n',
      "docs/.product-doc/stubs/server-actions.ts":
        "export const serverAction = (name: string, args: unknown[]) => [`stub:${name}`, args];\n",
    },
    async (repo, out) => {
      const result = build(repo, out);
      assert.equal(result.status, 0, result.stderr);
      const script = await assets(out, ".js");
      assert.ok(script.includes("saveMember"));
      assert.ok(!script.includes("real-database-write"));
    },
  );
});

test("a component that does not compile fails the build and names its file", async () => {
  await withRepo(
    {},
    { "app/Button.tsx": "export const Button = () => <button>;\n" },
    async (repo, out) => {
      const result = build(repo, out);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /app\/Button\.tsx/);
    },
  );
});

test("a folder reached through a symlink builds the same previews", async () => {
  await withRepo({}, {}, async (repo, out) => {
    const link = `${repo}-link`;
    await fs.symlink(repo, link);
    try {
      const result = spawnSync(
        process.execPath,
        [builder, path.join(link, "docs/.product-doc")],
        { cwd: repo, env: { ...process.env, PRODUCT_DOC_OUT: out } },
      );
      assert.equal(result.status, 0);
      assert.ok((await assets(out, ".js")).includes("button-from-app"));
    } finally {
      await fs.rm(link);
    }
  });
});

test("a missing page template fails the build and names the file", async () => {
  await withRepo({}, {}, async (repo, out) => {
    await fs.rm(path.join(repo, "docs/.product-doc/previews.html"));
    const result = build(repo, out);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /\.product-doc\/previews\.html/);
  });
});

test("--watch builds again when a component changes", async () => {
  await withRepo({}, {}, async (repo, out) => {
    const child = spawn(
      process.execPath,
      [builder, "docs/.product-doc", "--watch"],
      { cwd: repo, env: { ...process.env, PRODUCT_DOC_OUT: out } },
    );
    const until = async (text: string) => {
      for (let tries = 0; tries < 100; tries++) {
        if ((await assets(out, ".js").catch(() => "")).includes(text)) return;
        await delay(100);
      }
      assert.fail(`never built ${text}`);
    };
    try {
      await until("button-from-app");
      await fs.writeFile(
        path.join(repo, "app/Button.tsx"),
        "export const Button = () => <b>button-after-edit</b>;\n",
      );
      await until("button-after-edit");
    } finally {
      child.kill();
    }
  });
});

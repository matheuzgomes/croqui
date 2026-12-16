import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import type {
  BuildOptions,
  BuildResult,
  Loader,
  Message,
  Plugin,
  PluginBuild,
} from "esbuild";
import type { Stack } from "./css.js";
import { screensPlugin, type ScreensOptions } from "./plugin.js";

type Metafile = NonNullable<BuildResult["metafile"]>;

interface BuildArgs {
  here: string;
  watch: boolean;
}

const PACKAGE_ROOT: string = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const PREVIEW_CSS = "assets/previews.css";
const FILE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "avif",
  "svg",
  "ico",
  "woff",
  "woff2",
  "ttf",
  "eot",
  "otf",
  "mp4",
];
const FILE_LOADERS: Record<string, Loader> = Object.fromEntries(
  FILE_EXTENSIONS.map((extension: string): [string, Loader] => [
    `.${extension}`,
    "file",
  ]),
);
const DEFINE: Record<string, string> = {
  "process.env.NODE_ENV": '"production"',
  "process.env": "{}",
  "import.meta.env": JSON.stringify({
    MODE: "production",
    PROD: true,
    DEV: false,
    SSR: false,
    BASE_URL: "./",
  }),
};

function parseArgs(argv: string[]): BuildArgs {
  const dir = argv.find((arg: string): boolean => !arg.startsWith("--"));
  if (dir === undefined) {
    throw new Error("usage: build.js <.product-doc dir> [--watch]");
  }
  return { here: path.resolve(dir), watch: argv.includes("--watch") };
}

async function readText(file: string): Promise<string> {
  try {
    return await fs.readFile(file, "utf8");
  } catch {
    throw new Error(`cannot read ${file}`);
  }
}

async function readStack(file: string): Promise<Stack> {
  const text = await readText(file);
  let stack: Partial<Stack>;
  try {
    stack = JSON.parse(text) as Partial<Stack>;
  } catch {
    throw new Error(`${file} is not JSON`);
  }
  if (typeof stack.repo !== "string" || typeof stack.framework !== "string") {
    throw new Error(`${file} needs "repo" and "framework"`);
  }
  return stack as Stack;
}

async function isDirectory(dir: string): Promise<boolean> {
  const stat = await fs.stat(dir).catch((): undefined => undefined);
  return stat?.isDirectory() === true;
}

async function outputDir(): Promise<string> {
  const out = process.env.PRODUCT_DOC_OUT;
  if (!out) throw new Error("PRODUCT_DOC_OUT is not set");
  await fs.mkdir(out, { recursive: true });
  return path.resolve(out);
}

async function emptyDir(dir: string): Promise<void> {
  for (const name of await fs.readdir(dir)) {
    await fs.rm(path.join(dir, name), { recursive: true, force: true });
  }
}

async function copyPublic(here: string, out: string): Promise<void> {
  const source = path.join(here, "public");
  if (await isDirectory(source)) {
    await fs.cp(source, out, { recursive: true });
  }
}

function stylesheets(metafile: Metafile, out: string): string[] {
  const written = Object.keys(metafile.outputs)
    .filter((file: string): boolean => file.endsWith(".css"))
    .map((file: string): string => path.relative(out, path.resolve(file)));
  return written.includes(PREVIEW_CSS)
    ? [
        PREVIEW_CSS,
        ...written.filter((file: string): boolean => file !== PREVIEW_CSS),
      ]
    : written;
}

async function writePage(
  here: string,
  out: string,
  metafile: Metafile,
): Promise<void> {
  const template = await readText(path.join(here, "previews.html"));
  const links = stylesheets(metafile, out)
    .map((href: string): string => `<link rel="stylesheet" href="./${href}" />`)
    .join("\n");
  const page = template
    .replace("</head>", `${links}\n</head>`)
    .replace("./previews.tsx", "./assets/previews.js");
  await fs.writeFile(path.join(out, "previews.html"), page);
}

function formatError(error: Message): string {
  const location = error.location;
  return location
    ? `${location.file}:${location.line}: ${error.text}`
    : error.text;
}

async function report(
  result: BuildResult,
  here: string,
  out: string,
): Promise<void> {
  if (result.errors.length > 0) {
    for (const error of result.errors) console.error(formatError(error));
    return;
  }
  if (result.metafile) await writePage(here, out, result.metafile);
}

function reportPlugin(here: string, out: string): Plugin {
  return {
    name: "report",
    setup(build: PluginBuild): void {
      build.onEnd((result: BuildResult): Promise<void> =>
        report(result, here, out),
      );
    },
  };
}

async function buildOptions(
  options: ScreensOptions,
  out: string,
): Promise<BuildOptions> {
  return {
    entryPoints: { previews: path.join(options.here, "previews.tsx") },
    bundle: true,
    splitting: true,
    format: "esm",
    outdir: path.join(out, "assets"),
    jsx: "automatic",
    minify: true,
    metafile: true,
    logLevel: "silent",
    platform: "browser",
    mainFields: ["browser", "module", "main"],
    conditions: ["module", "production", "browser"],
    define: DEFINE,
    loader: FILE_LOADERS,
    plugins: [await screensPlugin(options), reportPlugin(options.here, out)],
  };
}

async function main(): Promise<void> {
  const { here: dir, watch } = parseArgs(process.argv.slice(2));
  const out = await outputDir();
  const stack = await readStack(path.join(dir, "stack.json"));
  // esbuild reports real paths, which the plugin compares with this one.
  const here = await fs.realpath(dir);
  await readText(path.join(here, "previews.html"));
  await emptyDir(out);
  await copyPublic(here, out);
  const options = await buildOptions(
    { here, packageRoot: PACKAGE_ROOT, stack },
    out,
  );
  if (watch) {
    const context = await esbuild.context(options);
    await context.watch();
    return;
  }
  await esbuild.build(options).catch((): void => {
    process.exitCode = 1;
  });
}

main().catch((error: unknown): void => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});

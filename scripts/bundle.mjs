import { existsSync } from "node:fs";
import {
  copyFile,
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

/**
 * @typedef {import("esbuild").Metafile} Metafile
 * @typedef {import("esbuild").Plugin} Plugin
 * @typedef {{ name: string, version: string, identifier: string, text: string }} LicenseEntry
 * @typedef {{ name?: string, version?: string, license?: string | { type?: string }, repository?: string | { url?: string } }} Manifest
 * @typedef {{ name: string, version: string, license: string, text: string, source?: string }} Notice
 */

const root = fileURLToPath(new URL("..", import.meta.url));
const nodeModules = path.join(root, "node_modules");
const NM = "node_modules/";
const EXTERNAL = [
  "vite",
  "@storybook/react",
  "react",
  "react-dom",
  "typescript",
];
const LAZY_ASSETS = /^(@shikijs\/(langs|themes)\/|@pierre\/theme\/)/;
const BANNER =
  "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);";
const SCREENS_ENTRY = [
  'export * from "storybook/test";',
  'export * from "@storybook/react";',
  'export * from "./lib/preview/index.js";',
].join("\n");
const TOOLS = ["esbuild", "storybook", "md4x"];
const NO_TEXT = "The package ships no license text.";
const PLAIN_FIELDS = ["name", "version", "license", "type", "bin"];

/** @param {import("esbuild").PluginBuild} pluginBuild @returns {void} */
function markLazyImports(pluginBuild) {
  pluginBuild.onResolve({ filter: LAZY_ASSETS }, (args) =>
    args.kind === "dynamic-import"
      ? { path: args.path, external: true }
      : undefined,
  );
}

/** @type {Plugin} */
const lazyAssets = { name: "lazy-assets", setup: markLazyImports };

/** @param {string} rel @returns {void} */
function requireFile(rel) {
  if (existsSync(path.join(root, rel))) return;
  console.error(`${rel} is missing: run npm run bundle first`);
  process.exit(1);
}

/** @param {string} out @returns {Promise<void>} */
async function resetOut(out) {
  const existing = existsSync(out) ? await readdir(out) : [];
  if (existing.length > 0 && !existing.includes("THIRD-PARTY.md")) {
    console.error(`${out} is not a package this script wrote: not emptying it`);
    process.exit(1);
  }
  await rm(out, { recursive: true, force: true });
  await mkdir(out, { recursive: true });
}

/** @param {string} from @param {string} to @returns {Promise<void>} */
async function copyInto(from, to) {
  await mkdir(path.dirname(to), { recursive: true });
  await copyFile(from, to);
}

/** @param {string} src @returns {boolean} */
function keepViewerFile(src) {
  return path.basename(src) !== "licenses.json";
}

/** @param {string} out @returns {Promise<void>} */
async function writeManifest(out) {
  /** @type {Record<string, unknown>} */
  const original = JSON.parse(
    await readFile(path.join(root, "package.json"), "utf8"),
  );
  const picked = Object.fromEntries(
    PLAIN_FIELDS.filter((key) => key in original).map((key) => [
      key,
      original[key],
    ]),
  );
  await writeFile(
    path.join(out, "package.json"),
    `${JSON.stringify(picked, undefined, 2)}\n`,
  );
}

/** @param {string} out @returns {Promise<void>} */
async function copyPackageFiles(out) {
  await copyInto(path.join(root, "bin.js"), path.join(out, "bin.js"));
  await copyInto(path.join(root, "LICENSE"), path.join(out, "LICENSE"));
  await writeManifest(out);
  await cp(path.join(root, "viewer-dist"), path.join(out, "viewer-dist"), {
    recursive: true,
    filter: keepViewerFile,
  });
}

/** @param {string} out @returns {Promise<Metafile>} */
async function bundleCli(out) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [path.join(root, "lib/cli.js")],
    outdir: path.join(out, "lib"),
    bundle: true,
    splitting: true,
    platform: "node",
    format: "esm",
    target: "node22",
    minify: true,
    external: EXTERNAL,
    banner: { js: BANNER },
    plugins: [lazyAssets],
    metafile: true,
    logLevel: "warning",
  });
  return result.metafile;
}

/** @param {string} out @returns {Promise<void>} */
async function copyNative(out) {
  const from = path.join(nodeModules, "md4x", "build");
  for (const name of await readdir(from))
    if (name.endsWith(".node"))
      await copyInto(path.join(from, name), path.join(out, "build", name));
}

/** @param {string} out @param {string} sub @returns {Promise<void>} */
async function copyJsDir(out, sub) {
  const from = path.join(root, "lib", sub);
  if (!existsSync(from)) return;
  for (const name of await readdir(from))
    if (name.endsWith(".js"))
      await copyInto(path.join(from, name), path.join(out, "lib", sub, name));
}

/** @returns {Promise<Metafile>} */
async function screensMetafile() {
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: SCREENS_ENTRY,
      resolveDir: root,
      sourcefile: "screens-entry.js",
      loader: "js",
    },
    bundle: true,
    write: false,
    metafile: true,
    platform: "browser",
    format: "esm",
    define: { "process.env.NODE_ENV": '"production"' },
    external: ["react", "react-dom"],
    logLevel: "silent",
  });
  return result.metafile;
}

/** @param {Metafile} meta @returns {string[]} absolute paths of the files under node_modules */
function packageInputs(meta) {
  return Object.keys(meta.inputs)
    .filter((key) => key.includes(NM))
    .map((key) => path.resolve(root, key));
}

/** @param {string} file absolute path under node_modules @returns {string} package name */
function packageName(file) {
  const [first, second] = file
    .slice(file.lastIndexOf(NM) + NM.length)
    .split("/");
  return first.startsWith("@") ? `${first}/${second}` : first;
}

/** @param {string} out @param {string} file @returns {string} */
function nodeModuleTarget(out, file) {
  return path.join(out, "node_modules", path.relative(nodeModules, file));
}

/** @param {string} out @param {string} file @param {Set<string>} seen @returns {Promise<void>} */
async function copyManifests(out, file, seen) {
  let dir = path.dirname(file);
  while (dir.startsWith(nodeModules + path.sep)) {
    const manifest = path.join(dir, "package.json");
    if (!seen.has(manifest) && existsSync(manifest)) {
      seen.add(manifest);
      await copyInto(manifest, nodeModuleTarget(out, manifest));
    }
    dir = path.dirname(dir);
  }
}

/** @param {string} out @param {Metafile} meta @returns {Promise<void>} */
async function copyScreenDeps(out, meta) {
  const esbuildDir = path.join(nodeModules, "esbuild");
  const platformDir = path.join(
    nodeModules,
    "@esbuild",
    `${process.platform}-${process.arch}`,
  );
  const files = [
    ...packageInputs(meta),
    path.join(esbuildDir, "lib", "main.js"),
    path.join(esbuildDir, "package.json"),
  ];
  const seen = new Set();
  for (const file of files) {
    await copyInto(file, nodeModuleTarget(out, file));
    await copyManifests(out, file, seen);
  }
  await mkdir(nodeModuleTarget(out, path.dirname(platformDir)), {
    recursive: true,
  });
  await cp(platformDir, nodeModuleTarget(out, platformDir), {
    recursive: true,
  });
}

/** @param {Manifest} manifest @returns {string | undefined} */
function sourceOf(manifest) {
  const repo = manifest.repository;
  const raw = typeof repo === "string" ? repo : repo?.url;
  if (raw === undefined) return undefined;
  const url = raw
    .replace(/^git\+/, "")
    .replace(/^git:\/\//, "https://")
    .replace(/^github:/, "https://github.com/");
  const shorthand = /^[\w.-]+\/[\w.-]+$/.test(url)
    ? `https://github.com/${url}`
    : url;
  return shorthand.replace(/\.git$/, "");
}

/** @param {Manifest} manifest @returns {string} */
function licenseId(manifest) {
  if (typeof manifest.license === "string") return manifest.license;
  return manifest.license?.type ?? "UNKNOWN";
}

/** @param {string} dir @returns {Promise<Manifest>} */
async function readManifest(dir) {
  const file = path.join(dir, "package.json");
  if (!existsSync(file)) return {};
  return JSON.parse(await readFile(file, "utf8"));
}

/** @param {string} dir @returns {Promise<string>} */
async function licenseText(dir) {
  if (!existsSync(dir)) return NO_TEXT;
  const entries = await readdir(dir, { withFileTypes: true });
  const file = entries.find(
    (entry) => entry.isFile() && /^(license|licence)/i.test(entry.name),
  );
  if (file !== undefined) return readFile(path.join(dir, file.name), "utf8");
  // Texts taken from the repositories of packages that publish none, all of Storybook's under one name.
  const name = path
    .relative(nodeModules, dir)
    .replace(/^@storybook\/.*/, "storybook");
  const kept = path.join(root, "licenses", `${name}.txt`);
  return existsSync(kept) ? readFile(kept, "utf8") : NO_TEXT;
}

/** @param {string} name @returns {Promise<Notice>} */
async function packageNotice(name) {
  const dir = path.join(nodeModules, name);
  const manifest = await readManifest(dir);
  return {
    name,
    version: manifest.version ?? "",
    license: licenseId(manifest),
    text: await licenseText(dir),
    source: sourceOf(manifest),
  };
}

/** @param {LicenseEntry} entry @returns {Promise<Notice>} */
async function entryNotice(entry) {
  const manifest = await readManifest(path.join(nodeModules, entry.name));
  return {
    name: entry.name,
    version: entry.version,
    license: entry.identifier,
    text: entry.text ?? NO_TEXT,
    source: sourceOf(manifest),
  };
}

/** @param {Metafile[]} metas @returns {Promise<Notice[]>} */
async function collectNotices(metas) {
  /** @type {LicenseEntry[]} */
  const entries = JSON.parse(
    await readFile(path.join(root, "viewer-dist", "licenses.json"), "utf8"),
  );
  /** @type {Map<string, Notice>} */
  const byName = new Map();
  for (const entry of entries) byName.set(entry.name, await entryNotice(entry));
  const names = new Set([
    ...TOOLS,
    ...metas.flatMap(packageInputs).map(packageName),
  ]);
  for (const name of names)
    if (!byName.has(name)) byName.set(name, await packageNotice(name));
  return [...byName.values()].toSorted((a, b) => a.name.localeCompare(b.name));
}

/** @param {Notice} notice @returns {string} */
function renderNotice(notice) {
  const lines = [
    `## ${notice.name} ${notice.version}`,
    "",
    `License: ${notice.license}`,
  ];
  if (notice.source !== undefined) lines.push(`Source: ${notice.source}`);
  lines.push("", notice.text.trim(), "");
  return lines.join("\n");
}

/** @param {string} out @param {Metafile[]} metas @returns {Promise<void>} */
async function writeNotices(out, metas) {
  const notices = await collectNotices(metas);
  await writeFile(
    path.join(out, "THIRD-PARTY.md"),
    notices.map(renderNotice).join("\n"),
  );
}

/** @returns {Promise<void>} */
async function main() {
  const arg = process.argv[2];
  if (arg === undefined) {
    console.error("usage: node scripts/bundle.mjs <out dir>");
    process.exit(1);
  }
  requireFile("lib/cli.js");
  requireFile("lib/screens/build.js");
  requireFile("viewer-dist/index.html");
  const out = path.resolve(arg);
  await resetOut(out);
  await copyPackageFiles(out);
  const cliMeta = await bundleCli(out);
  await copyNative(out);
  await copyJsDir(out, "preview");
  await copyJsDir(out, "screens");
  const screensMeta = await screensMetafile();
  await copyScreenDeps(out, screensMeta);
  await writeNotices(out, [cliMeta, screensMeta]);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

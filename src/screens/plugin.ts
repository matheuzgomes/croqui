import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type {
  Loader,
  OnLoadArgs,
  OnLoadResult,
  OnResolveArgs,
  OnResolveResult,
  Plugin,
  PluginBuild,
  ResolveResult,
} from "esbuild";
import { compileCss, type Stack } from "./css.js";

export interface ScreensOptions {
  here: string;
  packageRoot: string;
  stack: Stack;
}

interface Alias {
  find: string | RegExp;
  replacement: string;
}

interface TsConfig {
  compilerOptions?: { paths?: Record<string, string[] | undefined> };
}

interface Context {
  options: ScreensOptions;
  aliases: Alias[];
  previewEntry: string;
  viewerEntry: string;
  specs: string;
}

const DONE = "done";
const REACT_PACKAGES = /^react(-dom)?(\/|$)/;
const VIEWER_PACKAGES = /^(storybook|@storybook\/react)(\/|$)/;
const PREVIEW_IMPORT = "product-doc/preview";
const GLOB_CALL = /import\.meta\.glob\([^)]*\)/;
const SERVER_ACTION = /^\s*['"]use server['"]/;
const EXPORTED_NAME = /export\s+(?:async\s+)?(?:function|const|let)\s+(\w+)/g;
const SKIPPED_DIRS = new Set(["node_modules", ".product-doc"]);
const JSONC_TOKENS =
  /("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\/|,(?=\s*[}\]])/g;
const SCRIPT_LOADERS: Partial<Record<string, Loader>> = {
  ".js": "js",
  ".jsx": "jsx",
  ".mjs": "js",
  ".ts": "ts",
  ".tsx": "tsx",
};

export async function screensPlugin(options: ScreensOptions): Promise<Plugin> {
  const { here, packageRoot, stack } = options;
  const aliases: Alias[] = [
    ...(await localAliases(here)),
    ...nextAliases(here, stack),
    { find: /^@\/(.*)$/, replacement: path.join(sourceRoot(stack.repo), "$1") },
  ];
  const context: Context = {
    options,
    aliases,
    previewEntry: path.join(here, "previews.tsx"),
    viewerEntry: path.join(packageRoot, "lib/preview/index.js"),
    specs: path.dirname(here),
  };
  return {
    name: "screens",
    setup(build: PluginBuild): void {
      registerHooks(build, context);
    },
  };
}

async function localAliases(here: string): Promise<Alias[]> {
  const file = pathToFileURL(path.join(here, "local/aliases.mjs")).href;
  const loaded: { default: Alias[] } = await import(file);
  return loaded.default;
}

function stubPath(here: string, name: string): string {
  return path.join(here, "stubs", name);
}

function nextAliases(here: string, stack: Stack): Alias[] {
  if (stack.framework !== "next") return [];
  const aliases: Alias[] = [
    { find: /^next\/link$/, replacement: stubPath(here, "next-link.tsx") },
    { find: /^next\/image$/, replacement: stubPath(here, "next-image.tsx") },
    {
      find: /^next\/navigation$/,
      replacement: stubPath(here, "next-navigation.ts"),
    },
  ];
  if (stack.nextCookies) {
    aliases.push({
      find: /^next-client-cookies$/,
      replacement: stubPath(here, "next-client-cookies.ts"),
    });
  }
  return aliases;
}

function stripJsonc(text: string): string {
  return text.replace(
    JSONC_TOKENS,
    (match: string, token: string | undefined): string => token ?? "",
  );
}

function aliasTarget(text: string): string | undefined {
  const config = JSON.parse(stripJsonc(text)) as TsConfig;
  return config.compilerOptions?.paths?.["@/*"]?.[0];
}

function sourceRoot(repo: string): string {
  for (const name of ["tsconfig.json", "tsconfig.app.json"]) {
    const file = path.join(repo, name);
    if (!fs.existsSync(file)) continue;
    const target = aliasTarget(fs.readFileSync(file, "utf8"));
    if (target !== undefined) {
      return path.resolve(repo, target.replace(/\/\*$/, ""));
    }
  }
  return repo;
}

function matches(alias: Alias, id: string): boolean {
  return typeof alias.find === "string"
    ? id === alias.find
    : alias.find.test(id);
}

function findPreviews(dir: string): string[] {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((entry: fs.Dirent): string[] => {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        return SKIPPED_DIRS.has(entry.name) ? [] : findPreviews(file);
      }
      return entry.name.endsWith(".preview.tsx") ? [file] : [];
    });
}

function previewGlob(here: string, specs: string): string {
  const entries = findPreviews(specs).map((file: string): string => {
    const relative = path.relative(here, file);
    const spec = relative.startsWith(".") ? relative : `./${relative}`;
    return `${JSON.stringify(relative)}:()=>import(${JSON.stringify(spec)})`;
  });
  return `{${entries.join(",")}}`;
}

function serverActionModule(source: string, stub: string): string {
  const names = [...source.matchAll(EXPORTED_NAME)].map(
    (match: RegExpMatchArray): string => match[1] ?? "",
  );
  const exports = names.map(
    (name: string): string =>
      `export const ${name}=(...a)=>serverAction(${JSON.stringify(name)},a)`,
  );
  return [
    `import {serverAction} from ${JSON.stringify(stub)}`,
    ...exports,
  ].join("\n");
}

function resolveAgain(
  build: PluginBuild,
  args: OnResolveArgs,
  id: string,
  dir: string,
): Promise<ResolveResult> {
  return build.resolve(id, {
    kind: args.kind,
    importer: args.importer,
    resolveDir: dir,
    pluginData: DONE,
  });
}

async function resolveImport(
  build: PluginBuild,
  args: OnResolveArgs,
  ctx: Context,
): Promise<OnResolveResult | undefined> {
  if (args.pluginData === DONE) return undefined;
  if (REACT_PACKAGES.test(args.path)) {
    return resolveAgain(build, args, args.path, ctx.options.stack.repo);
  }
  if (args.path === PREVIEW_IMPORT) return { path: ctx.viewerEntry };
  if (VIEWER_PACKAGES.test(args.path)) {
    return resolveAgain(build, args, args.path, ctx.options.packageRoot);
  }
  const alias = ctx.aliases.find((candidate: Alias): boolean =>
    matches(candidate, args.path),
  );
  if (alias) {
    const target = args.path.replace(alias.find, alias.replacement);
    return resolveAgain(build, args, target, path.dirname(target));
  }
  if (args.path.endsWith("?raw")) {
    const resolved = await resolveAgain(
      build,
      args,
      args.path.slice(0, -4),
      args.resolveDir,
    );
    return { path: resolved.path, namespace: "raw" };
  }
  if (args.path.startsWith("/") && args.kind === "url-token") {
    return { external: true };
  }
  return undefined;
}

async function loadCss(
  file: string,
  stack: Stack,
): Promise<OnLoadResult | undefined> {
  if (file.endsWith(".module.css") || file.includes("node_modules")) {
    return undefined;
  }
  return {
    contents: await compileCss(file, stack),
    loader: "css",
    resolveDir: path.dirname(file),
  };
}

function loadScript(args: OnLoadArgs, ctx: Context): OnLoadResult | undefined {
  if (
    args.path.includes("node_modules") ||
    args.path.startsWith(ctx.options.packageRoot)
  ) {
    return undefined;
  }
  const { here, stack } = ctx.options;
  let text = fs.readFileSync(args.path, "utf8");
  if (args.path === ctx.previewEntry) {
    text = text.replace(GLOB_CALL, (): string => previewGlob(here, ctx.specs));
  }
  if (stack.framework === "next" && SERVER_ACTION.test(text)) {
    text = serverActionModule(text, stubPath(here, "server-actions.ts"));
  }
  return {
    contents: text,
    loader: SCRIPT_LOADERS[path.extname(args.path)] ?? "js",
    resolveDir: path.dirname(args.path),
  };
}

function registerHooks(build: PluginBuild, ctx: Context): void {
  build.onResolve(
    { filter: /.*/ },
    (args: OnResolveArgs): Promise<OnResolveResult | undefined> =>
      resolveImport(build, args, ctx),
  );
  build.onLoad(
    { filter: /.*/, namespace: "raw" },
    (args: OnLoadArgs): OnLoadResult => ({
      contents: fs.readFileSync(args.path),
      loader: "text",
    }),
  );
  build.onLoad(
    { filter: /\.css$/ },
    (args: OnLoadArgs): Promise<OnLoadResult | undefined> =>
      loadCss(args.path, ctx.options.stack),
  );
  build.onLoad(
    { filter: /\.[mc]?[jt]sx?$/ },
    (args: OnLoadArgs): OnLoadResult | undefined => loadScript(args, ctx),
  );
}

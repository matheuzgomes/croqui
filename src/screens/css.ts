import fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

export interface Stack {
  repo: string;
  framework: string;
  tailwind?: "3" | "4" | null;
  tailwindConfig?: string | null;
  nextCookies?: boolean;
}

interface RepoRequire {
  (id: string): unknown;
  resolve(id: string): string;
}

interface Processor {
  process(css: string, options: { from: string }): Promise<{ css: string }>;
}

type PostCss = (plugins: unknown[]) => Processor;

interface TailwindConfig {
  content: string[];
}

interface Source {
  base: string;
  pattern: string;
  negated: boolean;
}

interface Compiled {
  root: "none" | null | Source;
  sources: Source[];
  build(candidates: string[]): string;
}

interface CompileOptions {
  base: string;
  onDependency: (file: string) => void;
}

type ScannerClass = new (options: { sources: Source[] }) => {
  scan(): string[];
};

const TAILWIND_4_MARKERS = /tailwindcss|@theme|@apply|@source/;

export async function compileCss(file: string, stack: Stack): Promise<string> {
  const source: string = await fs.readFile(file, "utf8");
  const fromRepo: RepoRequire = createRequire(
    path.join(stack.repo, "package.json"),
  );
  if (stack.tailwind === "3" && stack.tailwindConfig) {
    return tailwindThree(
      fromRepo,
      stack.repo,
      stack.tailwindConfig,
      source,
      file,
    );
  }
  if (stack.tailwind === "4" && TAILWIND_4_MARKERS.test(source)) {
    return tailwindFour(fromRepo, stack.repo, source, file);
  }
  return source;
}

function isAvailable(fromRepo: RepoRequire, id: string): boolean {
  try {
    fromRepo.resolve(id);
    return true;
  } catch {
    return false;
  }
}

async function runPostcss(
  postcss: PostCss,
  plugins: unknown[],
  source: string,
  file: string,
): Promise<string> {
  const result = await postcss(plugins).process(source, { from: file });
  return result.css;
}

async function tailwindThree(
  fromRepo: RepoRequire,
  repo: string,
  configFile: string,
  source: string,
  file: string,
): Promise<string> {
  const loadConfig = fromRepo("tailwindcss/loadConfig") as (
    configPath: string,
  ) => TailwindConfig;
  const config = loadConfig(path.join(repo, configFile));
  config.content = config.content.map((glob: string): string =>
    path.resolve(repo, glob),
  );
  const tailwind = fromRepo("tailwindcss") as (
    config: TailwindConfig,
  ) => unknown;
  const plugins: unknown[] = [tailwind(config)];
  if (isAvailable(fromRepo, "autoprefixer")) {
    plugins.push(fromRepo("autoprefixer"));
  }
  const postcss = fromRepo("postcss") as PostCss;
  return runPostcss(postcss, plugins, source, file);
}

async function tailwindFour(
  fromRepo: RepoRequire,
  repo: string,
  source: string,
  file: string,
): Promise<string> {
  if (isAvailable(fromRepo, "@tailwindcss/postcss")) {
    return tailwindFourPostcss(fromRepo, repo, source, file);
  }
  return tailwindFourVite(fromRepo, repo, source, file);
}

async function tailwindFourPostcss(
  fromRepo: RepoRequire,
  repo: string,
  source: string,
  file: string,
): Promise<string> {
  const pluginRequire = createRequire(fromRepo.resolve("@tailwindcss/postcss"));
  const postcss = pluginRequire("postcss") as PostCss;
  const plugin = fromRepo("@tailwindcss/postcss") as (options: {
    base: string;
  }) => unknown;
  return runPostcss(postcss, [plugin({ base: repo })], source, file);
}

function rootSources(root: Compiled["root"], repo: string): Source[] {
  if (root === "none") return [];
  const source: Source =
    root === null
      ? { base: repo, pattern: "**/*", negated: false }
      : { ...root, negated: false };
  return [source];
}

async function tailwindFourVite(
  fromRepo: RepoRequire,
  repo: string,
  source: string,
  file: string,
): Promise<string> {
  const viteRequire = createRequire(fromRepo.resolve("@tailwindcss/vite"));
  const { compile } = viteRequire("@tailwindcss/node") as {
    compile: (css: string, options: CompileOptions) => Promise<Compiled>;
  };
  const { Scanner } = viteRequire("@tailwindcss/oxide") as {
    Scanner: ScannerClass;
  };
  const compiled = await compile(source, {
    base: path.dirname(file),
    onDependency: (): void => {},
  });
  const scanner = new Scanner({
    sources: [...rootSources(compiled.root, repo), ...compiled.sources],
  });
  return compiled.build(scanner.scan());
}

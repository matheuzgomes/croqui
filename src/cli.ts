import { parseArgs } from "node:util";
import { resolveFromInvokeCwd } from "./invokeCwd.js";
import type { ViewerDocument } from "./parseViewer.js";
import { packageVersion } from "./packageVersion.js";
import { listRunningDiffmaps } from "./registry.js";

const usage = `Usage: croqui <command> [options]

Local viewer for design documents.

  croqui serve <dir> [--port <n>] [--root <dir>]  Serve a document on 127.0.0.1
  croqui validate <dir> [--root <dir>]            Check a document without a server
  croqui list                                     List running viewers

Options: --version, --help
`;

function fail(message: string): void {
  process.stderr.write(`croqui: ${message}\n`);
  process.exitCode = 1;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

async function serve(
  dir: string | undefined,
  portText: string | undefined,
  root: string | undefined,
): Promise<void> {
  if (dir === undefined) return fail("serve needs a folder");
  let port: number | undefined;
  if (portText !== undefined) {
    port = Number(portText);
    if (!Number.isInteger(port) || port < 0 || port > 65535)
      return fail(`port must be a number from 0 to 65535, not "${portText}"`);
  }
  // Loaded per command so `--version`, `list` and `validate` skip the server's dependencies.
  const { startServer } = await import("./serve.js");
  const started = await startServer({
    filePath: resolveFromInvokeCwd(dir),
    workspaceRoot: resolveFromInvokeCwd(root ?? "."),
    port,
  });
  if (started instanceof Error) return fail(started.message);
  const counts = [plural(started.documents.length, "page")];
  if (started.warnings.length > 0)
    counts.push(plural(started.warnings.length, "warning"));
  process.stdout.write(
    `Serving ${dir} at ${started.url} (${counts.join(", ")})\n`,
  );
  for (const warning of started.warnings)
    process.stdout.write(`Warning: ${warning}\n`);
  process.stdout.write(
    "To stop it, press Ctrl+C here or Close server in the viewer.\n",
  );
  await started.closed;
}

async function findBrokenReference(
  workspaceRoot: string,
  document: ViewerDocument,
): Promise<Error | undefined> {
  const { readSourceReference } = await import("./sourceReference.js");
  const { readDocumentChanges } = await import("./git.js");
  for (const reference of document.references) {
    if (reference.kind !== "file" || reference.rev !== undefined) continue;
    const params = new URLSearchParams({ path: reference.path });
    if (reference.symbol !== undefined) params.set("symbol", reference.symbol);
    if (reference.start !== undefined)
      params.set("start", String(reference.start));
    if (reference.end !== undefined) params.set("end", String(reference.end));
    const source = await readSourceReference(workspaceRoot, params);
    if (source instanceof Error) return source;
  }
  const changes = await readDocumentChanges(workspaceRoot, document);
  if (changes instanceof Error) return changes;
  return undefined;
}

async function validate(
  dir: string | undefined,
  root: string | undefined,
): Promise<void> {
  if (dir === undefined) return fail("validate needs a folder");
  const { parseSpec, readSpec } = await import("./readSpec.js");
  const { checkPreviewFiles } = await import("./previewBuild.js");
  const read = await readSpec(resolveFromInvokeCwd(dir));
  if (read instanceof Error) return fail(read.message);
  const pages = parseSpec(read);
  if (pages instanceof Error) return fail(pages.message);
  const workspaceRoot = resolveFromInvokeCwd(root ?? ".");
  for (const page of pages) {
    const broken = await findBrokenReference(workspaceRoot, page.document);
    if (broken instanceof Error) return fail(`${page.file}: ${broken.message}`);
  }
  const previews = await checkPreviewFiles(
    read.dir,
    pages.map((page) => page.document),
  );
  if (previews instanceof Error) return fail(previews.message);
  process.stdout.write(
    `valid: true\npages: ${pages.map((page) => page.file).join(", ")}\n`,
  );
}

async function list(): Promise<void> {
  const running = await listRunningDiffmaps();
  if (running instanceof Error) return fail(running.message);
  for (const entry of running)
    process.stdout.write(`${entry.url}  ${entry.file}  ${entry.title}\n`);
}

async function main(argv: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      port: { type: "string" },
      root: { type: "string" },
      version: { type: "boolean" },
      help: { type: "boolean", short: "h" },
    },
  });
  if (values.version === true) {
    process.stdout.write(`${packageVersion}\n`);
    return;
  }
  const command: string | undefined = positionals[0];
  const target: string | undefined = positionals[1];
  if (values.help === true || command === undefined) {
    process.stdout.write(usage);
    return;
  }
  switch (command) {
    case "serve":
      return serve(target, values.port, values.root);
    case "validate":
      return validate(target, values.root);
    case "list":
      return list();
    default:
      return fail(`unknown command "${command}"`);
  }
}

main(process.argv.slice(2)).catch((cause: unknown): void => {
  fail(cause instanceof Error ? cause.message : String(cause));
});

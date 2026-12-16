import { readFileSync } from "node:fs";
import path from "node:path";
import * as errore from "errore";
import { DiffmapDefinitionError } from "./errors.js";
import type { SourceDefinition } from "./definitions.js";

export async function readSourceReference(
  workspaceRoot: string,
  params: URLSearchParams,
): Promise<SourceDefinition | DiffmapDefinitionError> {
  const requestedPath = params.get("path");
  if (requestedPath === null || requestedPath.length === 0)
    return new DiffmapDefinitionError({ reason: "Missing file path." });
  const fileName = path.resolve(workspaceRoot, requestedPath);
  if (!fileName.startsWith(workspaceRoot + path.sep))
    return new DiffmapDefinitionError({
      reason: "Path escapes the workspace.",
    });
  const contents = readSource(fileName, `Could not read ${requestedPath}.`);
  if (contents instanceof Error) return contents;
  const symbol = params.get("symbol");
  if (symbol !== null) {
    if (!/\.[cm]?[jt]sx?$/i.test(fileName))
      return new DiffmapDefinitionError({
        reason: "Symbol references support TypeScript and JavaScript.",
      });
    const definitions: Awaited<ReturnType<typeof loadDefinitions>> =
      await loadDefinitions();
    if (definitions instanceof Error) return definitions;
    return definitions.readSymbolReference({
      workspaceRoot,
      fileName,
      requestedPath,
      contents,
      symbol,
    });
  }
  const lineCount = contents.replace(/\n$/, "").split("\n").length;
  const start = params.has("start") ? Number(params.get("start")) : 1;
  const end = params.has("end") ? Number(params.get("end")) : lineCount;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start < 1 ||
    end < start ||
    end > lineCount
  )
    return new DiffmapDefinitionError({
      reason: `Invalid line range for ${requestedPath}.`,
    });
  return {
    path: path.relative(workspaceRoot, fileName),
    contents,
    start,
    end,
  } satisfies SourceDefinition;
}

export async function loadDefinitions(): Promise<
  typeof import("./definitions.js") | DiffmapDefinitionError
> {
  try {
    return await import("./definitions.js");
  } catch (cause: unknown) {
    return new DiffmapDefinitionError({
      reason:
        "Finding a symbol needs the typescript package, which this viewer does not include. Link to lines instead, such as path#L10-L20.",
      cause,
    });
  }
}

export function readSource(
  fileName: string,
  reason: string,
): string | DiffmapDefinitionError {
  return errore.try({
    try: () => readFileSync(fileName, "utf8"),
    catch: (cause) => new DiffmapDefinitionError({ reason, cause }),
  });
}

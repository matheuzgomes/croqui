import * as errore from "errore";

/** What stopped `serve` or a viewer load. Fixed codes only: never paths, messages, or spec text (R0011). */
export const failureReasons = [
  // DiffmapFileError, from the file system's code
  "not_found",
  "no_access",
  "read_failed",
  // DiffmapSpecError
  "spec_is_file",
  "no_readme",
  "page_unnumbered",
  "page_url_clash",
  // One per error type
  "markdown",
  "gallery",
  "decision",
  "services",
  "mermaid",
  "registry",
  // DiffmapAnnotationError
  "removed_fence",
  "code_notes",
  "preview_story",
  "flow",
  "changes_rev",
  "changes_duplicate",
  "mermaid_reference",
  "reference_syntax",
  "symbol_with_commit",
  "line_range",
  // DiffmapGitError
  "bad_rev",
  "commit_missing",
  "git_missing",
  "git_failed",
  "file_missing_at_rev",
  "binary_at_rev",
  "line_past_end",
  "changes_file_unchanged",
  "path_escapes",
  // DiffmapServeError
  "viewer_not_built",
  "port_in_use",
  "listen_failed",
  "no_page",
  "preview_build",
  // The viewer could not reach `serve`
  "unreachable",
  "other",
] as const;
export type FailureReason = (typeof failureReasons)[number];

/** The failure reason an error carries, or the file system's code for a file error. */
export function failureReason(error: Error): FailureReason {
  if ("failureReason" in error) return error.failureReason as FailureReason;
  if (DiffmapFileError.is(error)) {
    const code = (error.cause as NodeJS.ErrnoException | undefined)?.code;
    if (code === "ENOENT" || code === "ENOTDIR") return "not_found";
    if (code === "EACCES" || code === "EPERM") return "no_access";
    return "read_failed";
  }
  return "other";
}

export class DiffmapServeError extends errore.createTaggedError({
  name: "DiffmapServeError",
  message: "croqui server failed: $reason",
}) {
  readonly failureReason: FailureReason;
  constructor(args: {
    reason: string;
    failureReason: FailureReason;
    cause?: unknown;
  }) {
    super(args);
    this.failureReason = args.failureReason;
  }
}

export class DiffmapFileError extends errore.createTaggedError({
  name: "DiffmapFileError",
  message: "croqui could not read $path: $reason",
}) {}

export class DiffmapRegistryError extends errore.createTaggedError({
  name: "DiffmapRegistryError",
  message: "croqui registry failed: $reason",
}) {
  readonly failureReason = "registry";
}

export class DiffmapSpecError extends errore.createTaggedError({
  name: "DiffmapSpecError",
  message: "croqui spec $path: $reason",
}) {
  readonly failureReason: FailureReason;
  constructor(args: {
    path: string;
    reason: string;
    failureReason: FailureReason;
    cause?: unknown;
  }) {
    super(args);
    this.failureReason = args.failureReason;
  }
}

export class DiffmapMermaidError extends errore.createTaggedError({
  name: "DiffmapMermaidError",
  message: "croqui could not parse mermaid in $path ($where): $reason",
}) {
  readonly failureReason = "mermaid";
}

export class DiffmapServicesError extends errore.createTaggedError({
  name: "DiffmapServicesError",
  message: "croqui could not parse services in $path ($where): $reason",
}) {
  readonly failureReason = "services";
}

export class DiffmapGalleryError extends errore.createTaggedError({
  name: "DiffmapGalleryError",
  message: "croqui could not parse a gallery in $path: $reason",
}) {
  readonly failureReason = "gallery";
}

export class DiffmapDecisionError extends errore.createTaggedError({
  name: "DiffmapDecisionError",
  message: "croqui could not parse a decision in $path: $reason",
}) {
  readonly failureReason = "decision";
}

export class DiffmapParseError extends errore.createTaggedError({
  name: "DiffmapParseError",
  message: "croqui could not parse markdown",
}) {
  readonly failureReason = "markdown";
}

export class DiffmapAnnotationError extends errore.createTaggedError({
  name: "DiffmapAnnotationError",
  message: "croqui source annotation: $reason",
}) {
  readonly failureReason: FailureReason;
  constructor(args: {
    reason: string;
    failureReason: FailureReason;
    cause?: unknown;
  }) {
    super(args);
    this.failureReason = args.failureReason;
  }
}

export class DiffmapGitError extends errore.createTaggedError({
  name: "DiffmapGitError",
  message: "$reason",
}) {
  readonly failureReason: FailureReason;
  constructor(args: {
    reason: string;
    failureReason: FailureReason;
    cause?: unknown;
  }) {
    super(args);
    this.failureReason = args.failureReason;
  }
}

export class DiffmapDefinitionError extends errore.createTaggedError({
  name: "DiffmapDefinitionError",
  message: "$reason",
}) {}

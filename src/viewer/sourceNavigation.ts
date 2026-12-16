import { useEffect, useState } from "react";
import type { SourceReference } from "../annotations.js";
import type { SourceDefinition, DefinitionResponse } from "../definitions.js";
import { DiffmapDefinitionError } from "../errors.js";
import { translate } from "./language.ts";

export async function requestSource(
  endpoint: "source" | "definition",
  params: URLSearchParams,
) {
  const response = await fetch(`/__diffmap/${endpoint}?${params}`).catch(
    (cause) =>
      new DiffmapDefinitionError({
        reason: translate("errorReachSource"),
        cause,
      }),
  );
  if (response instanceof Error) return response;
  const result = await response
    .json()
    .then((value) => {
      // SAFETY: the local diffmap source endpoints own this response shape.
      return value as DefinitionResponse;
    })
    .catch(
      (cause) =>
        new DiffmapDefinitionError({
          reason: translate("errorReadSource"),
          cause,
        }),
    );
  if (result instanceof Error) return result;
  if (result.error !== undefined)
    return new DiffmapDefinitionError({ reason: result.error });
  if (result.definition === undefined)
    return new DiffmapDefinitionError({
      reason: translate("errorNoDefinition"),
    });
  return result.definition;
}

export function useSourceReference(reference: SourceReference | undefined) {
  const [resolution, setResolution] = useState<{
    reference: SourceReference;
    result: SourceDefinition | Error;
  }>();
  useEffect(() => {
    if (reference?.kind !== "file") return;
    let active = true;
    const params = new URLSearchParams({ path: reference.path });
    if (reference.rev !== undefined) params.set("rev", reference.rev);
    if (reference.symbol !== undefined) params.set("symbol", reference.symbol);
    if (reference.start !== undefined)
      params.set("start", String(reference.start));
    if (reference.end !== undefined) params.set("end", String(reference.end));
    // oxlint-disable-next-line typescript/no-floating-promises -- The effect owns its asynchronous source result.
    void requestSource("source", params).then((result) => {
      if (active) setResolution({ reference, result });
    });
    return () => {
      active = false;
    };
  }, [reference]);
  return resolution?.reference === reference ? resolution?.result : undefined;
}

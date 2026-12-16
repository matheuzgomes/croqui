import assert from "node:assert/strict";
import test from "node:test";
import { getSingularPatch } from "@pierre/diffs";
import { toUnifiedDiff } from "../normalizeDiff.ts";
import { isSideBySide } from "./sideBySide.ts";

const diff = (source: string) =>
  getSingularPatch(toUnifiedDiff(source, "a.py"));

test("a diff with code from before goes side by side once there is room for two columns", () => {
  assert.equal(isSideBySide(diff(" a\n+b"), 820), true);
  assert.equal(isSideBySide(diff(" a\n+b"), 819), false);
});

test("a new file has no before, so it keeps one column", () => {
  assert.equal(isSideBySide(diff("+a\n+b"), 1200), false);
});

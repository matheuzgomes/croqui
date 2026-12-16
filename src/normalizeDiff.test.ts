import assert from "node:assert/strict";
import test from "node:test";
import { parsePatchFiles } from "@pierre/diffs";
import { toUnifiedDiff } from "./normalizeDiff.ts";

function hunks(source: string) {
  return parsePatchFiles(toUnifiedDiff(source, "src/a.py"))[0]!.files[0]!.hunks;
}

test("a fence without hunk headers becomes one hunk from line 1", () => {
  assert.equal(
    toUnifiedDiff(" a\n-b\n+c\n+d", "src/a.py"),
    "--- a/src/a.py\n+++ b/src/a.py\n@@ -1,2 +1,3 @@\n a\n-b\n+c\n+d\n",
  );
});

test("a fence with hunk headers keeps each hunk's line numbers", () => {
  const found = hunks(
    "@@ -95,2 +95,3 @@ def save():\n a\n+b\n c\n@@ -200,1 +201,1 @@\n-d\n+e",
  );
  assert.deepEqual(
    found.map((hunk) => [hunk.deletionStart, hunk.additionStart]),
    [
      [95, 95],
      [200, 201],
    ],
  );
  assert.equal(found[0]!.additionLines, 1);
});

test("a hunk header's counts come from its lines, not from what was typed", () => {
  assert.match(
    toUnifiedDiff("@@ -36,9 +36,9 @@\n a\n+b", "src/a.py"),
    /^@@ -36,1 \+36,2 @@$/m,
  );
});

test("lines above the first hunk header stay in a hunk of their own", () => {
  assert.match(
    toUnifiedDiff(" a\n@@ -5 +5 @@\n b", "src/a.py"),
    /@@ -1,1 \+1,1 @@\n a\n@@ -5,1 \+5,1 @@\n b\n$/,
  );
});

test("a complete patch is left as it is", () => {
  const patch = "--- a/x\n+++ b/x\n@@ -3,1 +3,1 @@\n-a\n+b\n";
  assert.equal(toUnifiedDiff(patch, "x"), patch);
});

test("a removed `-- ` line above an added `++ ` line is code, not a patch header", () => {
  const found = hunks("--- old note\n+++ new note");
  assert.deepEqual([found[0]!.deletionLines, found[0]!.additionLines], [1, 1]);
});

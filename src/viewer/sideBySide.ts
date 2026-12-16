import type { FileDiffMetadata } from "@pierre/diffs";

/**
 * Two columns need 820px: each holds about 45 characters next to its line numbers.
 * A diff without code from before has nothing to put on the left, so it stays in one column.
 */
export function isSideBySide(diff: FileDiffMetadata, width: number): boolean {
  return width >= 820 && diff.hunks.some((hunk) => hunk.deletionCount > 0);
}

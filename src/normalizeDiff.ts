const hunkHeader = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

type Piece = { match: RegExpExecArray | undefined; lines: string[] };

function splitHunks(body: string[]): Piece[] {
  const pieces: Piece[] = [];
  let current: Piece = { match: undefined, lines: [] };
  pieces.push(current);
  for (const line of body) {
    const match = hunkHeader.exec(line) ?? undefined;
    if (match !== undefined) {
      current = { match, lines: [] };
      pieces.push(current);
      continue;
    }
    current.lines.push(line);
  }
  return pieces.filter(
    (piece) => piece.match !== undefined || piece.lines.length > 0,
  );
}

function normalizeLine(line: string): string {
  if (
    line.startsWith("+") ||
    line.startsWith("-") ||
    line.startsWith(" ") ||
    line.startsWith("\\")
  ) {
    return line;
  }
  return ` ${line}`;
}

export function toUnifiedDiff(source: string, path: string) {
  if (/^--- .*\n\+\+\+ .*\n@@ /m.test(source)) return source;

  const lines = source.split("\n");
  const first = lines[0];
  const body =
    first !== undefined && first.startsWith("// ") ? lines.slice(1) : lines;

  const hunks = splitHunks(body).map((piece) => {
    const normalized = piece.lines.map(normalizeLine);

    let oldCount = 0;
    let newCount = 0;
    for (const line of normalized) {
      if (line.startsWith("+")) {
        newCount += 1;
        continue;
      }
      if (line.startsWith("-")) {
        oldCount += 1;
        continue;
      }
      if (line.startsWith("\\")) continue;
      oldCount += 1;
      newCount += 1;
    }

    const headerless = piece.match === undefined;
    const oldStart = piece.match?.[1] ?? "1";
    const newStart = piece.match?.[2] ?? "1";
    const oldRange =
      headerless && oldCount === 0 ? "0,0" : `${oldStart},${oldCount}`;
    const newRange =
      headerless && newCount === 0 ? "0,0" : `${newStart},${newCount}`;
    return `@@ -${oldRange} +${newRange} @@\n${normalized.map((line) => `${line}\n`).join("")}`;
  });

  return `--- a/${path}\n+++ b/${path}\n${hunks.join("")}`;
}

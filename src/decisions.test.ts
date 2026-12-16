import assert from "node:assert/strict";
import test from "node:test";
import { agentDecisions, decisionParts, nodeText } from "./decisions.ts";
import { parseViewerDocument } from "./parseViewer.ts";

function parsed(...lines: string[]) {
  const document = parseViewerDocument(lines.join("\n"), "spec.md");
  if (document instanceof Error) throw document;
  return document;
}

const masked = [
  '::decision{by="agent" id="A"}',
  "The store gets `number`",
  "without a mask.",
  "",
  "It is the **same** text.",
  "",
  "> With a mask, as before.",
  "::",
];

test("an agent's decision gives its choice, its reasons, and the alternative apart", () => {
  const node = parsed(...masked).nodes[0]!;
  assert.equal(node.type, "element");
  if (node.type !== "element") return;
  const parts = decisionParts(node);
  assert.equal(parts.by, "agent");
  assert.equal(parts.id, "A");
  assert.deepEqual(
    parts.body.map((part) => nodeText(part).replace(/\s+/g, " ")),
    ["The store gets number without a mask.", "It is the same text."],
  );
  assert.deepEqual(parts.quote.map(nodeText), ["With a mask, as before."]);
});

test("a user's decision keeps the user's words as its quote, which it may leave out", () => {
  const [quoted, plain] = parsed(
    '::decision{by="user"}',
    "The property exists.",
    "",
    "> assume it is there",
    "::",
    "",
    '::decision{by="user"}',
    "Letters are accepted.",
    "::",
  ).nodes;
  assert.ok(quoted?.type === "element" && plain?.type === "element");
  assert.equal(decisionParts(quoted).by, "user");
  assert.deepEqual(decisionParts(quoted).quote.map(nodeText), [
    "assume it is there",
  ]);
  assert.deepEqual(decisionParts(plain).quote, []);
});

test("agentDecisions lists only the agent's decisions, on one line each, wherever they sit", () => {
  const document = parsed(
    ...masked,
    "",
    '::decision{by="user"}',
    "Letters are accepted.",
    "::",
    "",
    '::details{summary="More"}',
    '::decision{by="agent" id="B"}',
    "No feature flag.",
    "",
    "> Behind a flag.",
    "::",
    "::",
  );
  assert.deepEqual(agentDecisions(document.nodes), [
    {
      id: "A",
      choice: "The store gets number without a mask.",
      alternative: "With a mask, as before.",
    },
    { id: "B", choice: "No feature flag.", alternative: "Behind a flag." },
  ]);
});

test("a quote among the reasons stays a reason; the last quote is the alternative", () => {
  const document = parsed(
    '::decision{by="agent" id="A"}',
    "Use X.",
    "",
    "> The docs recommend X.",
    "",
    "So it is the safe pick.",
    "",
    "> - Use Y.",
    "> - Use Z.",
    "::",
  );
  assert.deepEqual(agentDecisions(document.nodes), [
    { id: "A", choice: "Use X.", alternative: "Use Y. Use Z." },
  ]);
});

test("a decision the reader could not answer is rejected, saying which one and why", () => {
  for (const [lines, reason] of [
    [["::decision", "Yes.", "::"], /Missing by.*agent or user/],
    [['::decision{by="me"}', "Yes.", "::"], /Unknown by "me".*agent or user/],
    [
      ['::decision{by="agent"}', "Yes.", "", "> No.", "::"],
      /needs an id.*"Yes\."/,
    ],
    [
      ['::decision{by="agent" id=""}', "Yes.", "", "> No.", "::"],
      /needs an id.*"Yes\."/,
    ],
    [
      ['::decision{by="agent" id="C"}', "Yes.", "::"],
      /Decision C.*alternative/,
    ],
    [
      ['::decision{by="agent" id="C"}', "> No.", "::"],
      /Decision C.*what was chosen/,
    ],
    [['::decision{by="user"}', "> No.", "::"], /what was chosen/],
    [[...masked, "", ...masked], /Two decisions.*A/],
  ] as const) {
    const document = parseViewerDocument(lines.join("\n"), "spec.md");
    assert.ok(document instanceof Error, lines.join("\n"));
    assert.match(document.message, /could not parse a decision in spec\.md: /);
    assert.match(document.message, reason);
  }
});

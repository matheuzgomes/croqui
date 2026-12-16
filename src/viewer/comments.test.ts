import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { currentComments, formatComments } from "./comments.ts";
import { setLanguage } from "./language.ts";

afterEach(() => setLanguage("en"));

test("copied comments name file lines, quote the text, and keep code fences intact", () => {
  const markdown = formatComments({
    title: "Walkthrough",
    source: "specs/walkthrough.md",
    comments: [
      {
        id: "a",
        body: "Say which version.\nOr drop it.",
        anchor: {
          kind: "text",
          quote: "with md4x",
          prefix: "",
          suffix: "",
          offset: 0,
          display: "with md4x",
          section: "Parsing",
        },
      },
      {
        id: "b",
        body: "Group these.",
        anchor: {
          kind: "lines",
          target: "excerpt:src/a.ts#20-30",
          path: "src/a.ts",
          side: undefined,
          start: 2,
          end: 3,
          // An excerpt from line 20 shows its first line as 1.
          lineOffset: 19,
          lines: ["const a = `x`;", "const b = ```y```;"],
          context: "file excerpt in the document",
        },
      },
      {
        id: "c",
        body: "Why remove this?",
        anchor: {
          kind: "lines",
          target: "panel:working",
          path: "README.md",
          side: "deletions",
          start: 7,
          end: 7,
          lineOffset: 0,
          lines: ["old line"],
          context: "Diff panel: Uncommitted",
        },
      },
    ],
  });
  assert.equal(
    markdown,
    `Review comments on "Walkthrough" (specs/walkthrough.md):

1. In "Parsing":
   > with md4x

   Say which version.
   Or drop it.

2. src/a.ts:21-22 (file excerpt in the document):
   \`\`\`\`ts
   const a = \`x\`;
   const b = \`\`\`y\`\`\`;
   \`\`\`\`

   Group these.

3. README.md:7 (Diff panel: Uncommitted, removed lines):
   \`\`\`md
   old line
   \`\`\`

   Why remove this?
`,
  );
});

function textComment(id: string, section: string) {
  return {
    id,
    body: `Comment ${id}.`,
    anchor: {
      kind: "text" as const,
      quote: "x",
      prefix: "",
      suffix: "",
      offset: 0,
      display: "x",
      section,
    },
  };
}

test("a spec's comments go under each page's title and keep counting", () => {
  const markdown = formatComments({
    title: "Sessions",
    source: ".diffmap/specs/sessions",
    comments: [],
    pages: [
      { title: "Sessions", comments: [textComment("a", "Goals")] },
      { title: "Phase 1: Table", comments: [] },
      {
        title: "Phase 2: Write",
        comments: [textComment("b", "Today"), textComment("c", "Proposed")],
      },
    ],
  });
  assert.equal(
    markdown,
    `Review comments on "Sessions" (.diffmap/specs/sessions):

## Sessions

1. In "Goals":
   > x

   Comment a.

## Phase 2: Write

2. In "Today":
   > x

   Comment b.

3. In "Proposed":
   > x

   Comment c.
`,
  );
});

function preference(id: string, choice: string, body = "") {
  return {
    id: `comment-${id}`,
    body,
    anchor: {
      kind: "decision" as const,
      id,
      choice,
      alternative: "Send it empty too.",
    },
  };
}

test("a preferred alternative is copied with both options and the reader's note", () => {
  assert.equal(
    formatComments({
      title: "Coupons",
      source: undefined,
      comments: [
        preference("B", "Only send the key when there is a number."),
        preference("C", "Keep the number.", "Support asked for it."),
      ],
    }),
    `Review comments on "Coupons":

1. Decision B: I prefer the alternative.
   Your choice: Only send the key when there is a number.
   The alternative: Send it empty too.

2. Decision C: I prefer the alternative.
   Your choice: Keep the number.
   The alternative: Send it empty too.

   Support asked for it.
`,
  );
});

test("the reply is written in the language the reader picked", () => {
  setLanguage("pt");
  assert.equal(
    formatComments({
      title: "Coupons",
      source: "coupons/README.md",
      comments: [
        preference("B", "Só manda a chave quando há número."),
        textComment("x", "Limites"),
      ],
    }),
    `Comentários sobre "Coupons" (coupons/README.md):

1. Decisão B: prefiro a alternativa.
   Sua escolha: Só manda a chave quando há número.
   A alternativa: Send it empty too.

2. Em "Limites":
   > x

   Comment x.
`,
  );
});

test("a preference leaves when its decision was rewritten or removed, and other comments stay", () => {
  const text = textComment("x", "Goals");
  const kept = preference("A", "No mask.");
  const decision = {
    id: "A",
    choice: "No mask.",
    alternative: "Send it empty too.",
  };
  assert.deepEqual(
    currentComments(
      [text, kept, preference("B", "Old choice."), preference("Z", "Gone.")],
      [decision, { ...decision, id: "B", choice: "New choice." }],
    ),
    [text, kept],
  );
  assert.deepEqual(
    currentComments([kept], [{ ...decision, alternative: "Other." }]),
    [],
  );
});

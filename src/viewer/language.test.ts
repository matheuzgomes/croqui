import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test, { afterEach } from "node:test";
import { fileURLToPath } from "node:url";
import { parseSync } from "vite";
import {
  currentLanguage,
  initialLanguage,
  revText,
  setLanguage,
  translate,
} from "./language.ts";
import en from "./messages/en.json" with { type: "json" };
import pt from "./messages/pt.json" with { type: "json" };

const viewerDir = path.dirname(fileURLToPath(import.meta.url));

afterEach(() => setLanguage("en"));

test("the reader's saved language wins over the browser's", () => {
  assert.equal(initialLanguage("en", "pt-BR"), "en");
  assert.equal(initialLanguage("pt", "en-US"), "pt");
});

test("without a valid saved language, a Portuguese browser reads Portuguese and any other reads English", () => {
  assert.equal(initialLanguage(undefined, "pt-BR"), "pt");
  assert.equal(initialLanguage(undefined, "pt"), "pt");
  assert.equal(initialLanguage(undefined, "es-AR"), "en");
  assert.equal(initialLanguage("fr", "pt-PT"), "pt");
});

test("translate follows the language the reader picked and fills each placeholder", () => {
  setLanguage("pt");
  assert.equal(currentLanguage(), "pt");
  assert.equal(translate("linesRange", { start: 4, end: 9 }), "Linhas 4–9");
  setLanguage("en");
  assert.equal(translate("linesRange", { start: 4, end: 9 }), "Lines 4–9");
});

test("translate leaves braces and dollar signs of a value as they are", () => {
  assert.equal(
    translate("replyDecision", { id: "{id} $& $1" }),
    "Decision {id} $& $1: I prefer the alternative.",
  );
});

test("a named rev is translated and a commit keeps its short SHA", () => {
  setLanguage("pt");
  assert.equal(revText("working"), "Sem commit");
  assert.equal(revText("staged"), "No stage");
  assert.equal(revText("unstaged"), "Fora do stage");
  assert.equal(revText("all"), "Todos os commits");
  assert.equal(revText("0123456789abcdef"), "0123456");
});

function placeholders(messages: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(messages).map(([key, value]) => [
      key,
      (value.match(/\{\w+\}/g) ?? []).toSorted(),
    ]),
  );
}

test("both languages have the same texts, with the same placeholders", () => {
  assert.deepEqual(placeholders(pt), placeholders(en));
});

const NAMES = new Set(["croqui", "PT", "EN"]);
const READ_ATTRIBUTES = new Set([
  "title",
  "aria-label",
  "aria-description",
  "alt",
  "placeholder",
  "content",
  "label",
  "submitLabel",
]);

type SyntaxNode = { type: string; start: number; [key: string]: unknown };

/** Texts a reader sees that a component writes out instead of taking from the messages. */
function writtenOutTexts(source: string, file: string) {
  const found: string[] = [];
  const keep = (node: SyntaxNode, value: string) => {
    const text = value.replace(/\s+/g, " ").trim();
    if (!/\p{L}{2}/u.test(text) || NAMES.has(text)) return;
    const line = source.slice(0, node.start).split("\n").length;
    found.push(`${file}:${String(line)} ${text}`);
  };
  const literals = (node: SyntaxNode) => {
    if (node.type === "Literal" && typeof node.value === "string")
      keep(node, node.value);
    if (node.type === "TemplateLiteral")
      for (const quasi of node.quasis as SyntaxNode[])
        keep(quasi, (quasi.value as { cooked: string }).cooked);
    if (node.type === "ConditionalExpression") {
      literals(node.consequent as SyntaxNode);
      literals(node.alternate as SyntaxNode);
    }
    if (node.type === "LogicalExpression") literals(node.right as SyntaxNode);
    if (node.type === "JSXExpressionContainer")
      literals(node.expression as SyntaxNode);
  };
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit);
    if (value === null || typeof value !== "object") return;
    const node = value as SyntaxNode;
    if (node.type === "JSXText") keep(node, node.value as string);
    if (node.type === "JSXElement" || node.type === "JSXFragment")
      for (const child of node.children as SyntaxNode[]) literals(child);
    if (
      node.type === "JSXAttribute" &&
      READ_ATTRIBUTES.has((node.name as { name: string }).name) &&
      node.value !== null
    )
      literals(node.value as SyntaxNode);
    Object.values(node).forEach(visit);
  };
  visit(parseSync(file, source).program);
  return found;
}

test("the scan for written-out texts sees JSX text, conditions, and labels", () => {
  const source = [
    "const a = <p>Try again</p>;",
    'const b = <b title={open ? "Hide" : t("show")}>{t("x")}</b>;',
    'const c = <i aria-label={`Step ${n}`} className="plain" />;',
  ].join("\n");
  assert.deepEqual(writtenOutTexts(source, "a.tsx"), [
    "a.tsx:1 Try again",
    "a.tsx:2 Hide",
    "a.tsx:3 Step",
  ]);
});

for (const file of readdirSync(viewerDir, { recursive: true, encoding: "utf8" })
  .filter((name) => name.endsWith(".tsx"))
  .toSorted()) {
  test(`${file} takes every text from the messages`, () => {
    const source = readFileSync(path.join(viewerDir, file), "utf8");
    assert.deepEqual(writtenOutTexts(source, file), []);
  });
}

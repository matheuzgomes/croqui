import type { ViewerElement, ViewerNode } from "./parseViewer.js";

export type Decision = { id: string; choice: string; alternative: string };

export type DecisionParts = {
  by: string | undefined;
  id: string | undefined;
  body: ViewerNode[];
  quote: ViewerNode[];
};

export function nodeText(node: ViewerNode): string {
  if (node.type === "text") return node.value;
  if (node.type === "reference") return node.annotation.text;
  if (node.type !== "element") return "";
  return node.children.map(nodeText).join("");
}

function meaningful(nodes: ViewerNode[]): ViewerNode[] {
  return nodes.filter(
    (node: ViewerNode) => node.type !== "text" || node.value.trim() !== "",
  );
}

function squash(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** The last quote, so the reasons above it may quote something too. */
function quoteOf(element: ViewerElement): ViewerElement | undefined {
  return element.children.findLast(
    (child: ViewerNode): child is ViewerElement =>
      child.type === "element" && child.tag === "blockquote",
  );
}

export function decisionParts(element: ViewerElement): DecisionParts {
  const quote = quoteOf(element);
  return {
    by: element.attrs.by,
    id: element.attrs.id,
    body: meaningful(
      element.children.filter((child: ViewerNode) => child !== quote),
    ),
    quote: quote === undefined ? [] : meaningful(quote.children),
  };
}

/** The text of blocks on one line, with a list's items apart. */
function blocksText(nodes: ViewerNode[]): string {
  const blocks = nodes.flatMap((node: ViewerNode) =>
    node.type === "element" && (node.tag === "ul" || node.tag === "ol")
      ? node.children
      : [node],
  );
  return squash(blocks.map(nodeText).join(" "));
}

function elementsIn(nodes: ViewerNode[]): ViewerElement[] {
  return nodes.flatMap((node: ViewerNode): ViewerElement[] => {
    if (node.type !== "element") return [];
    return [node, ...elementsIn(node.children)];
  });
}

function decisionElements(nodes: ViewerNode[]): ViewerElement[] {
  return elementsIn(nodes).filter(
    (element: ViewerElement) => element.tag === "decision",
  );
}

function choiceOf(parts: DecisionParts): string {
  const first = parts.body[0];
  return first === undefined ? "" : blocksText([first]);
}

export function agentDecisions(nodes: ViewerNode[]): Decision[] {
  return decisionElements(nodes).flatMap(
    (element: ViewerElement): Decision[] => {
      const parts = decisionParts(element);
      if (parts.by !== "agent") return [];
      return [
        {
          id: parts.id ?? "",
          choice: choiceOf(parts),
          alternative: blocksText(parts.quote),
        },
      ];
    },
  );
}

function decisionProblem(element: ViewerElement): string | undefined {
  const parts = decisionParts(element);
  const by = parts.by;
  const id = parts.id;
  if (by === undefined)
    return `Missing by. Write ::decision{by="agent" id="A"} or ::decision{by="user"}: agent or user`;
  if (by !== "agent" && by !== "user")
    return `Unknown by "${by}". Use agent or user`;
  if (by === "agent" && !id)
    return `The agent's decision needs an id, such as id="A": "${choiceOf(parts)}"`;
  if (parts.body.length === 0)
    return by === "agent"
      ? `Decision ${id} does not say what was chosen`
      : "A user's decision does not say what was chosen";
  if (by === "agent" && parts.quote.length === 0)
    return `Decision ${id} needs its alternative, in a > quote`;
  return undefined;
}

export function findDecisionProblem(nodes: ViewerNode[]): string | undefined {
  const decisions = decisionElements(nodes);
  for (const element of decisions) {
    const problem = decisionProblem(element);
    if (problem !== undefined) return problem;
  }
  const ids = decisions.flatMap((element: ViewerElement): string[] => {
    const id = element.attrs.id;
    return id === undefined ? [] : [id];
  });
  const repeated = ids.find(
    (id: string, index: number) => ids.indexOf(id) !== index,
  );
  return repeated === undefined
    ? undefined
    : `Two decisions have the id ${repeated}`;
}

import { getSingularPatch } from "@pierre/diffs";
import { PatchDiff } from "@pierre/diffs/react";
import { border, colors, flex, spacing, text, useTheme } from "maui";
import { style, useStyles } from "purse-styles";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { toUnifiedDiff } from "../normalizeDiff.js";
import {
  commentedLines,
  hashNumber,
  LineComment,
  lineNumbers,
  useLineComments,
} from "./lineComments.tsx";
import { diffLineText, pierreDiffOptions, pierreShell } from "./pierre.ts";
import { FilePath, renderDiffStat } from "./ChangesCard.tsx";
import { useText } from "./language.ts";
import { isSideBySide } from "./sideBySide.ts";

export function CodeDiff(props: { source: string; path?: string }) {
  const t = useText();
  const { resolvedTheme } = useTheme();
  const shell = useStyles(pierreShell);
  const headerClass = useStyles(diffHeader);
  const sidesClass = useStyles(diffSides);
  const path = props.path === undefined ? "diff" : props.path;
  const patch = toUnifiedDiff(props.source, path);
  const diff = useMemo(() => getSingularPatch(patch), [patch]);
  const comments = useLineComments(
    `fence:${hashNumber(props.source).toString(36)}`,
  );

  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = box.current;
    if (element === null) return;
    setWidth(element.clientWidth);
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const sideBySide = isSideBySide(diff, width);

  return (
    <div
      className={shell}
      data-file-path={path}
      data-diffmap-kind="diff"
      ref={box}
    >
      {props.path !== undefined && (
        <div className={headerClass}>
          <FilePath path={props.path} />
          {renderDiffStat(diff)}
        </div>
      )}
      {sideBySide && (
        <div className={sidesClass}>
          <span>{t("before")}</span>
          <span>{t("after")}</span>
        </div>
      )}
      <PatchDiff
        patch={patch}
        disableWorkerPool
        lineAnnotations={comments.diffAnnotations(path)}
        renderAnnotation={(annotation) => (
          <LineComment id={annotation.metadata} />
        )}
        options={{
          ...pierreDiffOptions({
            themeType: resolvedTheme,
            disableFileHeader: true,
            sideBySide,
          }),
          enableGutterUtility: true,
          hunkSeparators: "simple" as const,
          onGutterUtilityClick: (range) => {
            const { side = "additions", start, end } = commentedLines(range);
            comments.start({
              path,
              side,
              start,
              end,
              lineOffset: 0,
              lines: lineNumbers(start, end).flatMap(
                (line) => diffLineText(diff, side, line) ?? [],
              ),
              context: t("contextDocumentDiff"),
            });
          },
        }}
      />
    </div>
  );
}

const diffHeader = style(
  flex({
    direction: "row",
    alignItems: "center",
    justifyContent: "between",
    gap: 6,
  }),
  spacing.padding({ x: 6, y: 4 }),
  text({ size: "sm", color: "highContrast" }),
  { minWidth: 0 },
);

const diffSides = style(
  text({ size: "xs", fontWeight: 500, color: "lowContrast" }),
  border(["top", "bottom"], "border"),
  {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    backgroundColor: colors.gray[2],
    "& > span": { padding: "6px 16px" },
  },
);

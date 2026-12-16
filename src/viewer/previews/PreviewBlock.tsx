import { useState, type ReactNode } from "react";
import { colors, spacing, text } from "maui";
import { style, useStyles } from "purse-styles";
import { isHtmlRef, isUrlRef } from "../../parseFence.js";
import { fingerprint, type PreviewStoryInfo } from "../../preview/protocol.js";
import { fenceTitle, pierreShell } from "../pierre.js";
import { storyLabel, storyLabelFromId, useDiffmapConfig } from "./config.ts";
import { useText } from "../language.ts";
import { HtmlFrame } from "./HtmlFrame.tsx";
import { PreviewFrame } from "./PreviewFrame.tsx";
import { UrlFrame } from "./UrlFrame.tsx";

/** A `preview` fence: each story or HTML page it lists, live, side by side when they fit. */
export function PreviewBlock(props: {
  stories: string[];
  inlineHtml?: string;
  title: string | undefined;
}) {
  const page = usePreviewPage();
  const [catalog, setCatalog] = useState<Map<string, PreviewStoryInfo>>();
  const card = useStyles(pierreShell);
  const caption = useStyles(fenceTitle);
  const grid = useStyles(
    styles.grid,
    props.stories.length > 1 && styles.multiple,
  );
  const cell = useStyles(styles.cell);
  const name = useStyles(styles.name);
  const note = useStyles(styles.note);
  const htmlCell = (key: string, label: string, src: string) => (
    <div key={key} className={cell}>
      <div className={name}>{label}</div>
      <HtmlFrame src={src} label={label} />
    </div>
  );
  return (
    <figure className={card} data-diffmap-kind="preview">
      {props.title !== undefined && (
        <figcaption className={caption}>{props.title}</figcaption>
      )}
      {props.inlineHtml !== undefined ? (
        <div className={grid}>
          {htmlCell(
            "inline",
            props.title ?? "HTML",
            `/__diffmap/inline-html?${new URLSearchParams({ hash: fingerprint(props.inlineHtml) })}`,
          )}
        </div>
      ) : !props.stories.some((line) => isHtmlRef(line) || isUrlRef(line)) &&
        "message" in page ? (
        page.message
      ) : (
        <div className={grid}>
          {props.stories.map((id) => {
            if (isUrlRef(id))
              return (
                <div key={id} className={cell}>
                  <div className={name}>{urlLabel(id)}</div>
                  <UrlFrame url={id} label={urlLabel(id)} />
                </div>
              );
            if (isHtmlRef(id))
              return htmlCell(
                id,
                id.split("/").at(-1) ?? id,
                `/__diffmap/html/${encodedPath(id)}`,
              );
            const info = catalog?.get(id);
            const label =
              info === undefined ? storyLabelFromId(id) : storyLabel(info.name);
            return (
              <div key={id} className={cell}>
                <div className={name}>{label}</div>
                {"message" in page ? (
                  page.message
                ) : (
                  <PreviewFrame
                    page={page.url}
                    initialPath={[id]}
                    mode="live"
                    lazy
                    maxHeight={560}
                    label={label}
                    onReady={(stories) =>
                      setCatalog(
                        new Map(stories.map((story) => [story.id, story])),
                      )
                    }
                  />
                )}
                {info?.description !== undefined && (
                  <div className={note}>{info.description}</div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </figure>
  );
}

/** The preview page's URL, or why a block can't show live UI here. */
export function usePreviewPage(): { url: string } | { message: ReactNode } {
  const t = useText();
  const config = useDiffmapConfig();
  if (config === undefined) return { message: <Notice>{t("loading")}</Notice> };
  if ("error" in config)
    return {
      message: (
        <Notice>{t("previewConfigError", { error: config.error })}</Notice>
      ),
    };
  const url = config.config.previews?.local;
  if (url === undefined)
    return {
      message: <Notice>{t("previewConfigMissing")}</Notice>,
    };
  return { url };
}

/** `http://localhost:3000/settings` reads "localhost:3000/settings". */
function urlLabel(url: string) {
  const parsed = new URL(url);
  return `${parsed.host}${parsed.pathname === "/" ? "" : parsed.pathname}`;
}

function encodedPath(file: string) {
  return file.split("/").map(encodeURIComponent).join("/");
}

function Notice(props: { children: ReactNode }) {
  const className = useStyles(styles.notice);
  return <div className={className}>{props.children}</div>;
}

const styles = {
  grid: style({
    display: "grid",
    gridTemplateColumns: "1fr",
    gap: spacing.value(1),
    backgroundColor: colors.gray[4],
  }),
  multiple: style({
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  }),
  cell: style({
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    backgroundColor: colors.gray[1],
  }),
  name: style(
    text({ size: "xs", fontWeight: 500 }),
    spacing.padding({ x: 6, y: 3 }),
    {
      borderBottom: `1px solid ${colors.gray[4]}`,
    },
  ),
  note: style(
    text({ size: "xs", color: "lowContrast" }),
    spacing.padding({ x: 6, y: 3 }),
    { margin: 0, lineHeight: 1.5, borderTop: `1px solid ${colors.gray[4]}` },
  ),
  notice: style(
    text({ size: "sm", color: "lowContrast" }),
    spacing.padding({ all: 6 }),
  ),
};

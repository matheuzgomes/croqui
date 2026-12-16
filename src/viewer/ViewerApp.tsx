import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  backgroundColor,
  border,
  Close,
  colors,
  flex,
  flexItem,
  P,
  proseHtml,
  spacing,
  text,
} from "maui";
import { style, useStyles } from "purse-styles";
import { ALL, WORKING } from "../changes.js";
import type { ViewerDocument } from "../parseViewer.js";
import { ComarkView } from "./ComarkView.tsx";
import { SourceDiffPanel, type SourceSelection } from "./SourceDiffPanel.js";
import { CloseServerButton } from "./CloseServerButton.tsx";
import { StatusPage } from "./StatusPage.tsx";
import {
  setServerConnection,
  useServerConnection,
} from "./serverConnection.ts";
import {
  SpecContext,
  PageLinks,
  isMultiPage,
  type SpecNav,
} from "./specNav.tsx";
import { commentsKey, CommentsContext, useCommentStore } from "./comments.ts";
import { CopyCommentsButton } from "./CopyCommentsButton.tsx";
import { LanguageButton } from "./LanguageButton.tsx";
import { useText } from "./language.ts";
import { agentDecisions } from "../decisions.js";
import { commentHighlightStyle, PageComments } from "./PageComments.tsx";
import { DiffButton } from "./DiffButton.tsx";
import { TocButton } from "./TocButton.tsx";
import {
  hasTableOfContents,
  TableOfContents,
  TOC_SIDE_MARGIN_PX,
} from "./TableOfContents.tsx";

type ViewerMeta = {
  title: string;
  /** The served markdown file's absolute path. */
  file: string;
};

export function ViewerApp(props: {
  document: ViewerDocument;
  /** The spec this page belongs to. Its host remounts the viewer for each page. */
  spec?: SpecNav;
  /** Another page of the spec is loading; this one stays up until it is ready. */
  pageLoading?: boolean;
}) {
  const t = useText();
  const viewerDocument = props.document;
  const meta = useViewerMeta();
  const [selection, setSelection] = useState<SourceSelection>();
  const [showDiffPanel, setShowDiffPanel] = useState(false);
  const documentRev =
    viewerDocument.changeCards[0]?.rev ??
    viewerDocument.references.find((ref) => ref.rev !== undefined)?.rev ??
    ALL;
  const [panelRev, setPanelRev] = useState(documentRev);
  // A reference opens its own rev; a rev-less one opens uncommitted changes locally.
  const select = (next: SourceSelection) => {
    setSelection(next);
    setPanelRev(next.reference.rev ?? WORKING);
  };
  // The panel lists files in the order the rev's changes card asks them to be reviewed.
  const panelReview =
    viewerDocument.changeCards.find(
      (card) => card.rev === panelRev && card.review.length > 0,
    )?.review ?? NO_REVIEW;
  const body = useStyles(styles.body);
  const [shutDown, setShutDown] = useState(false);
  const parsedTitle =
    viewerDocument.headings.find((heading) => heading.level === 1)?.text ??
    "croqui";
  const spec = props.spec;
  const title = isMultiPage(spec)
    ? spec.title
    : meta !== undefined
      ? meta.title
      : parsedTitle;
  const tabTitle = isMultiPage(spec)
    ? `${spec.current.title} · ${spec.title}`
    : title;
  const shell = useStyles(styles.shell);
  const header = useStyles(styles.header);
  const heading = useStyles(styles.heading);
  const titleClass = useStyles(styles.title);
  const actions = useStyles(styles.actions);
  const article = useStyles(styles.article);
  const prose = useStyles(styles.prose);
  const column = useStyles(styles.column);
  const content = useStyles(
    proseHtml("md"),
    styles.content,
    commentHighlightStyle,
  );
  const contentRef = useRef<HTMLDivElement>(null);
  // localStorage is per origin, so the path names the page: a gist file, a GitHub spec, or a local server's page.
  // A spec page uses its own URL, which Copy comments reads back for every page.
  const comments = useCommentStore(
    commentsKey(spec?.href(spec.current) ?? window.location.pathname),
    agentDecisions(viewerDocument.nodes),
  );
  const reconnecting = useStyles(styles.reconnecting);
  const disconnected = useServerConnection() === "disconnected";
  const pageLoading = useDelayed(props.pageLoading === true, 150);
  const stage = useStyles(styles.stage);
  const articleRef = useRef<HTMLElement>(null);
  const hasToc = hasTableOfContents(viewerDocument.headings, spec);
  const [tocDrawerOpen, setTocDrawerOpen] = useState(false);
  useEffect(() => {
    document.title = tabTitle;
  }, [tabTitle]);

  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (id === "") return;
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);

  if (shutDown) {
    return (
      <StatusPage tone="neutral" icon={Close} title={t("serverClosed")}>
        <P>{t("serverClosedBody", { title })}</P>
      </StatusPage>
    );
  }

  return (
    <SpecContext.Provider value={spec}>
      <CommentsContext.Provider value={comments}>
        <div className={shell}>
          <header className={header}>
            <div className={heading}>
              {hasToc && (
                <TocButton
                  expanded={tocDrawerOpen}
                  onClick={() => setTocDrawerOpen(true)}
                />
              )}
              <div className={titleClass}>{title}</div>
              {pageLoading && (
                <ActivityIndicator size="xs" aria-label={t("loadingPage")} />
              )}
            </div>
            <div className={actions}>
              <CopyCommentsButton title={title} source={meta?.file} />
              <LanguageButton />
              <DiffButton
                pressed={showDiffPanel}
                onClick={() => setShowDiffPanel((open) => !open)}
              />
              {disconnected && (
                <div
                  className={reconnecting}
                  role="status"
                  title={t("serverStoppedHint")}
                >
                  <ActivityIndicator size="xs" variant="muted" />
                  {t("serverStopped")}
                </div>
              )}
              {!disconnected && (
                <CloseServerButton
                  onClick={() => {
                    setServerConnection("closed");
                    setShutDown(true);
                    // oxlint-disable-next-line typescript/no-floating-promises -- React click callbacks cannot await the server shutdown request.
                    void closeViewer();
                  }}
                />
              )}
            </div>
          </header>
          <div className={stage}>
            <div className={body} data-has-source-diffs={showDiffPanel}>
              <article ref={articleRef} className={article}>
                <div className={prose} data-has-toc={hasToc ? "true" : "false"}>
                  <div className={column}>
                    <div
                      ref={contentRef}
                      className={content}
                      data-diffmap-kind="page"
                    >
                      <ComarkView
                        document={viewerDocument}
                        selectedAnnotation={selection?.annotation}
                        onSelectAnnotation={(line) => {
                          setShowDiffPanel(true);
                          select({
                            annotation: line,
                            reference: line.references[0]!,
                          });
                        }}
                      />
                    </div>
                    <PageLinks />
                  </div>
                  <PageComments contentRef={contentRef} />
                  {hasToc && (
                    <TableOfContents
                      headings={viewerDocument.headings}
                      articleRef={articleRef}
                      drawerOpen={tocDrawerOpen}
                      onDrawerOpenChange={setTocDrawerOpen}
                    />
                  )}
                </div>
              </article>
              {showDiffPanel && (
                <SourceDiffPanel
                  rev={panelRev}
                  review={panelReview}
                  onRevChange={(rev) => {
                    // A focused reference's lines belong to its own rev.
                    setSelection(undefined);
                    setPanelRev(rev);
                  }}
                  selection={selection}
                  onSelect={select}
                  onClose={() => setShowDiffPanel(false)}
                />
              )}
            </div>
          </div>
        </div>
      </CommentsContext.Provider>
    </SpecContext.Provider>
  );
}

const NO_REVIEW: string[] = [];

function useViewerMeta() {
  const [meta, setMeta] = useState<ViewerMeta>();
  useEffect(() => {
    // oxlint-disable-next-line typescript/no-floating-promises -- React effects cannot await; this request owns the metadata update.
    void fetch("/__diffmap/meta")
      .then((response) => response.json())
      .then((value) => {
        // SAFETY: the diffmap CLI serves this shape from extractTitle.
        setMeta(value as ViewerMeta);
      });
  }, []);
  return meta;
}

/** True once `value` has stayed true for `ms`, so quick loads show nothing. */
function useDelayed(value: boolean, ms: number) {
  const [delayed, setDelayed] = useState(false);
  useEffect(() => {
    if (!value) return;
    const timer = setTimeout(() => setDelayed(true), ms);
    return () => {
      clearTimeout(timer);
      setDelayed(false);
    };
  }, [value, ms]);
  return value && delayed;
}

async function closeViewer() {
  await fetch("/__diffmap/shutdown", { method: "POST" });
}

const pageWidth = "1040px";

const styles = {
  shell: style(flex({ direction: "column" }), {
    width: "100%",
    height: "100vh",
    minWidth: 0,
    minHeight: 0,
    overflow: "hidden",
    backgroundColor: colors.gray[4],
  }),
  header: style(
    flex({ direction: "row", alignItems: "center", justifyContent: "between" }),
    spacing.padding({ x: 6, y: 3 }),
    flexItem({ size: "hug" }),
    border(["bottom"], "border"),
    {
      minWidth: 0,
      backgroundColor: backgroundColor.app,
    },
  ),
  heading: style(flex({ direction: "row", alignItems: "center", gap: 3 }), {
    minWidth: 0,
    flex: "1 1 auto",
  }),
  title: style(text({ size: "md", fontWeight: 600, color: "highContrast" }), {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  }),
  actions: style(flex({ direction: "row", alignItems: "center", gap: 3 }), {
    flexShrink: 0,
  }),
  stage: style(flex({ direction: "column" }), {
    position: "relative",
    flex: "1 1 auto",
    minWidth: 0,
    minHeight: 0,
  }),
  body: style({
    display: "grid",
    gridTemplateRows: "minmax(0, 1fr)",
    flex: "1 1 auto",
    minHeight: 0,
    minWidth: 0,
    overflow: "hidden",
    backgroundColor: backgroundColor.app,
    "--diffmap-columns": "minmax(0, 1fr)",
    "--diffmap-areas": '"article"',
    gridTemplateColumns: "var(--diffmap-columns)",
    gridTemplateAreas: "var(--diffmap-areas)",
    "&[data-has-source-diffs='true']": {
      "--diffmap-columns": "minmax(0, 1fr) minmax(0, 1fr)",
      "--diffmap-areas": '"article diff"',
    },
    "@media (max-width: 900px)": {
      gridTemplateColumns: "minmax(0, 1fr)",
      gridTemplateRows: "minmax(0, 1fr) auto",
      gridTemplateAreas: '"article" "diff"',
    },
  }),
  article: style(spacing.padding({ x: 12, y: 12 }), {
    gridArea: "article",
    flex: "1 1 auto",
    minWidth: 0,
    minHeight: 0,
    overflowY: "auto",
    backgroundColor: backgroundColor.app,
    // Scrollport size for the sticky gutter rail (`100cqh`).
    containerType: "size",
    "@media (max-width: 600px)": {
      paddingInline: spacing.value(6),
      paddingBlock: spacing.value(8),
    },
  }),
  prose: style({
    display: "grid",
    gridTemplateColumns: `minmax(0, 1fr) minmax(0, ${pageWidth}) minmax(0, 1fr)`,
    width: "100%",
    maxWidth: "none",
    minWidth: 0,
    "&[data-has-toc='true']": {
      gridTemplateColumns: `var(--diffmap-toc-columns, minmax(${String(TOC_SIDE_MARGIN_PX)}px, 1fr) minmax(0, ${pageWidth}) minmax(${String(TOC_SIDE_MARGIN_PX)}px, 1fr))`,
    },
    // Room on the left for the table of contents to show its names.
    "@container (min-width: 1328px)": {
      "--diffmap-toc-columns": `minmax(240px, 1fr) minmax(0, ${pageWidth}) minmax(${String(TOC_SIDE_MARGIN_PX)}px, 1fr)`,
    },
    "@media (max-width: 600px)": {
      "--diffmap-toc-columns": "0 minmax(0, 1fr) 0",
    },
  }),
  // The prose column: the page, then its links to the previous and next pages.
  column: style({
    gridColumn: "2 / 3",
    gridRow: "1",
    minWidth: 0,
  }),
  content: style({
    "& > :is(p, ul, ol, blockquote, h1, h2, h3, h4, h5, h6)": {
      maxWidth: "72ch",
    },
    "& > h2": { marginTop: spacing.value(16) },
    "& > h2:first-child": { marginTop: 0 },
    width: "100%",
    maxWidth: "none",
    minWidth: 0,
    // A long word such as a hostname breaks instead of widening a narrow page.
    overflowWrap: "break-word",
    "& h1, & h2, & h3, & h4, & h5, & h6": {
      scrollMarginTop: spacing.value(4),
    },
    "& ul > li[data-task]::before, & ol > li[data-task]::before": {
      content: "none",
    },
    // These fill the page's width; text keeps a shorter line.
    "& > :is([data-diffmap-kind='preview'], [data-diffmap-kind='gallery'], [data-diffmap-kind='html'], :has(> [data-diffmap-kind='flow']))":
      { width: "100%", minWidth: "100%", alignSelf: "center" },
    "& > :is([data-diffmap-kind='media'], :has(> [data-diffmap-kind='mermaid']))":
      {
        width: "max-content",
        minWidth: "100%",
        maxWidth: "100%",
        alignSelf: "center",
      },
  }),
  reconnecting: style(
    flex({ direction: "row", alignItems: "center", gap: 3 }),
    text({ size: "sm", color: "lowContrast" }),
    { whiteSpace: "nowrap" },
  ),
};

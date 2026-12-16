import { useEffect, useState } from "react";
import { File } from "@pierre/diffs/react";
import { useTheme } from "maui";
import { useStyles } from "purse-styles";
import {
  commentedLines,
  LineComment,
  useLineComments,
} from "./lineComments.tsx";
import { useText } from "./language.ts";
import { pierreFileOptions, pierreShell } from "./pierre.ts";

type FileExcerptPayload = {
  path: string;
  start: number;
  end: number;
  contents: string;
};

export function FileExcerpt(props: {
  path: string;
  start: number;
  end: number;
  fallback: string;
}) {
  const t = useText();
  const { resolvedTheme } = useTheme();
  const shell = useStyles(pierreShell);
  const excerpt = useFileExcerpt(props);
  const pierre = pierreFileOptions(resolvedTheme);
  const contents = excerpt === undefined ? props.fallback : excerpt.contents;
  const comments = useLineComments(
    `excerpt:${props.path}#${String(props.start)}-${String(props.end)}`,
  );

  return (
    <div className={shell} data-file-path={props.path} data-diffmap-kind="file">
      <File
        file={{ name: props.path, contents }}
        disableWorkerPool
        lineAnnotations={comments.fileAnnotations(props.path)}
        renderAnnotation={(annotation) => (
          <LineComment id={annotation.metadata} />
        )}
        options={{
          ...pierre,
          enableGutterUtility: true,
          onGutterUtilityClick: (range) => {
            const { start, end } = commentedLines(range);
            comments.start({
              path: props.path,
              side: undefined,
              start,
              end,
              // The excerpt numbers its lines from 1.
              lineOffset: props.start - 1,
              lines: contents.split(/\r?\n/).slice(start - 1, end),
              context: t("contextDocumentFile"),
            });
          },
        }}
      />
    </div>
  );
}

function useFileExcerpt(input: { path: string; start: number; end: number }) {
  const [excerpt, setExcerpt] = useState<FileExcerptPayload>();
  useEffect(() => {
    const params = new URLSearchParams({
      path: input.path,
      start: String(input.start),
      end: String(input.end),
    });
    void fetch(`/__diffmap/file?${params.toString()}`)
      .then((response) => {
        if (!response.ok) return undefined;
        return response.json();
      })
      .then((value) => {
        if (value === undefined) return;
        // SAFETY: the diffmap CLI serves FileExcerpt JSON for this route.
        setExcerpt(value as FileExcerptPayload);
      })
      .catch((cause) => {
        console.warn("diffmap file excerpt failed", cause);
      });
  }, [input.path, input.start, input.end]);
  return excerpt;
}

import type { ReactNode } from "react";
import {
  Button,
  Check,
  colors,
  radius,
  text,
  textFieldStyles,
  UserCheck,
} from "maui";
import { style, useStyles } from "purse-styles";
import type { Decision as DecisionType } from "../decisions.js";
import { useComments } from "./comments.ts";
import { useText } from "./language.ts";

/** One decision in the document: the agent's, with its alternative to prefer, or the user's. */
export function Decision(props: {
  decision: DecisionType | undefined;
  body: ReactNode[];
  quote: ReactNode[];
}) {
  const t = useText();
  const store = useComments();
  const { decision } = props;
  const saved = store.comments.find(
    (comment) =>
      decision !== undefined &&
      comment.anchor.kind === "decision" &&
      comment.anchor.id === decision.id,
  );
  const row = useStyles(styles.row);
  const mark = useStyles(styles.mark);
  const body = useStyles(styles.body);
  const other = useStyles(styles.other);
  const label = useStyles(styles.label);
  const input = useStyles(textFieldStyles.input({}), styles.note);
  return (
    <div
      className={row}
      data-decision={decision ? "agent" : "user"}
      data-preferred={saved !== undefined}
    >
      <div className={mark}>
        {decision ? decision.id : <UserCheck size="sm" aria-hidden />}
      </div>
      <div className={body}>
        {props.body}
        {!decision && props.quote.length > 0 && (
          <blockquote>{props.quote}</blockquote>
        )}
      </div>
      {decision && (
        <div className={other}>
          <span className={label}>
            {saved && <Check size="xs" />}
            {saved ? t("alternativePreferred") : t("alternative")}
          </span>
          {props.quote}
          {saved ? (
            <>
              <textarea
                className={input}
                aria-label={t("preferenceNote")}
                placeholder={t("preferenceNote")}
                rows={2}
                value={saved.body}
                onChange={(event) => store.update(saved.id, event.target.value)}
              />
              <Button
                variant="quiet"
                size="sm"
                onPress={() => store.remove(saved.id)}
              >
                {t("undo")}
              </Button>
            </>
          ) : (
            <Button
              size="sm"
              onPress={() => store.add({ kind: "decision", ...decision }, "")}
            >
              {t("preferAlternative")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

const styles = {
  row: style({
    display: "grid",
    gridTemplateColumns: "28px minmax(0, 1fr) minmax(0, 1fr)",
    columnGap: "20px",
    alignItems: "start",
    padding: "18px 0",
    borderTop: `1px solid ${colors.gray[5]}`,
    "&[data-decision='user']": {
      gridTemplateColumns: "28px minmax(0, 1fr)",
      padding: "10px 0",
    },
    "@container (max-width: 820px)": {
      gridTemplateColumns: "28px minmax(0, 1fr)",
    },
  }),
  mark: style(text({ size: "sm", fontWeight: 600 }), radius.sm, {
    display: "grid",
    placeItems: "center",
    minWidth: "28px",
    height: "28px",
    backgroundColor: colors.gray[3],
    color: colors.gray[11],
    "&:is([data-decision='agent'] > *)": {
      backgroundColor: colors.amber[4],
      color: colors.amber[12],
    },
  }),
  body: style({
    paddingTop: "2px",
    maxWidth: "62ch",
    "& > p": { margin: 0, color: colors.gray[11] },
    "& > p + p": { marginTop: "4px" },
    "& > p:first-child": { color: colors.gray[12] },
    "&:is([data-decision='agent'] > *) > p:first-child": { fontWeight: 600 },
    "&:is([data-preferred='true'] > *)": { opacity: 0.5 },
    "&:is([data-preferred='true'] > *) > p:first-child": {
      textDecoration: "line-through",
    },
    "& > blockquote": { margin: "6px 0 0" },
  }),
  other: style(radius.md, {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: "10px",
    padding: "12px 16px",
    backgroundColor: colors.gray[2],
    boxShadow: `inset 0 0 0 1px ${colors.gray[4]}`,
    "& p": { margin: 0 },
    "@container (max-width: 820px)": { gridColumn: "2", marginTop: "12px" },
    "&:is([data-preferred='true'] > *)": {
      backgroundColor: colors.amber[2],
      boxShadow: `inset 0 0 0 1px ${colors.amber[7]}`,
    },
  }),
  label: style(text({ size: "xs", fontWeight: 500, color: "lowContrast" }), {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    userSelect: "none",
  }),
  note: style({
    height: "auto",
    minHeight: "52px",
    width: "100%",
    resize: "vertical",
    fontFamily: "inherit",
  }),
};

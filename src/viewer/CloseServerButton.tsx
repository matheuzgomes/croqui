import { Button, Close, colors } from "maui";
import { style, useStyles } from "purse-styles";
import { useText } from "./language.ts";

const closeIcon = style({
  color: colors.red[9],
});

export function CloseServerButton(props: { onClick?: () => void }) {
  const t = useText();
  const iconClass = useStyles(closeIcon);
  return (
    <Button variant="default" onClick={props.onClick}>
      <Close className={iconClass} size="sm" />
      {t("closeServer")}
    </Button>
  );
}

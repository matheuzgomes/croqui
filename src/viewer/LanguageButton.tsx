import { colors, focusRing, radius, text } from "maui";
import { style, useStyles } from "purse-styles";
import { currentLanguage, setLanguage, useText } from "./language.ts";
import type { Language } from "./language.ts";

type LanguageOption = { code: Language; label: string; lang: string };

const options: LanguageOption[] = [
  { code: "pt", label: "PT", lang: "pt-BR" },
  { code: "en", label: "EN", lang: "en" },
];

export function LanguageButton() {
  const t = useText();
  const current = currentLanguage();
  const boxClass = useStyles(boxStyle);
  const itemClass = useStyles(itemStyle);
  return (
    <div role="group" aria-label={t("language")} className={boxClass}>
      {options.map((option: LanguageOption) => (
        <button
          key={option.code}
          type="button"
          className={itemClass}
          aria-pressed={current === option.code}
          lang={option.lang}
          onClick={() => setLanguage(option.code)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const boxStyle = style(radius.md, {
  display: "flex",
  flexShrink: 0,
  padding: "2px",
  gap: "2px",
  backgroundColor: colors.gray[3],
});

const itemStyle = style(
  text({ size: "xs", fontWeight: 500, color: "lowContrast" }),
  radius.sm,
  focusRing(),
  {
    border: 0,
    padding: "4px 8px",
    backgroundColor: "transparent",
    cursor: "pointer",
    "&[aria-pressed='true']": {
      backgroundColor: colors.gray[1],
      color: colors.gray[12],
      boxShadow: `0 0 0 1px ${colors.gray[5]}`,
    },
  },
);

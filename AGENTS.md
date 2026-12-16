# croqui

croqui is a local viewer for design documents, forked from productdoc 0.22.0 (MIT, see `LICENSE`). It serves a folder of Markdown pages on 127.0.0.1 and sends nothing to any other machine.

`README.md` and `README.pt-BR.md` stay short and say the same thing. The manual is in `docs/`: `documents.md` for the syntax, `viewer.md` for the commands and the page, `screens.md` for React screens, and `building.md` for the package.

## Rules

- Keep only the local viewer. Add no hosted mode, sharing, sign-in, telemetry, or self-update.
- Keep the Markdown syntax, the `/__diffmap/` routes, the `diffmap-` storage keys and the `data-diffmap-kind` attributes as they are. Existing documents and upstream fixes depend on them.
- Keep the original code around a change untouched, so an upstream fix still applies.
- Write strict TypeScript, without `any`, and with explicit types on exported functions.
- Return errors as values (`errore`). Only the two build scripts, `src/screens/build.ts` and `scripts/bundle.mjs`, may throw, each to its single `catch`.
- In texts the user reads, call the thing a "document" and the place it lives a "folder". The code calls it a "spec".
- Format with `oxfmt` and lint with `oxlint --deny-warnings`.

## Commands

- `node_modules/.bin/tsc --noEmit`
- `node_modules/.bin/oxlint --deny-warnings src scripts vite.viewer.config.ts bin.js`
- `npm test` builds the viewer and runs every test.

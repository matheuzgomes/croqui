# croqui

A local viewer for design documents, forked from productdoc 0.22.0 (MIT, see `LICENSE`). It serves a directory of Markdown pages on 127.0.0.1 and sends nothing anywhere else.

`README.md` and `README.pt-BR.md` stay short and say the same; the manual is in `docs/`.

## Rules

- The only viewer is the local one: no hosted modes, sharing, sign-in, telemetry or self-update.
- Keep the Markdown syntax, the `/__diffmap/` routes, the `diffmap-` storage keys and the `data-diffmap-kind` attributes as they are: existing documents and upstream fixes depend on them.
- Keep the original code around a change untouched, so an upstream fix still applies.
- TypeScript: strict, no `any`, explicit types on exported functions. Errors are returned as values (`errore`), not thrown; the two build scripts (`src/screens/build.ts`, `scripts/bundle.mjs`) may throw to their single `catch`.
- Format with `oxfmt` and lint with `oxlint --deny-warnings`.

## Commands

- `node_modules/.bin/tsc --noEmit`
- `node_modules/.bin/oxlint --deny-warnings src scripts vite.viewer.config.ts bin.js`
- `npm test` builds the viewer and runs every test.

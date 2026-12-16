# Running croqui

The commands below write `croqui` for `node dist/croqui/bin.js`.

## Run the viewer

You need Node.js 22 or newer.

```sh
croqui serve <dir>      # prints the address
croqui validate <dir>   # checks the pages without a server
croqui list             # running viewers
```

- `--port <n>`: the port to listen on (default: a free one).
- `--root <dir>`: the repository whose code the pages show (default: the current directory).

**Close server**, in the top right, stops the server; so do Ctrl+C and 24 hours without a page or source request.

`validate` uses the viewer's parser to check every page's Markdown, diagrams and annotations, and the names of the pages. It prints `valid: true` and the pages in order, or exits 1 with an error that names the page. It does not resolve source files or commits. It builds the React screens when the document has them.

A reference to lines, such as `[[src/store.ts#L10-L20]]`, opens in any language. A reference to a symbol and a click on a name in a TypeScript diff need the `typescript` package, which the bundle leaves out to stay small.

Request a page with `Accept: text/markdown` to read its source file:

```sh
curl -H 'Accept: text/markdown' http://127.0.0.1:<port>/write-through
```

## React screens

A `preview` fence can show `*.preview.tsx` files. `.product-doc/previews.json` names the commands that build them:

```json
{
  "build": "node <croqui>/lib/screens/build.js .product-doc",
  "watch": "node <croqui>/lib/screens/build.js .product-doc --watch"
}
```

The builder uses esbuild, the repository's own React, and its own Tailwind 3 or 4 when it has one. `.product-doc/stack.json` tells it the repository, the framework and the Tailwind version.

## Build the package

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run bundle
```

This writes `dist/croqui`, a folder that runs with Node alone (`node dist/croqui/bin.js serve <dir>`), for the operating system it was built on. It stays under 50 MB, which a test checks. `THIRD-PARTY.md` in it carries the license of every library inside.

`DIFFMAP_DEV=1 node bin.js serve <dir>` serves the viewer from `src/viewer` with reload, after `npm run build:lib`.

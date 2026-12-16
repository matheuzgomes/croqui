# Build croqui

You need Node.js 22 or newer.

## Build the package

```sh
npm ci --ignore-scripts --legacy-peer-deps
npm run bundle
```

The second command writes `dist/croqui`, a folder that needs only Node.js. Run it with `node dist/croqui/bin.js serve <dir>`.

The folder works only on the operating system that built it. A test fails when it goes over 50 MB. Its `THIRD-PARTY.md` holds the license of every library inside.

## Change the viewer and see the result

```sh
npm run build:lib
DIFFMAP_DEV=1 node bin.js serve <dir>
```

The second command serves the viewer from `src/viewer` and reloads the page when you change a file there.

## Change a text of the interface

The texts are in `src/viewer/messages/en.json` and `src/viewer/messages/pt.json`. Change both. A test fails when a component has a text written in its code.

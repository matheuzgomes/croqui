# Commands and the viewer

In this page, `croqui` stands for `node dist/croqui/bin.js`. croqui needs Node.js 22 or newer.

## Commands

| Command                 | What it does                                             |
| ----------------------- | -------------------------------------------------------- |
| `croqui serve <dir>`    | Serves the document on 127.0.0.1 and prints its address. |
| `croqui validate <dir>` | Checks the document without a server.                    |
| `croqui list`           | Lists the viewers that are running.                      |

- `--root <dir>` sets the repository that the pages take code from. `serve` and `validate` take it. Without it, croqui uses the current folder.
- `--port <n>` sets the port of `serve`. Without it, croqui picks a free one.

### What `serve` does while it runs

`serve` reloads a page when its file changes. When you add, remove, or retitle a page, it reloads all of them.

The server stops when you press **Close server**, when you press Ctrl+C, or after 24 hours without a request.

To read the Markdown of a page, request it with `Accept: text/markdown`:

```sh
curl -H 'Accept: text/markdown' http://127.0.0.1:<port>/write-through
```

### What `validate` checks

`validate` checks these parts of every page:

- The file name, the Markdown, and the diagrams.
- The references. The file, the lines, the symbol, and the commit must exist in the repository that `--root` names.
- The React screens, which it builds.

It prints `valid: true` and the pages in order. When it finds a problem, it names the page and exits with code 1.

## Pages

The viewer shows one page at a time. The list of pages and the headings of the current page are on the left. The links to the previous and the next page are at the bottom.

## Code

A reference opens the code in the Diff panel, beside the page. On a narrow window, the panel goes below the page. When a target has more than one reference, buttons above the code switch between them.

Each page has its own Diff panel. The button in the top right opens the first `changes` card of the page.

Cmd-click or Ctrl-click a TypeScript or JavaScript name in the panel to open its definition. **Back** returns to where you were. This feature and the references to symbols need the `typescript` package beside the viewer. The bundle leaves it out to stay small. References to lines work in any language without it.

## Comments

- To comment on text, select it and press **Comment**.
- To comment on a line of code, hover over the line and press **+**. Drag the **+** to take more than one line.
- To prefer the alternative of a decision, press **I prefer this one**. You can add a note.

Cmd-Enter or Ctrl-Enter saves a comment, and Escape cancels it. Your browser keeps the comments of each page, so they survive a reload.

**Copy reply** copies the comments and the preferences of every page as a numbered Markdown list. Each item has its location and the text or the lines it is about. Paste the list to the agent.

## Language

The **PT | EN** button sets the language of the buttons and of the copied reply. The document stays in the language you wrote it in.

Your browser keeps the choice. Until you choose, a browser in Portuguese gets Portuguese, and any other gets English.

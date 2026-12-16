# What a document can hold

A document is a folder of Markdown pages. Nothing here is required except the cover, `README.md`; use a part only when it helps the reader.

## Spec layout

A spec is a directory of Markdown pages:

```text
sessions-in-postgres/
  README.md               the cover, at /
  01-sessions-table.md    at /sessions-table
  02-write-through.md     at /write-through
  media/                  images and videos the pages show
```

- `README.md` is the cover. Its first `#` heading is the spec's title.
- Every other `.md` or `.mdx` file needs a number prefix, which sets its place:
  `2-` comes before `10-`. The rest of the name, the slug, is the page's URL,
  so renumbering pages keeps their links and comments. Two pages cannot share a
  slug, and `validate` and `serve` reject a page without a number.
- The viewer shows one page at a time, with the spec's pages and the current
  page's headings in the left gutter, and links to the previous and next page
  at the bottom. A page's first heading is its title in that list.
- A relative link to a page file, such as `[Phase 2](02-write-through.md#tests)`,
  opens that page, in the viewer and on GitHub.
- Each page keeps its own comments and Diff panel, which opens the page's first
  `changes` card. **Copy reply** copies the comments from every page,
  under each page's title.
- `serve` reloads a page when its file changes, and every page when you add,
  remove, or retitle one.

## Decisions

A decision the agent took alone shows its alternative beside it, with a button
for the reader to prefer it. Each preference joins the comments that **Copy
reply** copies.

```md
::decision{by="agent" id="A"}
The discount never covers the shipping.

Shipping is paid to another company, so the store would lose money.

> Apply the discount to the whole total.

::

::decision{by="user"}
One coupon per order.

> no stacking, we tried it and it was chaos

::
```

Leave a blank line between the quote and the closing `::`, or a formatter joins
them.

The first paragraph is what was chosen and the next ones say why. The last
quote is the alternative in an agent's decision, and the user's own words in a user's
one, where it may be left out. An agent's decision needs an `id`, unique in its
page. A saved preference is dropped when its decision is rewritten.

## Fences

| Fence info string                              | Viewer                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `mermaid`                                      | Beautiful Mermaid                                                                                    |
| `services`                                     | Animated service diagram you can play or step through                                                |
| `mermaid diff` or `services diff`              | The same diagram with [added and removed parts marked](#diagram-diffs)                               |
| `callstack` or `diff` containing `└──` / `├──` | Interactive stack rows, no file header                                                               |
| `diff` or `diff:path` with a file path         | Before and after side by side; one column on a narrow page or for a new file                         |
| `diff` with no path                            | Patch, no file header                                                                                |
| `changes` with a commit, range, or empty body  | Files changed card with a Review button; empty means uncommitted changes                             |
| `start:end:path`                               | File excerpt with its path as the header                                                             |
| `html`                                         | Trusted HTML from this file. The viewer does not sanitize it. Only use it for local files you wrote. |
| other langs                                    | Highlighted code with optional [titles, highlights, and notes](#highlight-lines-and-add-notes)       |

A `diff:path` fence may start with hunk headers, such as `@@ -95,3 +95,6 @@`, to
show the file's real line numbers. The counts are taken from the lines.

Fences keep whitespace. Use them for mermaid, call stacks, and diffs.

### Highlight lines and add notes

In a code fence, `{2,4-6}` after the language highlights those lines. Comment
lines at the bottom of the fence add notes that show on hover or keyboard focus:

````md
```ts {2-3}
function requestHandler(record: RecordInput) {
  const error = validateInput(record);
  if (error) return error;
  return existingService(record);
}
// [!note L2 validateInput] Returns an error when `name` is blank, otherwise undefined.
// [!note L3] Early return, so storage never sees an invalid record.
```
````

- `[!note L3]` or `[!note L3-L5]` notes a line range, shown as a blue snippet highlight.
- `[!note L3 save]` or `[!note L3-L5 save]` notes the first whole-word
  occurrence of `save` on each specified line, shown with a dotted underline.
- `[!note save]` applies fence-wide, matching the first whole-word occurrence
  on each line. A scoped note takes precedence over a fence-wide note for the
  same match. Matching is textual, not semantic symbol resolution.
- Start note lines with `//`, `#`, or `--`. The viewer removes them, so line
  numbers count only the code above. Backticks in a note render as code.
- A symbol that does not appear within its scope, overlapping line notes, or a line number
  outside the fence is a parse error. A note line above other code stays code.

Add `[Title]` after the language to show a title above the code, as in
` ```ts [src/request.ts] {2-3} `. Call stacks and `mermaid` fences take a
title the same way, as in ` ```mermaid diff [Request flow] `, or
`::callstack{title="Request flow"}` and `::mermaid{title="Request flow"}` in
MDC. A `services` fence uses its [start caption](#animated-service-diagrams)
instead.

Call stacks take the same highlights and notes, counting rows from the first.
Write their notes with `#`. A symbol note matches the row text you see, not
hidden references. Inside a linked row, symbol notes show on hover only; the
row itself keeps keyboard focus.

Run `croqui serve fixtures/code-notes` for an example.

## Images, videos, and galleries

Show screenshots and recordings with Markdown image syntax. Paths are relative
to the spec file.

```md
![The save button after the fix](media/save.png)
![Saving a record](media/save.mp4)
```

A `.mp4`, `.webm`, `.mov`, `.m4v`, or `.ogv` file renders as a video player;
anything else is an image. On its own line, it shows centered in a card, with
its alt text as the title row. A title, as in `![alt](path "title")`, shows on
hover.

Group related images and videos in a gallery, with the layout after `:::gallery`:

```md
:::gallery side-by-side
![Before](media/before.png)
![After](media/after.png)
:::
```

- `side-by-side` puts every item in one row, to compare before and after or one
  page at several widths.
- `grid` wraps items into rows, to scan states or variants.
- `carousel` shows one item at a time with Previous and Next (← and →), to step
  through a flow. Add a title after the layout, as in
  `:::gallery carousel [Saving a record]`; it stays in the title row while the
  current item's label changes below it.

Each item's alt text is its visible label. A gallery holds only images and
videos, and `::gallery{layout="grid"}` works too.

`serve` loads media from beside the spec.

Run `croqui serve fixtures/media` for an example.

## Animated service diagrams

A `services` fence shows services, their state, and the events they send each
other, then replays those events step by step. Readers press **Play**, step with
the arrow buttons or ← and →, or click the progress bar to jump to a step.

````md
```services
service Browser "login page"
  state cookie = none
service API "HTTP server" [[src/api.ts]]
  > Receives every request and routes it to a service.
  service Auth
    state attempts = 0
      > Failures since the last success. Five locks the account.
    table sessions
      | id | user | expires |

start "Alice logs in"
  > The API checks her password with Auth, then sets a session cookie.
step "The browser submits the form"
  Browser -> API: POST /login
step "The API asks Auth to verify"
  API -> Auth: verify(alice) [[src/api.ts#login]]
    > Sends the username and the password from the form.
  Auth.attempts = 1
    > Counted before the check, so a crash still counts as a failure.
  Auth.sessions += | s_81f | alice | 30 days |
step "The API sets the session cookie"
  API -> Browser: 200 Set-Cookie
  Browser.cookie = sid=s_81f
```
````

- `service <Name> "label"` declares a service. Indent a `service` line under
  another to nest it. Names are unique within the diagram.
- `state <key> = <value>` declares a value and its initial state. Indent it under
  its service. State is what you could inspect if you paused between steps, so
  give it one current value. A rule about how it changes goes in a `>` note, and
  a decision or permission goes in the step where it happens.
- `text <key>` declares Markdown the service holds, such as a checklist or a
  draft, written in indented `| ` lines under it. It supports paragraphs,
  bulleted and numbered lists, `[ ]` and `[x]` checklists, bold, italic, and
  inline code.
- `table <key>` declares records. The first indented `| a | b |` line is the
  header, and each later line is a row. The first column names each row, so it
  must be unique; a `|---|` separator line is ignored.
- `start "caption"` at column 0, before the first step, titles the whole
  diagram, such as `start "Alice logs in"`. It stays in the title row while the
  reader steps. A `>` line under it gives an overview of the whole process,
  shown under the title until the first step. A `services` fence takes no
  `[Title]`; the start caption is its title.
- `step "caption"` starts a step at column 0. The caption is required: a
  sentence that says what happens, shown under the title row above the
  controls. Indented lines
  under it are `From -> To: label` events and `Service.key = value` updates.
  A step's events travel one after another, in the order written, and the
  updates land when the last one arrives.
  - `Service.key = text` replaces a text; put `| ` lines under
    `Service.key =` for more than one line.
  - On a table, `Service.key[row].column = value` changes one cell,
    `Service.key += | … |` adds a row, and `Service.key -= row` removes one.
    A row must exist at that step for a change or removal to name it.
  - Changed values, text, cells, and added rows are highlighted while their
    step is current, and a removed row stays struck through for that step.
- A `>` line adds text to the line above it. Indent it further than that line;
  consecutive `>` lines join.
  - Under a service or state, it is a description: the name gets a dotted
    underline and the text shows in a tooltip on hover or focus.
  - Under `start` or a step, it explains the caption and shows under it.
  - Under an event or update, it is a note for that step. Notes appear in a
    column beside the diagram once the step's events land, each joined by a
    line to its event label or state row.
  - Under a service name on its own line in a step, it is a note on that
    service for the step, joined by a line to the service box.
- `%%` starts a comment line.
- Append `[[reference]]` to a `service` line or an event to link it to source.

Services must be declared before the first step, and updates may only change
declared state. [ELK](https://eclipse.dev/elk/) lays the services out left to
right, or top to bottom when that fits the column better, and routes one
connection between each pair of services that talk. A request and its reply
share that connection. Indentation is significant, so `services` has no MDC form.
See [the runnable examples](../fixtures/services/README.md).

## Diagram diffs

Add `diff` after `mermaid` or `services` to show a change in one diagram.
Start every line with `-` for the version before, `+` for the one after, or a
space for both, as in a call stack diff. Indentation starts after that column.

````md
```mermaid diff
 flowchart LR
   Client --> Handler
-  Handler --> Service
+  Handler --> Validate
+  Validate --> Service
```
````

The viewer draws every line once, so both versions share one layout. Nodes,
edges, sequence participants, and messages that only the version before has are red and
dashed; those only the version after has are green. A node whose label differs between
the versions is amber and shows its label after. Each version must also be
a valid diagram on its own. To relabel a node, declare it on its own line
(`-  B[Old]`, `+  B[New]`) so its edges are not drawn twice. In a diff,
`%% ref edge:<index>` counts edges as drawn: within each run of changed lines,
`+` lines come before `-` lines.

````md
```services diff
 service API
-  service SessionCache
-    state active = 0
+  service Sessions
 service Postgres
-  state sessions = not used
+  state sessions = 0 rows

 start "Sessions move to Postgres"
-step "API caches the session"
   API -> SessionCache: create(alice)
   SessionCache.active = 1
+step "Sessions writes the session"
   API -> Sessions: create(alice)
   Sessions -> Postgres: INSERT
   Postgres.sessions = 1 row
```
````

In a `services diff`, lines inside a `-` or `+` service or step take its
sign. The version before replays the unmarked and `-` lines and the version after
the unmarked and `+` lines, so a state row that differs shows the old value
struck through beside the new one. A `-` and a `+` declaration of the same state key
give each version its own starting value. Signed `| ` lines give a text or a
table each version's own lines or rows; a table's header has no sign. Where the
versions differ, a text shows the old version struck through above
the new one, and a table shows rows only the version before has in red, rows only the version after
has in green, and cells that differ with both values. Added and removed steps color their
segment of the progress bar, and their caption starts with **Added** or
**Removed**. See [the runnable examples](../fixtures/diagram-diffs/README.md).

## Link call stacks to source changes

Append a reference to a call stack line to link it. Paths are relative to `--root`.

- `[[path/to/file.ts#symbolName]]` links a TypeScript or JavaScript declaration,
  including qualified names such as `[[src/store.ts#Store.save]]`. Ambiguous
  names show the qualified names you can use instead.
- `[[path/to/file]]` links a whole file and `[[path/to/file#L12-L30]]` a line
  range. These work with any language.
- `[[<sha>:path/to/file#L12-L30]]` or `[[<sha>:path/to/file]]` links a change
  or an unchanged file in a commit. `<sha>` is a 7–40 character lowercase
  commit SHA, or a range `<sha>..<sha>`.

```callstack
 placeOrder [[src/orders/place.py#L12-L30]]
+└── redeemCoupon # one use per order [[a1b2c3d:src/orders/coupon.py#L8-L16]]
```

A reference without a commit opens the Diff panel on uncommitted changes
(working tree against HEAD), focused on that file or range. If the file has no
uncommitted changes, the panel shows the current file.

A commit reference opens the Diff panel on every file changed in that commit or
range, with a sticky header per file, scrolled to the linked file and lines.
Line numbers are the file's lines after the commit. If the file is unchanged,
the panel shows its source at that commit (or the destination of a range),
not the working tree. The file must exist there and the range must fit;
`serve` runs git and fails at startup otherwise. Deleted lines cannot
be referenced, and a commit cannot be combined with `#symbol`.

Multiple references on one stack line are allowed. The references are hidden in
the rendered stack, and linked rows support mouse clicks and keyboard activation.

A `changes` fence shows a commit's files as a card. Each row shows the file name
and +N −M. **Review** opens the Diff panel on all files; a row scrolls to that
file without expanding its unchanged lines.
An empty body (or `working`) means uncommitted changes.

Lines after the rev list the files to review, in order. The card shows those
first and folds the rest under a dimmed **N other files** row that expands and
collapses. Review opens the Diff panel in the same order. With no list, the card
shows every file.

List files a reviewer can skip after an `ignore:` line. They fold away with the
rest; with nothing to review, the card says no files are marked as important. When a commit's fence lists files, `serve` prints a warning naming each
changed file that is in neither list, so no file is left out by accident.
`serve` fails if a listed file is not changed in that commit.

````md
```changes
a1b2c3d
src/request.ts
src/validate.ts

ignore:
package-lock.json
```
````

References open in one shared panel beside the walkthrough. Selecting a stack
line or diagram element highlights it and scrolls the panel to the linked code
range. When a target has several references, buttons above the source viewer
select among them. On narrow windows the source panel sits below the walkthrough.
Documents without references keep the single-panel layout.

Malformed references produce a parse error.

Cmd-click (or Ctrl-click) a TypeScript or JavaScript symbol in the source panel
to open its definition, when the `typescript` package is installed beside the viewer. Use Back to retrace navigation and return to the reference.
Resolution uses the workspace's TypeScript configuration and current files.

Run `croqui serve fixtures/annotations` for an example
with commit references, multiple files, and unchanged context.

## Link Mermaid nodes and edges

Inside a Mermaid fence, add `%% ref node:<id> [[reference]]` to link a node or
participant, or `%% ref edge:<index> [[reference]]` to link an edge or sequence
message. Edge indices start at zero in declaration order. The same file, symbol,
and commit references work here. Keep one directive per target; append
multiple references to that directive when needed.

````md
```mermaid
flowchart LR
  A[Cart] -->|Valid coupon only| B[Orders]
  %% ref node:A [[src/cart.ts#Cart]]
  %% ref node:B [[a1b2c3d:src/orders.ts#L8-L16]]
  %% ref edge:0 [[a1b2c3d:src/cart.ts#L41-L52]]
```

```mermaid
sequenceDiagram
  participant App
  participant Store
  App->>Store: Save record
  %% ref node:Store [[src/store.ts#Store]]
  %% ref edge:0 [[src/store.ts#Store.save]]
```
````

Click a linked shape, edge line, or edge label, or focus it with Tab and press
Enter or Space. Directives are Mermaid comments, so they remain hidden and do
not change the diagram when rendered by other Mermaid tools. Missing diagram
targets display an error. See [the runnable example](../fixtures/references/README.md).

## Link from prose

Write any reference in a paragraph, list item, or table cell, such as
`See [[src/store.ts#Store.save]] for the write path.` or
`The check landed in [[a1b2c3d:src/orders.ts]].` It
renders as clickable inline code labeled with the file name and fragment
(`store.ts#Store.save`) and opens the same source panel. References inside code spans and link text stay
literal, so `` `[[path]]` `` shows the syntax itself.

## MDC

md4x Comark components map to the same views:

```md
::mermaid
flowchart TD
A --> B
::

::callstack
startServer
+└── createViteServer
::

::diff{path="src/cli.ts"}
--- a/src/cli.ts
+++ b/src/cli.ts
::

::file{path="src/cli.ts" start="1" end="20"}
::

::changes{rev="a1b2c3d"}
::

::html
<aside>Note.</aside>
::

::details{summary="How it works"}
Folded content: prose, lists, and any fence above.
::
```

`::details` folds its content under the `summary` label until the reader opens it.
`.md` and `.mdx` are both markdown. Curly braces in prose are plain text.

## Comments

Highlight text on the page and press **Comment** to leave a note beside it.
In a diff, file excerpt, or the Diff panel, hover a line and press the **+**
in the gutter, or drag it across several lines, to comment under those lines.
Comments save in your browser (localStorage, per page) and survive reloads.
**Copy reply** in the top right copies them all as a numbered Markdown list,
each with its location and the quoted text or lines, ready to paste to an
agent. ⌘/Ctrl-Enter saves a comment and Escape cancels it.

## Language

The **PT | EN** button in the top right picks the language of the viewer's own
texts and of the copied reply. The choice is saved in the browser; until there
is one, a browser in Portuguese reads Portuguese and any other reads English.
The document stays in the language it was written in. The texts live in
`src/viewer/messages/`, and a test fails when a component writes one out.

# What a document can hold

This page lists the syntax that croqui reads. A document needs only a `README.md`. Every other part is optional.

To see the commands and the controls of the page, read [Commands and the viewer](viewer.md).

## Files and pages

A document is a folder of Markdown pages:

```text
sessions-in-postgres/
  README.md               the cover, at /
  01-sessions-table.md    at /sessions-table
  02-write-through.md     at /write-through
  media/                  images and videos that the pages show
```

- `README.md` is the cover. Its first `#` heading is the title of the document.
- Every other `.md` or `.mdx` file needs a number prefix, which sets its place. `2-` comes before `10-`.
- The rest of the file name is the URL of the page. You can renumber a page and keep its links and comments.
- Two pages cannot share a name after the number. `validate` and `serve` reject the document when they do, or when a page has no number.
- The first heading of a page is its title in the list of pages.
- A relative link to a page file, such as `[Phase 2](02-write-through.md#tests)`, opens that page in the viewer and on GitHub.

## Decisions

A decision block records one choice and says who made it. `by="agent"` marks a choice that the agent made alone. `by="user"` marks a choice that the user made.

```md
::decision{by="agent" id="A"}
The discount never covers the shipping.

Another company charges for the shipping, so the store would pay that discount.

> Apply the discount to the whole total.

::

::decision{by="user"}
One coupon per order.

> no stacking, we tried it and it was chaos

::
```

| Part             | In an agent's decision                                       | In a user's decision                        |
| ---------------- | ------------------------------------------------------------ | ------------------------------------------- |
| `id`             | Required. Each `id` is unique in its page.                   | Not needed.                                 |
| First paragraph  | The choice.                                                  | The choice.                                 |
| Next paragraphs  | The reasons.                                                 | The reasons.                                |
| Last quote (`>`) | The alternative, with a button that lets the reader pick it. | The user's own words. You can leave it out. |

Leave a blank line between the quote and the closing `::`. Without it, a Markdown formatter moves the `::` into the quote.

When you rewrite a decision, the viewer drops the preference that the reader saved for it.

## Code and diffs

| Fence                                               | What the viewer shows                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `diff:path`, or `diff` with a file path in it       | The code before and after, side by side. A narrow page or a new file gets one column.          |
| `diff` without a path                               | The patch, without a file header.                                                              |
| `start:end:path`                                    | Those lines of the file, under its path.                                                       |
| `changes`                                           | A card with the files that a commit changed. See [Changes cards](#changes-cards).              |
| `callstack`, or `diff` that contains `└──` or `├──` | A call stack. See [Call stacks](#call-stacks).                                                 |
| `mermaid`                                           | A Mermaid diagram.                                                                             |
| `services`                                          | A diagram of services that plays step by step. See [Service diagrams](#service-diagrams).      |
| `mermaid diff` or `services diff`                   | One diagram with the added and removed parts marked. See [Diagram diffs](#diagram-diffs).      |
| `preview` or `flow`                                 | Live screens. See [Live screens](#live-screens).                                               |
| `html`                                              | The HTML, unsanitized. Use it only for HTML that you wrote.                                    |
| Any other language                                  | Highlighted code, with optional [titles, highlights, and notes](#titles-highlights-and-notes). |

A `diff:path` fence can start with a hunk header, such as `@@ -95,3 +95,6 @@`. The viewer then shows the real line numbers of the file. It counts the lines itself, so the counts in the header can be wrong.

### Titles, highlights, and notes

This fence has a title, two highlighted lines, and two notes:

````md
```ts [src/request.ts] {2-3}
function requestHandler(record: RecordInput) {
  const error = validateInput(record);
  if (error) return error;
  return existingService(record);
}
// [!note L2 validateInput] Returns an error when `name` is blank, otherwise undefined.
// [!note L3] Early return, so storage never sees an invalid record.
```
````

- `[Title]` after the language shows a title above the code.
- `{2,4-6}` after the language highlights those lines.
- `[!note L3]` and `[!note L3-L5]` add a note to a range of lines.
- `[!note L3 save]` and `[!note L3-L5 save]` add a note to the first whole word `save` on each of those lines.
- `[!note save]` does the same on every line of the fence. A note with lines wins over a note without them.

Write the notes at the end of the fence. Start each one with `//`, `#`, or `--`. The viewer removes note lines, so line numbers count only the code above them. A note line that has code below it stays code.

The reader sees a note on hover or keyboard focus. Backticks in a note show as code.

The viewer matches the text of a word. It does not resolve symbols. `validate` reports an error in these cases:

- The word is not on the lines that the note names.
- Two line notes overlap.
- A line number is outside the fence.

Mermaid and call stack fences take a `[Title]` in the same way, as in ` ```mermaid diff [Request flow] `. A `services` fence takes its title from [its `start` line](#service-diagrams).

For an example, run `croqui serve fixtures/code-notes`.

## References to code

A reference names a file, a range of lines, a symbol, or a commit. The viewer shows it as a link, and a click opens the code in the Diff panel. Paths are relative to `--root`.

| Reference                        | What it opens                                                              |
| -------------------------------- | -------------------------------------------------------------------------- |
| `[[path/to/file]]`               | The whole file.                                                            |
| `[[path/to/file#L12-L30]]`       | A range of lines.                                                          |
| `[[path/to/file.ts#Store.save]]` | A TypeScript or JavaScript declaration. It needs the `typescript` package. |
| `[[<sha>:path/to/file]]`         | The file in a commit.                                                      |
| `[[<sha>:path/to/file#L12-L30]]` | A range of lines in a commit.                                              |

`<sha>` is a lowercase commit SHA of 7 to 40 characters, or a range such as `a1b2c3d..e4f5a6b`.

- **Without a commit**, the panel shows the uncommitted changes of the file. If the file has none, the panel shows the current file.
- **With a commit**, the panel shows every file that the commit changed and scrolls to the one you named. Line numbers are the ones after the commit. If the commit did not change the file, the panel shows the file as it was in that commit.

A commit cannot go with a symbol, and you cannot reference a deleted line. When the file or the lines do not exist in the commit, `serve` stops with an error. When a symbol name is ambiguous, the error lists the full names to use.

### In prose

Write a reference in a paragraph, a list item, or a table cell. `See [[src/store.ts#Store.save]] for the write path.` shows `store.ts#Store.save` as a link.

A reference inside a code span or a link text stays as plain text.

### In a Mermaid diagram

Link a node or a participant with `%% ref node:<id> [[reference]]`. Link an edge or a message with `%% ref edge:<index> [[reference]]`. Edges count from zero, in the order you declare them.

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

Write one `%% ref` line for each target. That line can hold more than one reference. Other Mermaid tools read `%%` lines as comments, so the diagram does not change there. A target that does not exist shows an error.

For an example, see [the references fixture](../fixtures/references/README.md).

## Call stacks

Each row is a call. Add a reference at the end of a row to link it:

```callstack
 placeOrder [[src/orders/place.py#L12-L30]]
+└── redeemCoupon # one use per order [[a1b2c3d:src/orders/coupon.py#L8-L16]]
```

- A row can hold more than one reference. The viewer hides them and makes the row a link.
- `+` and `-` mark added and removed rows.
- Rows take the same highlights and notes as code, and count from one. Start each note with `#`.
- A note on a word matches the text that you see in the row, not the hidden reference.

For an example with commits and more than one file, run `croqui serve fixtures/annotations`.

## Changes cards

A `changes` fence shows the files of a commit, with the lines added and removed in each:

````md
```changes
a1b2c3d
src/request.ts
src/validate.ts

ignore:
package-lock.json
```
````

- The first line is a commit or a range. Leave the fence empty, or write `working`, to show the uncommitted changes.
- The next lines are the files to review, in order. Without them, the card shows every file.
- The files after `ignore:` are the ones that a reviewer can skip.
- The card folds every file that you do not list to review under **N other files**.

`serve` prints a warning for each changed file that is in neither list. It stops with an error when you list a file that the commit did not change.

## Service diagrams

A `services` fence shows services, their state, and the events that they send to each other. The reader plays the events step by step.

````md
```services
service Browser "login page"
  state cookie = none
service API "HTTP server" [[src/api.ts]]
  > Receives every request and routes it to a service.
  service Auth
    state attempts = 0
      > Failures since the last success. Five lock the account.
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

Indentation sets what belongs to what. Declare every service and its state before the first step. A step can change only the state that you declared.

### Services and state

| Line                     | What it declares                                                                                                                        |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| `service <Name> "label"` | A service. Indent it under another service to nest it. Each name is unique in the diagram.                                              |
| `state <key> = <value>`  | A value and where it starts. The key has no spaces.                                                                                     |
| `text <key>`             | Markdown that the service holds, in indented `\| ` lines. It takes paragraphs, lists, checklists, bold, italic, and inline code.        |
| `table <key>`            | Records, in indented `\| a \| b \|` lines. The first line is the header. The first column names the row, so each value in it is unique. |

### Steps

- `start "caption"` is the title of the diagram. Write it before the first step, without indentation.
- `step "caption"` starts a step, without indentation. The caption is required.
- `From -> To: label` sends an event. The events of a step travel one after another.
- `Service.key = value` changes a state or a text when the last event arrives. For a text with more than one line, put `| ` lines under `Service.key =`.
- `Service.key[row].column = value` changes one cell of a table.
- `Service.key += | … |` adds a row, and `Service.key -= row` removes one.

While a step is current, the viewer highlights what it changed and strikes through the rows it removed.

### Notes, comments, and links

A `>` line adds text to the line above it. Indent it further than that line. Consecutive `>` lines join.

| Where the `>` line is                     | Where the reader sees it                                 |
| ----------------------------------------- | -------------------------------------------------------- |
| Under a service or a state                | In a tooltip, on hover or keyboard focus.                |
| Under `start` or `step`                   | Under the caption.                                       |
| Under an event or an update               | Beside the diagram, after the events of the step arrive. |
| Under a service name on its own in a step | Beside the diagram, joined by a line to the service.     |

- `%%` starts a comment line.
- A `[[reference]]` at the end of a `service` line or an event links it to code.

[ELK](https://eclipse.dev/elk/) sets the position of the services. The viewer draws one connection between two services, and a request and its reply share it.

For more examples, see [the services fixture](../fixtures/services/README.md).

## Diagram diffs

Add `diff` after `mermaid` or `services` to show a change in one diagram. The first column of each line says which version has it:

- `-` marks a line that exists only before.
- `+` marks a line that exists only after.
- A space marks a line that both versions have.

The indentation of the diagram starts after that column. Each version must also be a valid diagram alone.

````md
```mermaid diff
 flowchart LR
   Client --> Handler
-  Handler --> Service
+  Handler --> Validate
+  Validate --> Service
```
````

In a Mermaid diff, removed parts are red and dashed, and added parts are green. A node with a new label is amber and shows the new label.

To change the label of a node, declare the node on its own line, as in `-  B[Old]` and `+  B[New]`. Otherwise, the viewer draws its edges twice. `%% ref edge:<index>` counts the edges in the order the viewer draws them. Within each run of changed lines, that order puts `+` lines before `-` lines.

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

In a services diff:

- The lines inside a `-` or `+` service or step take its sign.
- A `-` and a `+` line for the same state give each version its own starting value.
- `| ` lines with a sign give a text or a table different lines in each version. The header of a table has no sign.
- When a value differs, the old value is struck through beside the new one.
- The caption of a changed step starts with **Added** or **Removed**, and its part of the progress bar has the matching color.

For more examples, see [the diagram diffs fixture](../fixtures/diagram-diffs/README.md).

## Live screens

A `preview` fence shows screens side by side. A `flow` fence shows one screen that moves from state to state:

````md
```preview [The sign-in screen]
media/SignIn.preview.tsx#Empty
media/SignIn.preview.tsx#WrongPassword
```

```flow [Signing in]
media/SignIn.preview.tsx#Empty
  media/SignIn.preview.tsx#Filled: Fill in email and password
    media/SignIn.preview.tsx#SignedIn: Sign in
    media/SignIn.preview.tsx#WrongPassword: Sign in with the wrong password
```
````

- Each line names an export of a `*.preview.tsx` file. The path is relative to the folder of the document.
- In a `flow`, indent a state under the state it follows. Write the action that leads to it after the colon.
- A line of a `preview` can also be an HTML file, such as `media/email.html`, or a URL.

React screens need a build. To set it up, follow [Show React screens](screens.md).

## Images, videos, and galleries

Use Markdown image syntax. Paths are relative to the page file.

```md
![The save button after the fix](media/save.png)
![Saving a record](media/save.mp4)
```

A `.mp4`, `.webm`, `.mov`, `.m4v`, or `.ogv` file shows as a video. On its own line, an image or a video gets a card, and its alt text is the title of the card. A title in the syntax, as in `![alt](path "title")`, shows on hover.

A gallery groups images and videos. The word after `:::gallery` sets the layout:

```md
:::gallery side-by-side
![Before](media/before.png)
![After](media/after.png)
:::
```

| Layout         | What the reader sees                                                                                              |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `side-by-side` | Every item in one row.                                                                                            |
| `grid`         | The items in rows.                                                                                                |
| `carousel`     | One item at a time, with **Previous** and **Next**. It can take a title: `:::gallery carousel [Saving a record]`. |

The alt text of each item is its label. A gallery holds only images and videos.

For an example, run `croqui serve fixtures/media`.

## Components

You can write most fences as a component, which starts with `::` and a name:

```md
::mermaid{title="Request flow"}
flowchart TD
A --> B
::

::callstack{title="Request flow"}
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

::gallery{layout="grid"}
![Before](media/before.png)
::

::html
<aside>Note.</aside>
::

::details{summary="How it works"}
Folded content: prose, lists, and any fence above.
::
```

`::details` exists only as a component. It folds its content under the `summary` text until the reader opens it. `services` exists only as a fence, because its indentation has meaning.

`.md` and `.mdx` files take the same syntax. Curly braces in prose are plain text.

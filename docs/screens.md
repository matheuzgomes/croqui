# Show React screens

Follow these steps once for each repository whose screens you want to show. After them, `preview` and `flow` fences show your `*.preview.tsx` files.

The repository needs its own React installed. Storybook comes with croqui.

1. Create a `.product-doc` folder in the folder that holds your documents. The build finds every `*.preview.tsx` file in that folder and below it.

2. Write `.product-doc/previews.json` with the commands that build the screens. Replace `<croqui>` with the path of `dist/croqui`:

   ```json
   {
     "build": "node <croqui>/lib/screens/build.js .product-doc",
     "watch": "node <croqui>/lib/screens/build.js .product-doc --watch"
   }
   ```

   `validate` runs `build`, and `serve` runs `watch`.

3. Write `.product-doc/stack.json` to describe the repository:

   ```json
   {
     "repo": "/path/to/repository",
     "framework": "vite",
     "tailwind": "4"
   }
   ```

   `repo` and `framework` are required. Use `"next"` as the `framework` of a Next.js repository. `tailwind` is `"3"`, `"4"`, or `null`. The build uses the Tailwind that the repository has installed.

4. Write `.product-doc/previews.html`:

   ```html
   <!doctype html>
   <html>
     <head>
       <title>Previews</title>
     </head>
     <body>
       <div id="root"></div>
       <script type="module" src="./previews.tsx"></script>
     </body>
   </html>
   ```

5. Write `.product-doc/previews.tsx`. Import the global CSS of the application here:

   ```tsx
   import { createRoot } from "react-dom/client";
   import { setProjectAnnotations } from "@storybook/react";
   import { PreviewRoute } from "product-doc/preview";

   setProjectAnnotations([]);
   const files = import.meta.glob("../**/*.preview.tsx");
   createRoot(document.getElementById("root")!).render(
     <PreviewRoute files={files} />,
   );
   ```

6. Write `.product-doc/local/aliases.mjs`. The build reads the `@/*` path from `tsconfig.json`. List any other alias here:

   ```js
   export default [];
   ```

7. Write a preview file beside a document, such as `media/Buy.preview.tsx`. Each export is one screen:

   ```tsx
   import { Button } from "@/Button";

   export default { component: Button };
   export const Plain = {};
   ```

8. Add a `preview` fence to the document, with one line for each screen:

   ````md
   ```preview [The buy button]
   media/Buy.preview.tsx#Plain
   ```
   ````

9. Run `croqui validate <dir>`. It builds the screens and prints the error when the build fails.

To show a path from screen to screen, see [Live screens](documents.md#live-screens).

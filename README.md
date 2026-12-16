<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/croqui-dark.svg">
    <img src="docs/images/croqui-light.svg" alt="croqui" width="640">
  </picture>
</p>

<p align="center">Read a design before anyone writes the code, and answer it.</p>

<p align="center">English | <a href="README.pt-BR.md">Português</a></p>

A coding agent writes the design in Markdown. croqui opens it in your browser and shows three things: what the agent decided alone, what you decided, and the code before and after.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/decisions-en-dark.png">
  <img src="docs/images/decisions-en-light.png" alt="Three decisions the agent took alone, each with its alternative beside it. The reader prefers the alternative of decision B and wrote why.">
</picture>

If you prefer the alternative, press **I prefer this one**. You can also comment on any text or line of code. **Copy reply** copies it all, ready to paste to the agent.

If the change needs a diagram, you can play it step by step:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/diagram-en-dark.png">
  <img src="docs/images/diagram-en-light.png" alt="Cart, Orders and Coupons, with the new parts in green and the order total going from $120 to $108.">
</picture>

You see the code that matters side by side:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/code-en-dark.png">
  <img src="docs/images/code-en-light.png" alt="A function before and after the change, side by side.">
</picture>

croqui runs on your machine and sends nothing to anyone. It has no account, no sharing, and no telemetry.

## Try it

You need Git and Node.js 22 or newer.

```sh
git clone https://github.com/matheuzgomes/croqui
cd croqui
npm ci --ignore-scripts --legacy-peer-deps
npm run bundle
node dist/croqui/bin.js serve examples/coupons
```

The last command prints an address. Open it in your browser.

The `dist/croqui` folder needs only Node.js and stays under 50 MB. You can copy it to any machine with the same operating system.

## Write a document

A document is a folder with a `README.md`. This is how you write a decision:

```md
::decision{by="agent" id="A"}
The discount never covers the shipping.

Another company charges for the shipping, so the store would pay that discount.

> Apply the discount to the whole total.

::
```

See the [whole example](examples/coupons/README.md), [everything a document can hold](docs/documents.md) and [every command](docs/viewer.md).

## Credits

croqui is a fork of [productdoc](https://github.com/tanishqkancharla/productdoc) 0.22.0, by Tanishq Kancharla. [MIT license](LICENSE).

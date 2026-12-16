<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/croqui-dark.svg">
    <img src="docs/images/croqui-light.svg" alt="croqui" width="640">
  </picture>
</p>

<p align="center">Read a design before the code exists, and answer it.</p>

<p align="center">English | <a href="README.pt-BR.md">Português</a></p>

A coding agent writes the design in Markdown. croqui opens it in the browser and shows what the agent decided alone, what you decided, and the code before and after.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/decisions-en-dark.png">
  <img src="docs/images/decisions-en-light.png" alt="Three decisions the agent took alone, each with its alternative beside it. The reader prefers the alternative of decision B and wrote why.">
</picture>

Prefer an alternative, comment on any line, then press **Copy reply** and paste it to the agent.

When the change needs a diagram, it plays step by step:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/diagram-en-dark.png">
  <img src="docs/images/diagram-en-light.png" alt="Cart, Orders and Coupons, with the new parts in green and the order total going from $120 to $108.">
</picture>

Code shows side by side, only where it matters:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/code-en-dark.png">
  <img src="docs/images/code-en-light.png" alt="A function before and after the change, side by side.">
</picture>

It runs on your machine and sends nothing anywhere: no account, no sharing, no telemetry.

## Try it

You need Git and Node.js 22 or newer.

```sh
git clone https://github.com/matheuzgomes/croqui
cd croqui
npm ci --ignore-scripts --legacy-peer-deps
npm run bundle
node dist/croqui/bin.js serve examples/coupons
```

`dist/croqui` runs with Node alone and stays under 50 MB, so you can copy it anywhere on the same operating system.

## Write a document

A document is a folder with a `README.md`. A decision looks like this:

```md
::decision{by="agent" id="A"}
The discount never covers the shipping.

Shipping is paid to another company, so the store would lose money.

> Apply the discount to the whole total.

::
```

See the [whole example](examples/coupons/README.md), [everything a document can hold](docs/documents.md) and [every command](docs/running.md).

## Credits

croqui is a fork of [productdoc](https://github.com/tanishqkancharla/productdoc) 0.22.0, by Tanishq Kancharla. [MIT license](LICENSE).

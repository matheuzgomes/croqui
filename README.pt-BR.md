<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/croqui-dark.svg">
    <img src="docs/images/croqui-light.svg" alt="croqui" width="640">
  </picture>
</p>

<p align="center">Leia o design antes de alguém escrever o código, e responda.</p>

<p align="center"><a href="README.md">English</a> | Português</p>

Um agente de código escreve o design em Markdown. O croqui abre no navegador e mostra três coisas: o que o agente decidiu sozinho, o que você decidiu e o código antes e depois.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/decisions-pt-dark.png">
  <img src="docs/images/decisions-pt-light.png" alt="Três decisões que o agente tomou sozinho, cada uma com a alternativa ao lado. Quem lê preferiu a alternativa da decisão B e escreveu o motivo.">
</picture>

Se preferir a alternativa, clique em **Prefiro esta**. Também dá para comentar qualquer texto ou linha de código. O botão **Copiar resposta** copia tudo, é só colar para o agente.

Se a mudança pedir um diagrama, você acompanha passo a passo:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/diagram-pt-dark.png">
  <img src="docs/images/diagram-pt-light.png" alt="Carrinho, Pedidos e Cupons, com as partes novas em verde e o total do pedido indo de R$ 120 para R$ 108.">
</picture>

O código que importa aparece lado a lado:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/code-pt-dark.png">
  <img src="docs/images/code-pt-light.png" alt="Uma função antes e depois da mudança, lado a lado.">
</picture>

O croqui roda na sua máquina e não manda nada para fora. Não tem conta, compartilhamento nem telemetria.

## Experimente

Você precisa do Git e do Node.js 22 ou mais novo.

```sh
git clone https://github.com/matheuzgomes/croqui
cd croqui
npm ci --ignore-scripts --legacy-peer-deps
npm run bundle
node dist/croqui/bin.js serve examples/cupons
```

O último comando mostra um endereço. Abra no navegador.

A pasta `dist/croqui` só precisa do Node.js e fica abaixo de 50 MB. Dá para copiar para qualquer máquina com o mesmo sistema operacional.

## Escreva um documento

Um documento é uma pasta com um `README.md`. Uma decisão fica assim:

```md
::decision{by="agent" id="A"}
O desconto não vale para o frete.

Quem cobra o frete é outra empresa, e a loja pagaria esse desconto.

> Aplicar o desconto no total do pedido.

::
```

Veja o [exemplo inteiro](examples/cupons/README.md) e, em inglês, [tudo o que um documento aceita](docs/documents.md) e [todos os comandos](docs/viewer.md).

## Créditos

O croqui é um fork do [productdoc](https://github.com/tanishqkancharla/productdoc) 0.22.0, de Tanishq Kancharla. [Licença MIT](LICENSE).

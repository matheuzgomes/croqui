# Cupom no checkout

A loja vai aceitar um cupom por pedido. O cliente digita o código no carrinho e vê o desconto antes de pagar.

## Decidi sozinho

Se preferir a alternativa, clique no botão dela. **A e B mudam o que o cliente vê.**

::decision{by="agent" id="A"}
Cupom vencido perde o desconto, e o pedido continua.

O cliente lê o motivo e ainda consegue pagar. Quem não ler o aviso paga o preço cheio.

> Travar o pedido até o cliente tirar o cupom.

::

::decision{by="agent" id="B"}
O desconto não vale para o frete.

Quem cobra o frete é outra empresa, e a loja pagaria esse desconto.

> Aplicar o desconto no total do pedido.

::

::decision{by="agent" id="C"}
O cupom é conferido de novo no pagamento.

Ele pode vencer entre o carrinho e o pagamento.

> Confiar na conferência feita no carrinho.

::

## Você decidiu

::decision{by="user"}
Um cupom por pedido.

> sem acumular, já tentamos e virou bagunça

::

::decision{by="user"}
Por enquanto os cupons são criados na mão, sem tela de administração.

::

## Antes e depois

```services diff
 service Carrinho
+  state cupom = nenhum
 service Pedidos
   state total = R$ 120
+service Cupons
+  state usos = 1

 start "Do carrinho ao pedido"
+step "O carrinho pergunta se o cupom vale"
+  Carrinho -> Cupons: confere(BEMVINDO10)
+  Carrinho.cupom = BEMVINDO10
 step "O cliente paga"
   Carrinho -> Pedidos: fecha o pedido
+step "O pedido confere de novo e aplica o desconto"
+  Pedidos -> Cupons: usa(BEMVINDO10)
+  Cupons.usos = 0
+  Pedidos.total = R$ 108
```

## Código proposto

As linhas em verde são uma proposta, ninguém escreveu ainda. **As decisões A e B estão nesta função.**

```diff:src/orders/total.py
@@ -18,6 +18,9 @@
 def order_total(order: Order) -> Money:
     items = sum(item.price for item in order.items)
-    return items + order.shipping
+    coupon = order.coupon
+    if coupon is None or coupon.expired:
+        return items + order.shipping
+    return items - coupon.discount(items) + order.shipping
```

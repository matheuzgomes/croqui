# Coupons at checkout

The store starts to accept one coupon per order. The customer types the code in the cart, and the discount shows before payment.

## I decided alone

Click the alternative when you prefer it. **A and B change what the customer sees.**

::decision{by="agent" id="A"}
An expired coupon keeps the order and drops the discount.

The customer reads why and can still pay. In exchange, a distracted one pays full price.

> Block the order until the customer removes the coupon.

::

::decision{by="agent" id="B"}
The discount never covers the shipping.

Shipping is paid to another company, so the store would lose money.

> Apply the discount to the whole total.

::

::decision{by="agent" id="C"}
The coupon is checked again at payment.

It may expire between the cart and the payment.

> Trust the check made in the cart.

::

## You decided

::decision{by="user"}
One coupon per order.

> no stacking, we tried it and it was chaos

::

::decision{by="user"}
Coupons are created by hand for now, with no admin screen.

::

## Before and after

```services diff
 service Cart
+  state coupon = none
 service Orders
   state total = $120
+service Coupons
+  state uses = 1

 start "From the cart to the order"
+step "The cart asks whether the coupon is valid"
+  Cart -> Coupons: check(WELCOME10)
+  Cart.coupon = WELCOME10
 step "The customer pays"
   Cart -> Orders: place the order
+step "The order checks again and takes the discount"
+  Orders -> Coupons: redeem(WELCOME10)
+  Coupons.uses = 0
+  Orders.total = $108
```

## Proposed code

Green is proposed and not written yet. **This is where decisions A and B live.**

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

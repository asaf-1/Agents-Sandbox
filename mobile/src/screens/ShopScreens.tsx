// The gear shop: the products, one product (with the customer's own price
// after their loyalty discount, and Add to cart), the cart (change how many,
// then pay from an account, once per payment key), the customer's orders,
// and one order with its lines. testIDs as on the website's shop pages
// (web/src/pages/ProductsPage.tsx, ProductDetailPage.tsx, CartPage.tsx,
// ShopOrdersPage.tsx, ShopOrderPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  Activity,
  Cpu,
  Database,
  Minus,
  Network,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCart,
  Vault,
  type LucideIcon,
} from "lucide-react-native";
// The bank's calls, the loader, money, the shared parts, the look.
import { BankError, listAccounts } from "../api";
import {
  addToCart,
  checkout,
  getCart,
  getOrder,
  getProduct,
  listOrders,
  listProducts,
  setQuantity,
} from "../shopApi";
import { useLoad } from "../useLoad";
import { longDay, money, newPaymentKey, percent } from "../money";
import {
  Button,
  Choice,
  Empty,
  ErrorText,
  Header,
  Line,
  Loading,
  Row,
  Screen,
  Section,
  SmallButton,
  text,
} from "../components/ui";
import { ACCOUNT_ICONS } from "./HomeScreen";
import { colors, fonts } from "../theme";
import type { MoreStack } from "../navigation";

// The navigation every shop screen uses.
type MoreNav = NativeStackNavigationProp<MoreStack>;

// One icon per shop category, like the website's (CategoryIcon in
// web/src/components/icons.tsx); a category added later gets Compute's.
const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Compute: Cpu,
  Storage: Vault,
  Network: Network,
  Security: ShieldCheck,
  Observability: Activity,
  Data: Database,
};
function categoryIcon(category: string): LucideIcon {
  return CATEGORY_ICONS[category] ?? Cpu;
}

// An order's status in words.
const ORDER_STATUS: Record<string, string> = {
  placed: "Placed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  refunded: "Refunded",
};

// --- The products ---------------------------------------------------------------------

export function ProductsScreen() {
  const navigation = useNavigation<MoreNav>();
  const { data, error, refreshing, pull } = useLoad(listProducts);
  return (
    <Screen
      testID="products-page"
      header={<Header title="Products" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="products-error" message={error} />
      {!data ? (
        <Loading testID="products-loading" />
      ) : (
        data.products.map((p) => (
          <Row
            key={p.id}
            testID={`product-row-${p.id}`}
            icon={categoryIcon(p.category)}
            title={p.name}
            subtitle={`${p.category} · ${p.stock > 0 ? `${p.stock} in stock` : p.status}`}
            chevron
            onPress={() => navigation.navigate("Product", { productId: p.id })}
            right={
              <Text style={styles.price}>
                {money(Math.round(p.price * 100))}
              </Text>
            }
          />
        ))
      )}
    </Screen>
  );
}

// --- One product ------------------------------------------------------------------------

export function ProductScreen() {
  const navigation = useNavigation<MoreNav>();
  const { productId } = useRoute<RouteProp<MoreStack, "Product">>().params;
  const { data, error, reload } = useLoad(() => getProduct(productId));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);

  // "In your cart: …" is about this visit: leaving the screen clears it, so
  // coming back after paying doesn't show a cart that is empty now.
  useFocusEffect(
    useCallback(
      () => () => {
        setAdded(null);
        setProblem(null);
      },
      [],
    ),
  );

  // Put one in the cart.
  async function add() {
    setBusy(true);
    setProblem(null);
    setAdded(null);
    try {
      const cart = await addToCart(productId, 1);
      setAdded(
        `In your cart: ${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"}.`,
      );
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  const product = data?.product;
  return (
    <Screen
      testID="product-page"
      header={
        <Header
          title={product?.name ?? "Product"}
          onBack={() => navigation.goBack()}
        />
      }
    >
      <ErrorText testID="product-error" message={error} />
      {!data || !product ? (
        <Loading testID="product-loading" />
      ) : (
        <>
          <Text style={text.small}>{product.category}</Text>
          <Text style={text.big} testID="product-your-price">
            {money(data.yourPriceCents ?? product.listPriceCents)}
          </Text>
          {data.yourPriceCents !== undefined &&
          data.yourPriceCents < product.listPriceCents ? (
            <Text style={text.small} testID="product-list-price">
              List price {money(product.listPriceCents)} · your loyalty discount{" "}
              {percent(data.loyalty?.basisPoints ?? 0, false)}
            </Text>
          ) : null}
          <Line
            label="Stock"
            value={
              product.stock > 0 ? `${product.stock} in stock` : product.status
            }
            testID="product-stock"
          />
          <Line
            label="In your cart"
            value={String(data.inCart ?? 0)}
            testID="product-in-cart"
          />
          <ErrorText testID="product-add-error" message={problem} />
          {added ? (
            <Text style={styles.ok} testID="product-added">
              {added}
            </Text>
          ) : null}
          <Button
            testID="buy-add"
            title="Add to cart"
            icon={ShoppingCart}
            busy={busy}
            onPress={add}
          />
          <Button
            testID="product-to-cart"
            title="Go to the cart"
            kind="ghost"
            onPress={() => navigation.navigate("Cart")}
          />
        </>
      )}
    </Screen>
  );
}

// --- The cart -----------------------------------------------------------------------------

export function CartScreen() {
  const navigation = useNavigation<MoreNav>();
  const { data, setData, error, refreshing, pull } = useLoad(async () => {
    const [cart, accounts] = await Promise.all([getCart(), listAccounts()]);
    return { cart, accounts: accounts.accounts };
  });
  // One payment key per cart total shown: a second press is a replay.
  const total = data?.cart.totalCents ?? 0;
  const paymentKey = useMemo(() => newPaymentKey(), [total]);
  const [accountId, setAccountId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const account =
    data?.accounts.find((a) => a.id === accountId) ?? data?.accounts[0];

  // Change how many of a product (0 takes it out).
  async function change(productId: string, quantity: number) {
    if (!data) return;
    setProblem(null);
    try {
      setData({ ...data, cart: await setQuantity(productId, quantity) });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    }
  }

  // Pay, then open the new order in the cart's place (Back from it goes to
  // where the customer was before the cart, not to an empty cart).
  async function pay() {
    if (!data || !account) return;
    setBusy(true);
    setProblem(null);
    try {
      const { order } = await checkout(
        { accountId: account.id, expectedTotalCents: data.cart.totalCents },
        paymentKey,
      );
      navigation.replace("Order", { orderId: order.id });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="cart-page"
      header={<Header title="Cart" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="cart-error" message={error} />
      {!data ? (
        <Loading testID="cart-loading" />
      ) : data.cart.lines.length === 0 ? (
        <Empty
          testID="cart-empty"
          icon={ShoppingCart}
          title="Your cart is empty"
          text="Add something from Products."
        >
          <Button
            testID="cart-to-products"
            title="Open Products"
            kind="ghost"
            onPress={() => navigation.navigate("Products")}
          />
        </Empty>
      ) : (
        <>
          {/* Each line: how many, with - and +. */}
          {data.cart.lines.map((l) => (
            <View
              key={l.productId}
              testID={`cart-line-${l.productId}`}
              style={styles.line}
            >
              <View style={styles.grow}>
                <Text style={styles.name}>{l.name}</Text>
                <Text style={text.small}>
                  {money(l.unitPriceCents)} each · {money(l.lineTotalCents)}
                </Text>
              </View>
              <SmallButton
                testID={`cart-minus-${l.productId}`}
                title=""
                label={`One less ${l.name}`}
                icon={Minus}
                onPress={() => void change(l.productId, l.quantity - 1)}
              />
              <Text style={styles.qty} testID={`cart-qty-${l.productId}`}>
                {l.quantity}
              </Text>
              <SmallButton
                testID={`cart-plus-${l.productId}`}
                title=""
                label={`One more ${l.name}`}
                icon={Plus}
                onPress={() => void change(l.productId, l.quantity + 1)}
              />
            </View>
          ))}

          {/* The totals. */}
          <Line
            label="Items"
            value={String(data.cart.itemCount)}
            testID="cart-count"
          />
          <Line
            label="Subtotal"
            value={money(data.cart.subtotalCents)}
            testID="cart-subtotal"
          />
          {data.cart.discountCents > 0 ? (
            <Line
              label={`Loyalty discount (${percent(data.cart.discountBasisPoints, false)})`}
              value={`−${money(data.cart.discountCents)}`}
              testID="cart-discount"
            />
          ) : null}
          <Line
            label="Total"
            value={money(data.cart.totalCents)}
            testID="cart-total"
          />

          {/* Pay from which account. */}
          <Section>Pay from</Section>
          {data.accounts.map((a) => (
            <Choice
              key={a.id}
              testID={`checkout-from-${a.id}`}
              chosen={a.id === account?.id}
              icon={ACCOUNT_ICONS[a.kind]}
              title={a.name}
              subtitle={`${money(a.balanceCents)} available`}
              onPress={() => setAccountId(a.id)}
            />
          ))}
          <ErrorText testID="checkout-error" message={problem} />
          <Button
            testID="checkout-pay"
            title={`Pay ${money(data.cart.totalCents)}`}
            busy={busy}
            onPress={pay}
          />
        </>
      )}
    </Screen>
  );
}

// --- Orders -------------------------------------------------------------------------------

export function OrdersScreen() {
  const navigation = useNavigation<MoreNav>();
  const { data, error, refreshing, pull } = useLoad(listOrders);
  return (
    <Screen
      testID="shop-orders-page"
      header={<Header title="Your orders" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="shop-orders-error" message={error} />
      {!data ? (
        <Loading testID="shop-orders-loading" />
      ) : data.orders.length === 0 ? (
        <Empty
          testID="shop-orders-empty"
          icon={Package}
          title="No orders yet"
          text="Orders you place show here."
        />
      ) : (
        data.orders.map((o) => (
          <Row
            key={o.id}
            testID={`shop-order-row-${o.id}`}
            icon={Package}
            title={`Order ${o.number}`}
            subtitle={`${ORDER_STATUS[o.status]} · ${o.itemCount} ${o.itemCount === 1 ? "item" : "items"} · ${longDay(o.createdAt)}`}
            chevron
            onPress={() => navigation.navigate("Order", { orderId: o.id })}
            right={<Text style={styles.price}>{money(o.totalCents)}</Text>}
          />
        ))
      )}
    </Screen>
  );
}

export function OrderScreen() {
  const navigation = useNavigation<MoreNav>();
  const { orderId } = useRoute<RouteProp<MoreStack, "Order">>().params;
  const { data, error } = useLoad(() => getOrder(orderId));
  const order = data?.order;
  return (
    <Screen
      testID="shop-order-page"
      header={
        <Header
          title={order ? `Order ${order.number}` : "Order"}
          onBack={() => navigation.goBack()}
        />
      }
    >
      <ErrorText testID="shop-order-error" message={error} />
      {!order ? (
        <Loading testID="shop-order-loading" />
      ) : (
        <>
          <Line
            label="Status"
            value={ORDER_STATUS[order.status]}
            testID="shop-order-status"
          />
          <Line label="Paid from" value={order.accountNumber} />
          <Line label="Placed" value={longDay(order.createdAt)} />
          <Section>What's in it</Section>
          {(order.lines ?? []).map((l) => (
            <Line
              key={l.productId}
              label={`${l.quantity} × ${l.name}`}
              value={money(l.lineTotalCents)}
              testID={`shop-order-line-${l.productId}`}
            />
          ))}
          <Line label="Subtotal" value={money(order.subtotalCents)} />
          {order.discountCents > 0 ? (
            <Line label="Discount" value={`−${money(order.discountCents)}`} />
          ) : null}
          <Line
            label="Total"
            value={money(order.totalCents)}
            testID="shop-order-total"
          />
          {order.refundedCents > 0 ? (
            <Line
              label="Refunded"
              value={money(order.refundedCents)}
              testID="shop-order-refunded"
            />
          ) : null}
          <Button
            testID="shop-order-to-orders"
            title="All your orders"
            kind="ghost"
            onPress={() => navigation.navigate("Orders")}
          />
        </>
      )}
    </Screen>
  );
}

// Prices, the cart's lines, and good news.
const styles = StyleSheet.create({
  price: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  grow: { flex: 1 },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  qty: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 16,
    minWidth: 22,
    textAlign: "center",
  },
  ok: {
    color: colors.up,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 12,
  },
});

// The app's calls for the gear shop: the products, one product, the cart,
// checkout (once per payment key) and the customer's orders. The same
// addresses the website uses (web/src/api.ts, web/src/bankApi.ts).

// The shared call helper.
import { request, type MoneyAccount } from "./api";

// One product in the shop's list.
export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: string;
}

// One product in full, with the customer's own price and how many are in
// their cart.
export interface ShopProductDetail {
  product: {
    id: string;
    name: string;
    category: string;
    listPriceCents: number;
    stock: number;
    status: "Available" | "Backordered";
  };
  yourPriceCents?: number;
  inCart?: number;
  loyalty?: { basisPoints: number };
}

// One line of the cart.
export interface CartLine {
  productId: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  buyable: boolean;
}

// The cart and its totals.
export interface Cart {
  lines: CartLine[];
  itemCount: number;
  subtotalCents: number;
  discountBasisPoints: number;
  discountCents: number;
  totalCents: number;
}

// An order, and its lines when asked for one.
export type ShopOrderStatus =
  "placed" | "packed" | "shipped" | "delivered" | "refunded";
export interface ShopOrder {
  id: string;
  number: string;
  status: ShopOrderStatus;
  accountNumber: string;
  itemCount: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  refundedCents: number;
  createdAt: string;
  lines?: {
    productId: string;
    name: string;
    quantity: number;
    lineTotalCents: number;
  }[];
}

// The shop's own products (never a test's own: they are not listed).
export function listProducts(): Promise<{ products: Product[] }> {
  return request("/api/products");
}

// One product, with the customer's price.
export function getProduct(id: string): Promise<ShopProductDetail> {
  return request(`/api/bank/shop/products/${encodeURIComponent(id)}`);
}

// The cart.
export function getCart(): Promise<Cart> {
  return request("/api/bank/shop/cart");
}

// Put a product in the cart.
export function addToCart(productId: string, quantity: number): Promise<Cart> {
  return request("/api/bank/shop/cart", "POST", { productId, quantity });
}

// Change how many of a product are in the cart (0 takes it out).
export function setQuantity(
  productId: string,
  quantity: number,
): Promise<Cart> {
  return request(
    `/api/bank/shop/cart/${encodeURIComponent(productId)}`,
    "PATCH",
    { quantity },
  );
}

// Pay for the cart from one account, once per payment key. The total the
// customer saw goes too, so a price that changed meanwhile is refused.
export function checkout(
  input: { accountId: string; expectedTotalCents: number },
  paymentKey: string,
): Promise<{ order: ShopOrder; account: MoneyAccount }> {
  return request("/api/bank/shop/checkout", "POST", input, {
    "Idempotency-Key": paymentKey,
  });
}

// The customer's orders, and one order with its lines.
export function listOrders(): Promise<{ orders: ShopOrder[] }> {
  return request("/api/bank/shop/orders");
}
export function getOrder(id: string): Promise<{ order: ShopOrder }> {
  return request(`/api/bank/shop/orders/${encodeURIComponent(id)}`);
}

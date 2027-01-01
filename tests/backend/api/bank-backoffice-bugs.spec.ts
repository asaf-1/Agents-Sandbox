// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../framework/helpers/flags";
// The bank helpers: people, money, the shop and its back office.
import {
  DEMO,
  balanceOf,
  buy,
  moveOrder,
  refundOrder,
  ownProduct,
  signIn,
  signUpCustomer,
  uniqueRunKey,
  type ShopOrder,
} from "../../../framework/helpers/bank";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The back office's three planted bugs, each armed for one run key only.
// Without the flag each one is refused, which api-bank-backoffice.spec.ts
// checks. No two tests share data: each test makes a product of its own
// (ownProduct) and touches only that one.

test.describe("The shop back office's planted bugs", () => {
  // The refund never asks whether it already happened.
  test("bankShopRefundTwice: the same order is refunded twice", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "with bankShopRefundTwice armed: two refunds of its own product's order both 200; refundedCents twice the total; the balance up by the total once too many",
    );
    const runKey = uniqueRunKey("shop-refund-twice");
    await armFlags(request, runKey, { bankShopRefundTwice: true });
    const admin = await playwright.request.newContext({ baseURL });
    const adminApi = new BankApi(admin);
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    await signUpCustomer(request, "Double Refund Customer");
    const { order, account } = await buy(request, product.id);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const refunded = await refundOrder(admin, order.id, { runKey });
      expect(refunded.status(), await refunded.text()).toBe(200);
    }
    const after = (
      await (await adminApi.staff.getStaffShopOrder(order.id)).json()
    ).order as ShopOrder;
    fact("refundedCents", after.refundedCents);
    expect(after.refundedCents).toBe(2 * order.totalCents);
    expect(await balanceOf(request, account.id)).toBe(
      account.balanceCents + order.totalCents,
    );
    await admin.dispose();
  });

  // Any step from any step.
  test("bankShopStatusSkip: an order jumps to delivered and back to packed", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "with bankShopStatusSkip armed: placed -> delivered 200, then delivered -> packed 200",
    );
    const runKey = uniqueRunKey("shop-status-skip");
    await armFlags(request, runKey, { bankShopStatusSkip: true });
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    await signUpCustomer(request, "Skipped Customer");
    const { order } = await buy(request, product.id);

    const jumped = await moveOrder(admin, order.id, "delivered", runKey);
    expect(jumped.status(), await jumped.text()).toBe(200);
    expect((await jumped.json()).order.status).toBe("delivered");
    const back = await moveOrder(admin, order.id, "packed", runKey);
    expect(back.status(), await back.text()).toBe(200);
    expect((await back.json()).order.status).toBe("packed");
    await admin.dispose();
  });

  // The refund asks "staff?" instead of "Admin?".
  test("bankShopSupportRefund: read-only Support refunds an order", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "with bankShopSupportRefund armed: Support's refund of its own product's order is 200 and the order is refunded; moving it is still 403",
    );
    const runKey = uniqueRunKey("shop-support-refund");
    await armFlags(request, runKey, { bankShopSupportRefund: true });
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    await signUpCustomer(request, "Support Refund Customer");
    const { order } = await buy(request, product.id);

    const support = await playwright.request.newContext({ baseURL });
    await signIn(support, DEMO.support);
    expect(
      (await moveOrder(support, order.id, "packed", runKey)).status(),
    ).toBe(403);
    const refunded = await refundOrder(support, order.id, { runKey });
    expect(refunded.status(), await refunded.text()).toBe(200);
    expect((await refunded.json()).order.status).toBe("refunded");
    await support.dispose();
    await admin.dispose();
  });
});

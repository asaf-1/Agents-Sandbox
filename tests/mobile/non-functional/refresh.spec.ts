// Pull to refresh in the bank's phone app: pulling a screen down at its top asks
// the bank again, and scrolling down and back up never does. The app had the
// test runner app's bug, fixed on 2026-12-20 (framework/mobile/pullToRefresh.ts
// says what it was and how it is seen). Every screen of the app scrolls with one
// shared part (Screen in mobile/src/components/ui.tsx); two long ones are
// checked here: Practice, a tab, and Products, a screen behind More.

// The run key; the bank's port; leaving the app; signing in; the customer; the
// check and the relay; the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { bankPort, forwardBank } from "../../../framework/mobile/adb";
import {
  bringAppBack,
  closeApp,
  testIDOf,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import { signUpCustomer } from "../../../framework/mobile/bankApi";
import { expectOnlyPullsRefresh } from "../../../framework/mobile/pullToRefresh";
import { Relay } from "../../../framework/mobile/relay";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { PracticePage } from "../../../framework/mobile/pom/practice/PracticePage";
import { ProductsPage } from "../../../framework/mobile/pom/shop/ProductsPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const tabs = new Tabs();
const products = new ProductsPage();
const practice = new PracticePage();

describe("Pull to refresh on the phone app", () => {
  it("a pull at the top of Products and Practice refreshes, and a scroll never does", async () => {
    expected(
      "on two long screens, scrolling down and back asks the bank for nothing, and a pull at the top asks exactly once",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );

    // The run's bank, reached through a relay of this test's own, which
    // remembers the app's calls. The app is closed first, so it has no
    // connection open to the bank itself.
    const relay = new Relay(`http://127.0.0.1:${bankPort()}`);
    try {
      await step("point the phone at the bank through a relay", async () => {
        await closeApp();
        forwardBank(await relay.open());
        await bringAppBack();
      });
      await signInOnPhone(customer, uniqueRunKey("mobile-refresh"));
      await expectOnlyPullsRefresh(relay, [
        {
          what: "Products",
          list: await testIDOf(products.page),
          address: "/api/products",
          open: async () => {
            await tabs.openMore("products");
            await products.row("sku-001").waitForDisplayed();
          },
        },
        {
          what: "Practice",
          list: await testIDOf(practice.page),
          address: "/api/practice",
          open: async () => {
            await tabs.practice.click();
            await practice.count.waitForDisplayed();
          },
        },
      ]);
    } finally {
      // The phone back on the run's bank, whatever happened above.
      forwardBank(bankPort());
      await relay.cut();
    }
  });
});

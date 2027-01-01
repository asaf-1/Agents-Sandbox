// Reads the schema and the web app's kind list from disk, for the guard below.
import { readFileSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: accounts, a coin bought, and sign up.
import {
  buyCoin,
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { PortfolioPage } from "../../../../framework/pom/exchange/PortfolioPage";
import { WalletPage } from "../../../../framework/pom/exchange/WalletPage";
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { NotificationsPage } from "../../../../framework/pom/you/NotificationsPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Every notification shows in the bell and on the Notifications page. Six
// kinds once had no icon (card_declined, scheduled_paid, scheduled_failed,
// order_filled, order_failed, price_alert), and one of them was enough to
// blank the whole page with React error #130. Found 2026-11-12; this spec keeps
// it fixed.

test.describe("Notifications for every kind", () => {
  // The two notifications about coins led to Page not found until 2027-01-01:
  // their links had "/app" in front, which the site adds by itself.
  test("a bought coin's notification opens Portfolio, and a received one's opens Wallet", async ({
    page,
    request,
  }) => {
    expected(
      "'Bought … BTC' opens /app/portfolio; 'Received 0.001 BTC' from another customer opens /app/wallet",
    );
    const pageApi = new BankApi(page.request);
    const bankApi = new BankApi(request);
    const notificationsPage = new NotificationsPage(page);
    const portfolioPage = new PortfolioPage(page);
    const walletPage = new WalletPage(page);
    await signUpCustomer(page.request, "Coin Notified");

    await test.step("a bought coin opens Portfolio", async () => {
      await buyCoin(page.request);
      await notificationsPage.goto();
      await notificationsPage.notificationsAbout("Bought").click();
      await expect(portfolioPage.list, "the coins held").toBeVisible();
    });

    await test.step("a received coin opens Wallet", async () => {
      // Another customer buys some Bitcoin and sends 0.001 of it here.
      const { wallets } = (await (await pageApi.wallet.getWallet()).json()) as {
        wallets: { symbol: string; address: string }[];
      };
      const toAddress = wallets.find((one) => one.symbol === "BTC")?.address;
      await signUpCustomer(request, "Coin Giver");
      await buyCoin(request);
      const sent = await bankApi.wallet.sendCoin({
        data: { symbol: "BTC", toAddress, quantity: "0.001" },
      });
      expect(sent.ok(), await sent.text()).toBe(true);
      await notificationsPage.goto();
      await notificationsPage.notificationsAbout("Received 0.001 BTC").click();
      await expect(walletPage.addresses, "the wallet").toBeVisible();
    });
  });

  // The crash, as a customer met it: a declined card purchase.
  test("a declined card purchase shows in the bell and on the page", async ({
    page,
  }) => {
    expected(
      "a frozen card's purchase is declined; /app/notifications shows 'declined at Night Kiosk' with the page around it; the bell lists it; no page error",
    );
    const bankApi = new BankApi(page.request);
    const appShell = new AppShell(page);
    const notificationBell = new NotificationBell(page);
    const notificationsPage = new NotificationsPage(page);
    // Any error thrown in the page fails the test.
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));

    // A customer, a card, frozen, then a purchase it refuses.
    await signUpCustomer(page.request, "Declined Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    const made = await bankApi.cards.createCard({
      data: { accountId: checking.id },
    });
    const card = (await made.json()).card as { id: string };
    await bankApi.cards.updateCard(card.id, {
      data: { status: "frozen" },
    });
    const charged = await bankApi.cards.chargeCard(card.id, {
      data: { merchant: "Night Kiosk", amountCents: 1_500 },
    });
    const { charge } = await charged.json();
    fact("charge", charge.status);
    expect(charge.status).toBe("declined");

    // The page, with its heading and the notification.
    await notificationsPage.goto();
    await expect(appShell.heading).toBeVisible();
    await expect(
      notificationsPage.notificationsAbout(/declined at Night Kiosk/),
    ).toBeVisible();

    // The bell.
    await notificationBell.bellButton.click();
    await expect(notificationBell.menu).toContainText(
      "declined at Night Kiosk",
    );
    fact("page errors", errors);
    expect(errors).toEqual([]);
  });

  // The cause, guarded: the web app knows every kind the database allows.
  test("every notification kind the database allows has an icon in the app", async () => {
    expected(
      "the kinds in bank/schema.sql's bank_notifications_kind_check are exactly the NotificationKind list in web/src/bankApi.ts",
    );
    // The database's list, from the generated schema.
    const schema = readFileSync("bank/schema.sql", "utf8");
    const check = schema.match(
      /bank_notifications_kind_check CHECK \(\(kind = ANY \(ARRAY\[(.*?)\]\)\)\)/,
    );
    expect(check, "the kind check in bank/schema.sql").not.toBeNull();
    const database = [...check![1].matchAll(/'([a-z_]+)'::text/g)]
      .map((found) => found[1])
      .sort();

    // The web app's list, which KIND_ICONS must cover (the type check
    // enforces that part).
    const api = readFileSync("web/src/bankApi.ts", "utf8");
    const union = api.match(/export type NotificationKind =([\s\S]*?);/);
    expect(union, "NotificationKind in web/src/bankApi.ts").not.toBeNull();
    const web = [...union![1].matchAll(/"([a-z_]+)"/g)]
      .map((found) => found[1])
      .sort();

    fact("database kinds", database.length);
    fact("web kinds", web.length);
    expect(web).toEqual(database);
  });
});

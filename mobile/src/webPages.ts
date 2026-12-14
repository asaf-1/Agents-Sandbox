// Every page of the website (web/src/App.tsx), and where it is in the app: the
// app's screen, or "web only". When a page is added to the website, it must be
// added here too, one way or the other; a quick guard on the PR gate reads
// both files and fails when one is missing (tests/e2e/infra/mobile-app.spec.ts,
// Part 7 of md/plans/mobile-app-plan.md). So a new feature always ends with a
// decision: build its phone screen, or say it stays on the website.

// The app's screens, by the name each has in the app's navigation.
export type AppScreen =
  | "SignIn"
  | "SignUp"
  | "Home"
  | "Account"
  | "Notifications"
  | "Transfer"
  | "BillPay"
  | "Requests"
  | "Cards"
  | "Practice"
  | "Progress"
  | "Profile"
  | "EditProfile"
  | "Settings"
  | "Devices"
  | "Loans"
  | "Insights"
  | "Markets"
  | "Coin"
  | "Portfolio"
  | "Wallet"
  | "Products"
  | "Product"
  | "Cart"
  | "Orders"
  | "Order"
  | "Support"
  | "Ticket";

// Each website address, and its screen in the app or "web only".
export const WEB_PAGES: Record<string, AppScreen | "web only"> = {
  // Home and the bank's money pages.
  "/": "Home",
  "/bank": "Home",
  "/bank/accounts/:id": "Account",
  "/bank/transfer": "Transfer",
  "/bank/bills": "BillPay",
  "/bank/cards": "Cards",
  "/bank/loans": "Loans",
  "/bank/requests": "Requests",
  "/insights": "Insights",

  // The crypto market, portfolio, wallet and practice mode.
  "/markets": "Markets",
  "/markets/:symbol": "Coin",
  "/portfolio": "Portfolio",
  "/wallet": "Wallet",
  "/practice": "Practice",
  "/practice/progress": "Progress",

  // Notifications and support.
  "/notifications": "Notifications",
  "/support": "Support",
  "/support/:id": "Ticket",

  // The gear shop.
  "/products": "Products",
  "/products/:id": "Product",
  "/shop/cart": "Cart",
  "/shop/orders": "Orders",
  "/shop/orders/:id": "Order",

  // Signing in and up, the profile, settings and devices.
  "/login": "SignIn",
  "/signup": "SignUp",
  "/profile": "Profile",
  "/profile/edit": "EditProfile",
  "/settings": "Settings",
  "/devices": "Devices",

  // Developer pages: not phone things.
  "/graphql": "web only",
  "/developer": "web only",

  // The first demo pages (the back office's orders and users, and its
  // sign-in): staff tools.
  "/orders": "web only",
  "/users": "web only",
  "/account": "web only",

  // Staff only.
  "/admin/users": "web only",
  "/admin/loans": "web only",
  "/admin/support": "web only",
  "/admin/shop-orders": "web only",
  "/admin/shop-orders/:id": "web only",
  "/admin/audit": "web only",
  "/admin/books": "web only",

  // About the site, and Page not found.
  "/about": "web only",
  "*": "web only",
};

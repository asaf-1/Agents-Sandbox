// The app's screens, and what each one is opened with. The signed-out screens
// are a stack (Sign in, Create an account); the signed-in ones are five tabs:
// Home, Pay, Cards, Practice and More, three of them with screens behind.

// Home, then an account's history or the notifications.
export type HomeStack = {
  Home: undefined;
  Account: { accountId: string };
  Notifications: undefined;
};

// Pay: send money, pay a bill, money requests, each with its check and
// receipt.
export type PayStack = {
  PayHome: undefined;
  Transfer: undefined;
  Review: {
    fromAccountId: string;
    fromLabel: string;
    toAccountNumber: string;
    amountCents: number;
    memo: string;
  };
  Receipt: {
    amountCents: number;
    toAccountNumber: string;
    fromLabel: string;
    balanceAfterCents: number;
    replayed: boolean;
    transferId: string;
  };
  BillPay: undefined;
  BillReview: {
    fromAccountId: string;
    fromLabel: string;
    payeeId: string;
    payeeLabel: string;
    amountCents: number;
    memo: string;
  };
  BillReceipt: {
    amountCents: number;
    payeeLabel: string;
    fromLabel: string;
    balanceAfterCents: number;
    replayed: boolean;
  };
  Schedule: undefined;
  Requests: undefined;
  PayRequest: {
    requestId: string;
    amountCents: number;
    requesterName: string;
    memo: string;
  };
};

// The transfer screens are part of Pay.
export type TransferStack = PayStack;

// More: everything else, from crypto to settings.
export type MoreStack = {
  More: undefined;
  Loans: undefined;
  Insights: undefined;
  Markets: undefined;
  Coin: { symbol: string };
  Trade: { symbol: string; side: "buy" | "sell" };
  Portfolio: undefined;
  Wallet: undefined;
  Products: undefined;
  Product: { productId: string };
  Cart: undefined;
  Orders: undefined;
  Order: { orderId: string };
  Support: undefined;
  Ticket: { ticketId: string };
  Profile: undefined;
  EditProfile: undefined;
  Settings: undefined;
  Devices: undefined;
  Progress: undefined;
};

// The five tabs.
export type Tabs = {
  HomeTab: undefined;
  PayTab: undefined;
  Cards: undefined;
  Practice: undefined;
  MoreTab: undefined;
};

// Before signing in.
export type AuthStack = {
  SignIn: undefined;
  SignUp: undefined;
};

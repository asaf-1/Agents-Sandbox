// The one door to the bank's API: new BankApi(request).cards.createCard(...).
// One per caller: a customer's request context, the Admin's, a visitor's.

// Playwright's type for a request context.
import type { APIRequestContext } from "@playwright/test";
// The parts of the API.
import { AccountsApi } from "./AccountsApi";
import { BackOfficeApi } from "./BackOfficeApi";
import { BillsApi } from "./BillsApi";
import { CardsApi } from "./CardsApi";
import { ExchangeApi } from "./ExchangeApi";
import { GraphqlApi } from "./GraphqlApi";
import { HealthApi } from "./HealthApi";
import { InsightsApi } from "./InsightsApi";
import { KeysApi } from "./KeysApi";
import { LoansApi } from "./LoansApi";
import { NotificationsApi } from "./NotificationsApi";
import { PeopleApi } from "./PeopleApi";
import { PracticeApi } from "./PracticeApi";
import { RequestsApi } from "./RequestsApi";
import { ShopApi } from "./ShopApi";
import { SiteApi } from "./SiteApi";
import { StaffApi } from "./StaffApi";
import { SupportApi } from "./SupportApi";
import { TestHooksApi } from "./TestHooksApi";
import { WalletApi } from "./WalletApi";

export class BankApi {
  readonly accounts: AccountsApi;
  readonly backOffice: BackOfficeApi;
  readonly bills: BillsApi;
  readonly cards: CardsApi;
  readonly exchange: ExchangeApi;
  readonly graphql: GraphqlApi;
  readonly health: HealthApi;
  readonly insights: InsightsApi;
  readonly keys: KeysApi;
  readonly loans: LoansApi;
  readonly notifications: NotificationsApi;
  readonly people: PeopleApi;
  readonly practice: PracticeApi;
  readonly requests: RequestsApi;
  readonly shop: ShopApi;
  readonly site: SiteApi;
  readonly staff: StaffApi;
  readonly support: SupportApi;
  readonly testHooks: TestHooksApi;
  readonly wallet: WalletApi;

  // Every part calls as the same person.
  constructor(request: APIRequestContext) {
    this.accounts = new AccountsApi(request);
    this.backOffice = new BackOfficeApi(request);
    this.bills = new BillsApi(request);
    this.cards = new CardsApi(request);
    this.exchange = new ExchangeApi(request);
    this.graphql = new GraphqlApi(request);
    this.health = new HealthApi(request);
    this.insights = new InsightsApi(request);
    this.keys = new KeysApi(request);
    this.loans = new LoansApi(request);
    this.notifications = new NotificationsApi(request);
    this.people = new PeopleApi(request);
    this.practice = new PracticeApi(request);
    this.requests = new RequestsApi(request);
    this.shop = new ShopApi(request);
    this.site = new SiteApi(request);
    this.staff = new StaffApi(request);
    this.support = new SupportApi(request);
    this.testHooks = new TestHooksApi(request);
    this.wallet = new WalletApi(request);
  }
}

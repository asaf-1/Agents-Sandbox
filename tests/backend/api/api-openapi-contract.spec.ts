// Reads openapi.json from disk, so answers can be checked against the contract.
import { readFileSync } from "node:fs";
// Ajv checks a JSON value against a JSON Schema; ajv-formats adds formats like date-time.
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
// The type of an API answer.
import type { APIResponse } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: sign up and read accounts.
import {
  moneyAccounts,
  signUpCustomer,
  uniqueRunKey,
} from "../../../framework/helpers/bank";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../framework/helpers/flags";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// Validate live API responses against the OpenAPI 3.1 schemas (JSON Schema
// 2020-12). The spec is loaded from the repo root (Playwright runs with cwd at
// the project root).
const openApiSpec = JSON.parse(readFileSync("bank/openapi.json", "utf8"));

// Teach Ajv the document's schemas once.
const ajv = new Ajv2020({
  strict: false,
  allErrors: true,
  validateSchema: false,
});
addFormats(ajv);
ajv.addSchema(openApiSpec, "openapi.json");

// Checks one answer against a named schema, and returns whether it matched
// with Ajv's errors (the caller decides what to expect).
function validate(schemaName: string, body: unknown) {
  const validateFn = ajv.compile({
    $ref: `openapi.json#/components/schemas/${schemaName}`,
  });
  return { valid: validateFn(body), errors: validateFn.errors };
}

// Each public GET endpoint, how it is asked, and the schema its answer must
// match. `query` carries a run key of the test's own.
type Ask = (bankApi: BankApi, query: string) => Promise<APIResponse>;
const CASES: { name: string; ask: Ask; schema: string }[] = [
  {
    name: "orders",
    ask: ({ backOffice }, query) => backOffice.getOrders({ query }),
    schema: "OrdersResponse",
  },
  {
    name: "products",
    ask: ({ backOffice }, query) => backOffice.getProducts({ query }),
    schema: "ProductsResponse",
  },
  {
    name: "product detail",
    ask: ({ backOffice }) => backOffice.getProduct("sku-001"),
    schema: "ProductResponse",
  },
  {
    name: "users",
    ask: ({ backOffice }, query) => backOffice.getUsers({ query }),
    schema: "UsersResponse",
  },
  {
    name: "session",
    ask: ({ backOffice }, query) => backOffice.getSession({ query }),
    schema: "SessionResponse",
  },
  {
    name: "flags",
    ask: ({ practice }, query) => practice.getFlags({ query }),
    schema: "FlagsResponse",
  },
  {
    name: "practice",
    ask: ({ practice }) => practice.getPractice(),
    schema: "PracticeState",
  },
  {
    name: "market",
    ask: ({ exchange }, query) => exchange.getMarket({ query }),
    schema: "BankMarketResponse",
  },
  {
    name: "coin detail",
    ask: ({ exchange }, query) => exchange.getCoin("BTC", { query }),
    schema: "BankCoinDetail",
  },
];

// Trading needs a signed-in customer, so it is checked separately below.

test.describe("OpenAPI contract: live responses match the published spec", () => {
  // One test per endpoint: the live answer matches its schema.
  for (const { name, ask, schema } of CASES) {
    test(`${name} response conforms to ${schema}`, async ({ request }) => {
      expected(`2xx, and the body matches ${schema}`);
      fact("schema", schema);
      // A run key of the test's own in the address, never one it shares.
      const response = await ask(
        new BankApi(request),
        `?runKey=${uniqueRunKey("contract")}`,
      );
      expect(response.ok()).toBeTruthy();
      const body = await response.json();
      const { valid, errors } = validate(schema, body);
      fact("valid", valid);
      expect(valid, JSON.stringify(errors, null, 2)).toBeTruthy();
    });
  }

  // The document the server serves is the same one in the repo.
  test("the served /api/openapi.json matches the repo spec", async ({
    request,
  }) => {
    expected("2xx, OpenAPI 3.1.0, the same paths as openapi.json");
    const response = await new BankApi(request).site.getOpenApi();
    expect(response.ok()).toBeTruthy();
    const served = await response.json();
    expect(served.openapi).toBe("3.1.0");
    expect(Object.keys(served.paths)).toEqual(Object.keys(openApiSpec.paths));
  });
});

test.describe("OpenAPI contract: trading responses", () => {
  // A quote, a trade, the portfolio and the trade list each match their schema.
  test("a quote, a trade and the portfolio all match the spec", async ({
    request,
  }) => {
    expected(
      "BankTradeQuote, BankTradeResult, BankPortfolio and BankTradesResponse all valid",
    );
    const bankApi = new BankApi(request);
    // A new customer prices and fills a $250 BTC buy.
    await signUpCustomer(request, "Contract Trader");
    const [checking] = (await moneyAccounts(request)).accounts;
    fact("checking", checking.id);

    const quoted = await bankApi.exchange.quoteTrade({
      data: { symbol: "BTC", side: "buy", spendCents: 25_000 },
    });
    const quote = await quoted.json();
    fact("quoteId", quote.id);
    expect(validate("BankTradeQuote", quote).valid, "quote").toBeTruthy();

    const filled = await bankApi.exchange.makeTrade({
      data: { quoteId: quote.id, accountId: checking.id },
    });
    const result = await filled.json();
    expect(validate("BankTradeResult", result).valid, "trade").toBeTruthy();

    // The holdings and the trade list.
    const portfolio = await (await bankApi.exchange.getPortfolio()).json();
    expect(
      validate("BankPortfolio", portfolio).valid,
      JSON.stringify(validate("BankPortfolio", portfolio).errors, null, 2),
    ).toBeTruthy();

    const trades = await (await bankApi.exchange.listTrades()).json();
    expect(validate("BankTradesResponse", trades).valid, "trades").toBeTruthy();
  });

  // The wallet, a send preview, a send and a swap each match their schema.
  test("the wallet, a send and a swap all match the spec", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "BankWalletResponse, BankSendPreview, BankWalletSend and BankWalletSwap all valid",
    );
    const bankApi = new BankApi(request);
    // A new customer buys $2,000 of BTC.
    await signUpCustomer(request, "Contract Wallet");
    const [checking] = (await moneyAccounts(request)).accounts;
    fact("checking", checking.id);
    const quote = await (
      await bankApi.exchange.quoteTrade({
        data: { symbol: "BTC", side: "buy", spendCents: 200_000 },
      })
    ).json();
    await bankApi.exchange.makeTrade({
      data: { quoteId: quote.id, accountId: checking.id },
    });

    // The wallet.
    const wallet = await (await bankApi.wallet.getWallet()).json();
    expect(
      validate("BankWalletResponse", wallet).valid,
      JSON.stringify(validate("BankWalletResponse", wallet).errors, null, 2),
    ).toBeTruthy();

    // A send preview.
    const preview = await (
      await bankApi.wallet.previewSend({
        data: { symbol: "BTC", quantity: "0.0001" },
      })
    ).json();
    expect(
      validate("BankSendPreview", preview).valid,
      "send preview",
    ).toBeTruthy();

    // A send to a second customer's BTC address.
    const other = await playwright.request.newContext({ baseURL });
    const otherApi = new BankApi(other);
    await signUpCustomer(other, "Contract Wallet Receiver");
    const theirs = await (await otherApi.wallet.getWallet()).json();
    const sent = await (
      await bankApi.wallet.sendCoin({
        data: {
          symbol: "BTC",
          toAddress: theirs.wallets[0].address,
          quantity: "0.0001",
        },
      })
    ).json();
    expect(validate("BankWalletSend", sent).valid, "send").toBeTruthy();

    // A swap of BTC into ETH.
    const swapped = await (
      await bankApi.wallet.swapCoin({
        data: { fromSymbol: "BTC", toSymbol: "ETH", quantity: "0.0001" },
      })
    ).json();
    expect(validate("BankWalletSwap", swapped).valid, "swap").toBeTruthy();
    await other.dispose();
  });
});

test.describe("OpenAPI contract: armed drift is detected (REPORT)", () => {
  // With the planted bug armed, products no longer match their schema.
  test("productSchemaDrift makes /api/products violate ProductsResponse", async ({
    request,
  }) => {
    const runKey = uniqueRunKey("contract-drift");
    expected("with productSchemaDrift armed, /api/products is NOT valid");
    const bankApi = new BankApi(request);
    await armFlags(request, runKey, { productSchemaDrift: true });
    const response = await bankApi.backOffice.getProducts({
      query: `?runKey=${runKey}`,
    });
    const body = await response.json();
    const { valid } = validate("ProductsResponse", body);
    fact("valid", valid);
    // price is emitted as a string instead of a number -> schema violation.
    expect(valid).toBeFalsy();
  });

  // With the planted bug armed, the market and coin page no longer match their schemas.
  test("bankCryptoPriceType makes the market violate BankMarketResponse", async ({
    request,
  }) => {
    const runKey = uniqueRunKey("contract-crypto");
    expected(
      "with bankCryptoPriceType armed, the market and the BTC page are NOT valid",
    );
    const bankApi = new BankApi(request);
    await armFlags(request, runKey, { bankCryptoPriceType: true });

    // The market list.
    const market = await bankApi.exchange.getMarket({
      query: `?runKey=${runKey}`,
    });
    expect(
      validate("BankMarketResponse", await market.json()).valid,
    ).toBeFalsy();

    // Bitcoin's page.
    const coin = await bankApi.exchange.getCoin("BTC", {
      query: `?runKey=${runKey}`,
    });
    expect(validate("BankCoinDetail", await coin.json()).valid).toBeFalsy();
  });
});

// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// GraphQL calls and a run key of the test's own.
import { graphql, uniqueRunKey } from "../../../framework/helpers/bank";
// A status check that prints the server's answer when it is wrong.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// A short-lived bank with its own settings (here, the live site's).
import { startBankServer } from "../../../framework/helpers/bankServer";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The test hook behind the iron rule, "no two tests share data"
// (md/plans/no-shared-data-plan.md, Part 1): POST /api/bank/test/products
// makes a product of a test's own (bank/index.js, bank/shop.js), so no two
// tests, and no two copies or runs of one test, ever buy the same thing. The
// product is reached by its id alone and never shows in the shop's lists, so
// visitors and the catalogue tests still see the same 48. On the live site
// (NODE_ENV=production, set by render.yaml) the address does not exist.

// The product the hook answers with.
type TestProduct = {
  id: string;
  name: string;
  category: string;
  listPriceCents: number;
  stock: number;
  status: string;
};

test.describe("A product of a test's own (test hook)", () => {
  // Made, found by its id on every door, and never listed.
  test("the hook makes a product found by its id and never listed in the shop", async ({
    request,
  }) => {
    expected(
      "201 with a new test-<12> id each call, the stock and price asked for; the bank API, the classic API and GraphQL find it by id; the bank list, the classic list and GraphQL's shopProducts still hold the 48 and not it",
    );
    const bankApi = new BankApi(request);
    const runKey = uniqueRunKey("product-hook");
    const made = await bankApi.testHooks.createTestProduct({
      data: { runKey, stock: 7, listPriceCents: 4_200, category: "Data" },
    });
    await expectStatus(made, 201, "the hook makes the product");
    const { product } = (await made.json()) as { product: TestProduct };
    fact("product", product);
    expect(product.id, "a test product's id").toMatch(/^test-[a-z0-9]{12}$/);
    expect(product, "what was asked for").toMatchObject({
      stock: 7,
      listPriceCents: 4_200,
      category: "Data",
      status: "Available",
    });

    // A second call is a second product.
    const again = await bankApi.testHooks.createTestProduct({
      data: { runKey },
    });
    await expectStatus(again, 201, "a second product");
    const second = ((await again.json()) as { product: TestProduct }).product;
    expect(second.id, "every call makes a new product").not.toBe(product.id);
    expect(second.stock, "10 in stock by default").toBe(10);

    await test.step("found by its id on every door", async () => {
      const bank = await bankApi.shop.getShopProduct(product.id);
      await expectStatus(bank, 200, "the bank API finds it");
      expect((await bank.json()).product.stock, "its stock").toBe(7);
      const classic = await bankApi.backOffice.getProduct(product.id);
      await expectStatus(classic, 200, "the classic API finds it");
      const viaGraphql = await graphql<{
        shopProduct: { product: { id: string } } | null;
      }>(
        request,
        "query($id: ID!) { shopProduct(id: $id) { product { id } } }",
        {
          id: product.id,
        },
      );
      fact("graphql", viaGraphql);
      expect(viaGraphql.data?.shopProduct?.product.id, "GraphQL finds it").toBe(
        product.id,
      );
    });

    await test.step("never in the shop's lists", async () => {
      const bank = await (await bankApi.shop.listShopProducts()).json();
      const classic = await (await bankApi.backOffice.getProducts()).json();
      const viaGraphql = await graphql<{ shopProducts: { id: string }[] }>(
        request,
        "{ shopProducts { id } }",
      );
      const lists = {
        bank: bank.products.map((item: { id: string }) => item.id),
        classic: classic.products.map((item: { id: string }) => item.id),
        graphql: viaGraphql.data!.shopProducts.map((item) => item.id),
      };
      for (const [door, ids] of Object.entries(lists)) {
        fact(door, `${ids.length} products`);
        expect(ids, `${door}: the shop's own 48`).toHaveLength(48);
        expect(
          ids.every((id: string) => /^sku-\d{3}$/.test(id)),
          `${door}: only sku-001 to sku-048`,
        ).toBe(true);
      }
    });
  });

  // What the hook refuses.
  test("the hook refuses a request it can't make a product from", async ({
    request,
  }) => {
    expected(
      "400 VALIDATION_FAILED naming the field for: no run key, the run key 'global', stock -1, stock 10000, a price of 0, status Gone, an unknown category; 400 for a body that is not a JSON object",
    );
    const bankApi = new BankApi(request);
    const runKey = uniqueRunKey("product-hook-refused");
    const cases: [string, Record<string, unknown>, string][] = [
      ["no run key", {}, "runKey"],
      ["the run key everyone reads", { runKey: "global" }, "runKey"],
      ["stock below zero", { runKey, stock: -1 }, "stock"],
      ["stock above the most", { runKey, stock: 10_000 }, "stock"],
      ["a price of nothing", { runKey, listPriceCents: 0 }, "listPriceCents"],
      ["a status that doesn't exist", { runKey, status: "Gone" }, "status"],
      [
        "a category that doesn't exist",
        { runKey, category: "Toys" },
        "category",
      ],
    ];
    for (const [what, data, field] of cases) {
      const answer = await bankApi.testHooks.createTestProduct({ data });
      await expectStatus(answer, 400, `refused: ${what}`);
      const body = await answer.json();
      fact(what, body.errors);
      expect(body.code, what).toBe("VALIDATION_FAILED");
      expect(Object.keys(body.errors), `${what}: names the field`).toContain(
        field,
      );
    }
    const notAnObject = await bankApi.testHooks.createTestProduct({
      headers: { "Content-Type": "application/json" },
      data: "[1, 2]",
    });
    await expectStatus(notAnObject, 400, "refused: a body that is a list");
  });

  // On the live site the hook does not exist, so visitors can't make products.
  test("the hook does not exist on the live site (NODE_ENV=production)", async ({
    playwright,
  }) => {
    expected(
      "a short-lived bank with NODE_ENV=production: POST /api/bank/test/products 404; the shop still lists 48",
    );
    const server = await test.step("start a bank set as the live site", () =>
      startBankServer({ NODE_ENV: "production" }));
    const api = await playwright.request.newContext({
      baseURL: server.baseURL,
    });
    const bankApi = new BankApi(api);
    try {
      const answer = await bankApi.testHooks.createTestProduct({
        data: { runKey: uniqueRunKey("product-hook-live") },
      });
      await expectStatus(answer, 404, "the live site has no such address");
      const list = await (await bankApi.shop.listShopProducts()).json();
      expect(list.total, "the shop's own 48").toBe(48);
    } finally {
      await api.dispose();
      await server.stop();
    }
  });
});

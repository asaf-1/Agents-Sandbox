// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank helpers: sign up, accounts, history, payees, the cart, GraphQL,
// money as the pages print it.
import {
  errorCode,
  graphql,
  moneyAccounts,
  signUpCustomer,
} from "../../../framework/helpers/bank";
// Shared with the other tests that do the same.
import { memoFor } from "../../../framework/helpers/testData";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The API side of react-bank-lost-answer.spec.ts: one type of test per file.
// A lost answer never charges twice (Part 6 of the Codex review plan). Each
// browser test lets a payment reach the bank and be done there, then drops
// the answer before the page sees it, as if the connection broke on the way
// back. The page must say so plainly, the visitor tries again, and the bank
// must have moved the money once. Amounts come from the customer's own
// balance; nothing the bank decides is written here.

test.describe("A lost answer never charges twice", () => {
  // The bank's side of paying a request, through both doors: the same key
  // again gets the first payment back; the same key for another request is
  // refused, as everywhere in the bank.
  test("paying a request twice with one key answers with the first payment, through REST and GraphQL", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "REST: the same Idempotency-Key twice: 200 both times, the same transfer, the money moved once; that key on another request: 422 IDEMPOTENCY_KEY_REUSED; GraphQL: the same idempotencyKey twice: the same transfer",
    );
    const bankApi = new BankApi(request);
    // The payer is `request`; the asker has a context of their own.
    const asker = await playwright.request.newContext({ baseURL });
    const askerApi = new BankApi(asker);
    try {
      const { payerChecking, askerChecking } =
        await test.step("a payer and an asker", async () => {
          await signUpCustomer(request, "Key Payer");
          await signUpCustomer(asker, "Key Asker");
          const [payerChecking] = (await moneyAccounts(request)).accounts;
          const [askerChecking] = (await moneyAccounts(asker)).accounts;
          return { payerChecking, askerChecking };
        });
      // The asker asks for a hundredth of the payer's Checking.
      const amountCents = Math.floor(payerChecking.balanceCents / 100);
      fact("amount", amountCents);
      const ask = async (memo: string) => {
        const asked = await askerApi.requests.askForMoney({
          data: {
            toAccountId: askerChecking.id,
            fromAccountNumber: payerChecking.number,
            amountCents,
            memo,
          },
        });
        await expectStatus(asked, 201, "the request is made");
        return (await asked.json()).request.id as string;
      };
      const key = `lost-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const pay = (id: string) =>
        bankApi.requests.payMoneyRequest(id, {
          data: { fromAccountId: payerChecking.id },
          headers: { "Idempotency-Key": key },
        });

      const firstId =
        await test.step("REST: pay one request twice with one key", async () => {
          const id = await ask(memoFor("Key one"));
          const first = await pay(id);
          await expectStatus(first, 200, "the first pay is done");
          const again = await pay(id);
          await expectStatus(
            again,
            200,
            "the same key again answers with the first payment",
          );
          const one = await first.json();
          const two = await again.json();
          fact("transfer", one.transfer.id);
          expect(two.transfer.id, "the same transfer comes back").toBe(
            one.transfer.id,
          );
          expect(two.request.status, "the request says paid").toBe("paid");
          const [after] = (await moneyAccounts(request)).accounts;
          expect(after.balanceCents, "the money moved once").toBe(
            payerChecking.balanceCents - amountCents,
          );
          return id;
        });
      fact("first request", firstId);

      await test.step("REST: the same key on another request is refused", async () => {
        const otherId = await ask(memoFor("Key two"));
        const reused = await pay(otherId);
        await expectStatus(
          reused,
          422,
          "a key that paid one request can't pay another",
        );
        expect(
          (await reused.json()).code,
          "the code says the key was reused",
        ).toBe("IDEMPOTENCY_KEY_REUSED");
      });

      await test.step("GraphQL: pay a request twice with one idempotencyKey", async () => {
        const id = await ask(memoFor("Key three"));
        const gqlKey = `${key}-gql`;
        const payOnce = () =>
          graphql<{ payRequest: { transfer: { id: string } } }>(
            request,
            `
              mutation Pay($id: ID!, $from: ID!, $key: String) {
                payRequest(
                  id: $id
                  fromAccountId: $from
                  idempotencyKey: $key
                ) {
                  transfer {
                    id
                  }
                }
              }
            `,
            { id, from: payerChecking.id, key: gqlKey },
          );
        const one = await payOnce();
        const two = await payOnce();
        expect(errorCode(one), "the first pay has no error").toBeUndefined();
        expect(
          errorCode(two),
          "the same key again has no error",
        ).toBeUndefined();
        expect(
          two.data!.payRequest.transfer.id,
          "the same transfer comes back",
        ).toBe(one.data!.payRequest.transfer.id);
      });
    } finally {
      await asker.dispose();
    }
  });
});

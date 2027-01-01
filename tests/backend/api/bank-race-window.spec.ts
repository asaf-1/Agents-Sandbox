// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The wait inside the two planted race bugs.
import { waitForTheOther } from "../../../bank/raceWindow.js";

// The planted race bugs (two transfers at once, two people buying the last item)
// need two requests to read the same old number. Until 2027-01-01 the first one
// waited a fixed 250 ms for that, and one run on a busy cluster was slower. Now it
// waits for the other one's read. This drives the bank's own module: a server that
// stands still can't be made through the website. The bugs themselves:
// bank-money-bugs-api.spec.ts and bank-shop-bugs.spec.ts.

test("in a planted race the first request waits for the second one's read, and one that is alone goes on", async () => {
  expected(
    "the first waits until the second request about the same account, and one about another account changes nothing; one that is alone goes on by itself",
  );
  // Whether a wait is over, one turn of the program later. It looks, and never
  // waits for time to pass.
  const isOver = async (wait: Promise<void>) => {
    let over = false;
    void wait.then(() => (over = true));
    await new Promise((resolve) => setImmediate(resolve));
    return over;
  };

  // Two first requests, about two accounts, with a limit far longer than this test.
  const first = waitForTheOther("account A", { turns: 600 });
  const other = waitForTheOther("account B", { turns: 600 });
  expect(await isOver(first), "the first one waits").toBe(false);

  // The second request about account A: it goes on at once, and the first with it.
  await waitForTheOther("account A");
  expect(await isOver(first), "the second one lets it go on").toBe(true);
  expect(await isOver(other), "account B still waits for its own").toBe(false);
  await waitForTheOther("account B");
  expect(await isOver(other), "and goes on with its own").toBe(true);

  // One that is alone is not stuck.
  await waitForTheOther("account C", { turns: 1, turnMs: 1 });
});

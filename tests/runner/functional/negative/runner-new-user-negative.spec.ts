// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../../framework/fixtures/resultBlock";
// A runner of the test's own, and what is on it.
import {
  INVITE,
  OWNER,
  PASSWORD,
  ownRunner,
  type OwnRunner,
} from "../../../../framework/runner/ownRunner";
// A signed-out start.
import { SIGNED_OUT } from "../../../../framework/helpers/runner";
// The steps these tests share with others.
import {
  createAccount,
  expectSignedIn,
} from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { SignInPage } from "../../../../framework/runner/pom/SignInPage";

// A new person who gets Create account wrong, in every way there is, on a runner
// of the test's own. The whole way, done right: runner-new-user.spec.ts.

// Each test's own runner, where nobody is signed in: the suite's own
// administrator is for the other specs.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test.describe("A new person who gets the form wrong", () => {
  // Every way to get the form wrong, each with its message, then right.
  test("gets the form wrong in every way, is told why each time, and then gets in", async ({
    page,
  }) => {
    expected(
      "a short name, a name with a space, a short password, no code, a wrong code and the owner's name in capitals: six messages, nobody signed in; then the same form with a good name lets her in",
    );
    const shell = new RunnerShell(page);
    const signInPage = new SignInPage(page);

    await signInPage.goto();
    const tries = [
      [{ username: "da" }, /3-32 characters/],
      [{ username: "dana smith" }, /letters, digits, dot, underscore/],
      [{ username: "dana", password: "too-short" }, /at least 10 characters/],
      [{ username: "dana", invite: "" }, /requires an invite code/],
      [{ username: "dana", invite: "not-the-code" }, /invite code/i],
      [{ username: OWNER.toUpperCase() }, /already taken/],
    ] as const;
    for (const [form, message] of tries) {
      await test.step(`${JSON.stringify(form)}`, async () => {
        await createAccount(page, {
          password: PASSWORD,
          invite: INVITE,
          ...form,
        });
        await expect(
          signInPage.createError,
          "the form says what is wrong",
        ).toHaveText(message);
        await expect(shell.screen, "nobody is let in").toBeHidden();
      });
    }
    await test.step("everything right", async () => {
      await createAccount(page, {
        username: "dana",
        password: PASSWORD,
        invite: INVITE,
      });
      await expectSignedIn(page, "dana", "the same form lets her in");
    });
  });
});

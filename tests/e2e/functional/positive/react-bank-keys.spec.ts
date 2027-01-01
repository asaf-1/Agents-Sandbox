// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, sign in, sign up.
import { signUpCustomer } from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { DeveloperPage } from "../../../../framework/pom/developers/DeveloperPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";
// The Developer page (phase A5): make a key, see the token once, use it, and
// revoke it.

test.describe("API keys (/app/developer)", () => {
  // On the Developer page a key is made, its token shown once and usable
  // anywhere, listed only by prefix, and then revoked.
  test("make a key, see it once, use it, revoke it", async ({
    page,
    browser,
  }) => {
    expected(
      "a pbk_ token shown with an example; it opens /me (200); the row shows the name, prefix and Read only, never the token; revoked, then /me 401",
    );
    const developerPage = new DeveloperPage(page);
    // A new customer on an empty Developer page.
    await signUpCustomer(page.request, "Developer Customer");
    await developerPage.goto();
    await expect(developerPage.root).toBeVisible();
    await expect(developerPage.empty).toBeVisible();
    await expect(developerPage.rateLimit).toHaveText(/^\d+$/);

    // Make a read-only key called "Postman on my laptop".
    await developerPage.nameInput.fill("Postman on my laptop");
    await developerPage.scopeSelect.selectOption("read");
    await developerPage.createButton.click();

    // The token is shown once, with an example of using it. It is never printed.
    const token = (await developerPage.token.textContent())!.trim();
    expect(token).toMatch(/^pbk_[A-Za-z0-9_-]{32}$/);
    await expect(developerPage.example).toContainText(`Bearer ${token}`);

    // The key works from anywhere.
    const api = await browser.newContext();
    const bankApi = new BankApi(api.request);
    expect(
      (
        await bankApi.people.getBankAccount({
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status(),
    ).toBe(200);

    // The list knows it by prefix, not by token.
    const row = developerPage.allRows.first();
    await expect(row).toContainText("Postman on my laptop");
    await expect(row).toContainText(`${token.slice(0, 12)}…`);
    await expect(row).toContainText("Read only");
    await expect(developerPage.listTable).not.toContainText(token);
    const id = (await row.getAttribute("data-testid"))!.replace("key-row-", "");
    fact("keyId", id);

    // Close the token panel: the token is gone from the page.
    await developerPage.tokenDoneButton.click();
    await expect(developerPage.token).toHaveCount(0);

    // Revoke it: the row says so, and the key no longer works.
    await developerPage.revokeButton(id).click();
    await expect(developerPage.status(id)).toHaveText("Revoked");
    await expect(developerPage.revokeButton(id)).toHaveCount(0);
    expect(
      (
        await bankApi.people.getBankAccount({
          headers: { Authorization: `Bearer ${token}` },
        })
      ).status(),
    ).toBe(401);
    await api.close();
  });
});

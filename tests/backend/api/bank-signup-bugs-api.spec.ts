// The types of a request context and a browser page.
import type { APIRequestContext, Page } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../framework/helpers/flags";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The test password, and an email and a run key nobody else has.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../../framework/helpers/bank";
// The website's own forms: sign up, log in, log out.
import {
  logOutWithMenu,
  signUpWithForm,
} from "../../../framework/helpers/bankUi";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The API side of bank-signup-bugs.spec.ts: one type of test per file.
// Five planted bugs in signing up and for people who already have an account
// (Asaf, 2026-12-20: "add some planted bugs regarding the existing user and
// signup"). Each is armed for one run key only and touches only the account of
// whoever armed it. Every test makes its own people, and shows the bug with the
// run key and the right answer without it. First through the bank's API, then on
// the website; in the phone app: tests/mobile/functional/negative/signup-bugs.spec.ts.

// Opens a browser of its own for each person: their cookies are theirs.
const test = base.extend<{ visitor: () => Promise<APIRequestContext> }>({
  visitor: async ({ playwright, baseURL }, use) => {
    const opened: APIRequestContext[] = [];
    await use(async () => {
      const made = await playwright.request.newContext({ baseURL });
      opened.push(made);
      return made;
    });
    for (const one of opened) await one.dispose();
  },
});

// "?runKey=…" when a bug is armed, nothing when it is not.
const query = (runKey?: string) =>
  runKey ? `?runKey=${encodeURIComponent(runKey)}` : "";

// A sign-up, and a log-in, unchecked.
const signUp = (
  visitor: APIRequestContext,
  form: { email: string; password?: string; acceptTerms?: boolean },
  runKey?: string,
) =>
  new BankApi(visitor).people.registerBankAccount({
    query: query(runKey),
    data: {
      fullName: "Planted Person",
      password: PASSWORD,
      acceptTerms: true,
      ...form,
    },
  });
const logIn = (
  visitor: APIRequestContext,
  email: string,
  password: string,
  runKey?: string,
) =>
  new BankApi(visitor).people.bankLogin({
    query: query(runKey),
    data: { email, password },
  });

test.describe("Planted bugs in signing up and for existing users", () => {
  // Signed in at once, so nothing looks wrong until the next log-in.
  test("bankSignupPasswordCut: an account made with a long password can't be entered again", async ({
    request,
    visitor,
  }) => {
    expected(
      "armed: sign-up 201 and signed in, log-in with the same password 401 INVALID_CREDENTIALS, with its first 8 characters 200; not armed: the whole password 200, its first 8 characters 401",
    );
    const runKey = uniqueRunKey("signup-password-cut");
    await armFlags(request, runKey, { bankSignupPasswordCut: true });
    const password = "Long-Password-2026";
    fact("password", `${password.length} characters`);

    await test.step("armed", async () => {
      const email = uniqueEmail("cut-armed");
      const person = await visitor();
      const personApi = new BankApi(person);
      await expectStatus(
        await signUp(person, { email, password }, runKey),
        201,
        "the sign-up is accepted",
      );
      await expectStatus(
        await personApi.people.getBankAccount(),
        200,
        "and signed in: nothing looks wrong",
      );
      const back = await logIn(await visitor(), email, password);
      await expectStatus(back, 401, "coming back with what was typed");
      expect((await back.json()).code).toBe("INVALID_CREDENTIALS");
      await expectStatus(
        await logIn(await visitor(), email, password.slice(0, 8)),
        200,
        "the first 8 characters open it",
      );
    });
    await test.step("not armed", async () => {
      const email = uniqueEmail("cut-plain");
      await expectStatus(
        await signUp(await visitor(), { email, password }),
        201,
        "the sign-up is accepted",
      );
      await expectStatus(
        await logIn(await visitor(), email, password.slice(0, 8)),
        401,
        "a part of the password is not the password",
      );
      await expectStatus(
        await logIn(await visitor(), email, password),
        200,
        "the whole password comes back in",
      );
    });
  });

  // The page asks for the terms; only the server's own check can enforce them.
  test("bankSignupTermsIgnored: the server opens an account without the terms", async ({
    request,
    visitor,
  }) => {
    expected(
      "acceptTerms false: 201 armed; 400 naming acceptTerms when not armed, and no account is made",
    );
    const runKey = uniqueRunKey("signup-terms");
    await armFlags(request, runKey, { bankSignupTermsIgnored: true });
    await expectStatus(
      await signUp(
        await visitor(),
        { email: uniqueEmail("terms-armed"), acceptTerms: false },
        runKey,
      ),
      201,
      "armed: an account without the terms",
    );

    const email = uniqueEmail("terms-plain");
    const refused = await signUp(await visitor(), {
      email,
      acceptTerms: false,
    });
    await expectStatus(refused, 400, "not armed: refused");
    expect(
      Object.keys((await refused.json()).errors),
      "the terms are named",
    ).toEqual(["acceptTerms"]);
    await expectStatus(
      await logIn(await visitor(), email, PASSWORD),
      401,
      "and no account was made",
    );
  });

  // Five slips are allowed; armed, one is too many.
  test("bankLoginLockEarly: one wrong password locks the right one out", async ({
    request,
    visitor,
  }) => {
    expected(
      "one wrong password, then the right one: armed 429 TOO_MANY_ATTEMPTS twice, for a minute at most; not armed 401, then 200",
    );
    const runKey = uniqueRunKey("login-lock-early");
    await armFlags(request, runKey, { bankLoginLockEarly: true });
    const wrong = `${PASSWORD}-wrong`;

    await test.step("armed", async () => {
      const email = uniqueEmail("lock-armed");
      await signUp(await visitor(), { email });
      const person = await visitor();
      const first = await logIn(person, email, wrong, runKey);
      await expectStatus(first, 429, "the first slip starts the hold");
      const { code, retryAfterSeconds } = await first.json();
      fact("held for", `${retryAfterSeconds} seconds`);
      expect(code).toBe("TOO_MANY_ATTEMPTS");
      expect(retryAfterSeconds, "a minute at most").toBeLessThanOrEqual(60);
      await expectStatus(
        await logIn(person, email, PASSWORD, runKey),
        429,
        "the right password is refused too",
      );
    });
    await test.step("not armed", async () => {
      const email = uniqueEmail("lock-plain");
      await signUp(await visitor(), { email });
      const person = await visitor();
      await expectStatus(
        await logIn(person, email, wrong),
        401,
        "a slip is only a slip",
      );
      await expectStatus(
        await logIn(person, email, PASSWORD),
        200,
        "the right password gets in",
      );
    });
  });

  // The browser forgets the cookie; the server must forget the session.
  test("bankLogoutKeepsSession: the session goes on after logging out", async ({
    request,
    visitor,
    playwright,
    baseURL,
  }) => {
    expected(
      "a copy of the cookie after log out: armed 200, and Devices lists the ended session; not armed 401, and Devices lists one session",
    );
    const runKey = uniqueRunKey("logout-keeps");
    await armFlags(request, runKey, { bankLogoutKeepsSession: true });

    for (const armed of [true, false]) {
      await test.step(armed ? "armed" : "not armed", async () => {
        const email = uniqueEmail("logout");
        const person = await visitor();
        const personApi = new BankApi(person);
        await signUp(person, { email });
        // The same cookie in another browser, as whoever copied it has it.
        const copy = await playwright.request.newContext({
          baseURL,
          storageState: await person.storageState(),
        });
        const copyApi = new BankApi(copy);
        try {
          await expectStatus(
            await personApi.people.bankLogout({
              query: query(armed ? runKey : undefined),
              data: {},
            }),
            200,
            "log out says signed out",
          );
          await expectStatus(
            await personApi.people.getBankAccount(),
            401,
            "this browser is signed out either way",
          );
          await expectStatus(
            await copyApi.people.getBankAccount(),
            armed ? 200 : 401,
            "the copied cookie",
          );
        } finally {
          await copy.dispose();
        }
        // Logged in again, Devices tells how many sessions there are.
        await logIn(person, email, PASSWORD);
        const { sessions } = await (
          await personApi.people.listBankSessions()
        ).json();
        expect(sessions, "sessions on Devices").toHaveLength(armed ? 2 : 1);
      });
    }
  });

  // The answer repeats what was sent; only reading it back tells.
  test("bankProfilePhoneLost: the phone number is said to be saved, and is not", async ({
    request,
    visitor,
  }) => {
    expected(
      "PATCH the phone and the city: the answer has both either way; read again, armed: the city only; not armed: both",
    );
    const runKey = uniqueRunKey("profile-phone");
    await armFlags(request, runKey, { bankProfilePhoneLost: true });
    const change = { phone: "+972 50 123 4567", city: "Haifa" };

    for (const armed of [true, false]) {
      await test.step(armed ? "armed" : "not armed", async () => {
        const person = await visitor();
        const personApi = new BankApi(person);
        await signUp(person, { email: uniqueEmail("phone") });
        const saved = await personApi.people.updateBankProfile({
          query: query(armed ? runKey : undefined),
          data: change,
        });
        await expectStatus(saved, 200, "the save is accepted");
        expect(
          (await saved.json()).profile,
          "the answer says both are saved",
        ).toMatchObject(change);
        const { profile } = await (
          await personApi.people.getBankAccount()
        ).json();
        fact("read back", { phone: profile.phone, city: profile.city });
        expect(profile.city, "the city is kept").toBe(change.city);
        expect(profile.phone, "the phone, read back").toBe(
          armed ? "" : change.phone,
        );
      });
    }
  });
});

test.describe("The same planted bugs on the website", () => {
  // A new customer, through the form, and out again.
  async function newCustomerSignedOut(page: Page): Promise<string> {
    const email = await signUpWithForm(page, "Planted Person");
    await logOutWithMenu(page);
    return email;
  }
});

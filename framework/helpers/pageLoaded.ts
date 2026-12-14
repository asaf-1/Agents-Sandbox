// Waits until a Sandbox Bank page has its data: no "Loading…" line and nothing
// marked busy is left in its main area. The pages show one while a query runs
// ("Loading…", "Loading your cart…", "Loading users…"), so this waits for what
// a person would wait for. It replaces waitForLoadState("networkidle"), which
// guesses from half a second of network quiet and never settles on pages that
// ask again every few seconds (Markets, the ticker); the iron rule against
// flaky tests (2026-12-13) bans it, and any fixed pause.

// Playwright's page type and retrying assertions.
import { expect, type Locator, type Page } from "@playwright/test";

// Waits until the page shows each part of its data, by the test ids the page
// draws once that part has arrived. Each argument is one part, given as its
// possible ids ("the list, or the line that says it is empty"), so a test
// waits for exactly what it is about to check. Playwright checks again until
// each shows; no pause of its own.
//
//   await waitForTestIds(page, ["bank-total"], ["bank-activity", "bank-activity-empty"]);
export async function waitForTestIds(
  page: Page,
  ...parts: string[][]
): Promise<void> {
  for (const ids of parts) {
    const shown = ids
      .map((id) => page.getByTestId(id))
      .reduce((either, next) => either.or(next));
    await expect(
      shown.first(),
      `the page shows ${ids.join(" or ")}`,
    ).toBeVisible();
  }
}

// The page's requests still on their way, counted from Playwright's own
// request events. One counter per page, started the first time it is asked
// for (start it before the first goto, so the page's first requests count).
type RequestCount = { pending: number; started: number };
const counters = new WeakMap<Page, RequestCount>();
export function countRequests(page: Page): RequestCount {
  let count = counters.get(page);
  if (count) return count;
  const created: RequestCount = { pending: 0, started: 0 };
  page.on("request", () => {
    created.pending += 1;
    created.started += 1;
  });
  const done = () => {
    created.pending = Math.max(0, created.pending - 1);
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  counters.set(page, created);
  count = created;
  return count;
}

// Two frames the page draws: by then React has drawn the last answer, and any
// request that answer starts has begun. A frame is the page's own event, not
// a clock.
async function twoFrames(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

// Waits until the page's requests have settled: none on its way, and none
// started over the next two frames. For a check that must see every page's
// late data (a wide table) without knowing each page's ids. Playwright asks
// again until it holds; a page that asks again every few seconds (Markets)
// settles between two of its asks. Call countRequests(page) before the goto.
export async function waitForRequestsSettled(
  page: Page,
  { timeout }: { timeout?: number } = {},
): Promise<void> {
  const count = countRequests(page);
  await expect
    .poll(
      async () => {
        if (count.pending > 0) return false;
        const before = count.started;
        await twoFrames(page);
        return count.pending === 0 && count.started === before;
      },
      { message: "the page's requests have settled", timeout },
    )
    .toBe(true);
}

// Waits for the page's main area (or `scope`) to finish loading. Playwright
// checks again until it holds, up to `timeout`; no pause of its own.
export async function waitForPageData(
  page: Page,
  { scope, timeout }: { scope?: Locator; timeout?: number } = {},
): Promise<void> {
  const area = scope ?? page.getByTestId("app-main");
  await expect(
    area.getByText(/^\s*Loading/),
    "the page shows no Loading… line",
  ).toHaveCount(0, { timeout });
  await expect(
    area.locator('[aria-busy="true"]'),
    "nothing on the page is still busy",
  ).toHaveCount(0, { timeout });
}

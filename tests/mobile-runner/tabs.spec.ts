// The six tabs of the test runner's phone app are one size (Part 3 of
// md/plans/runner-app-plan.md; Asaf, 2026-12-19: "icons or button need to be
// same size").

// How big a drawing looks; the app on a runner of the test's own; the result
// block; the tabs.
import { drawnSize } from "../../framework/mobile/pixels";
import { openRunner, signInToRunner } from "../../framework/mobile/runnerApp";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import {
  RunnerTabs,
  TAB_NAMES,
} from "../../framework/mobile/runnerScreens/RunnerTabs";

// The tabs, found by their testIDs.
const tabs = new RunnerTabs();

// The difference between the largest and the smallest of these.
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);

// Every tab measured, with its name's own size.
async function measure(how: string): Promise<void> {
  const sizes = [];
  for (const name of TAB_NAMES) {
    const tab = tabs.tab(name);
    const { width, height } = await tab.getSize();
    const { y } = await tab.getLocation();
    const words = await tab.$("android.widget.TextView").getSize();
    sizes.push({ name, width, height, y, words });
  }
  fact(
    how,
    sizes.map((one) => `${one.name} ${one.width}x${one.height}`).join(", "),
  );
  // One pixel is the rounding of a bar that does not divide by six.
  const same: [string, number[]][] = [
    ["width", sizes.map((one) => one.width)],
    ["height", sizes.map((one) => one.height)],
    ["place from the top", sizes.map((one) => one.y)],
    ["height of the name", sizes.map((one) => one.words.height)],
  ];
  for (const [what, values] of same) {
    if (spread(values) > 1) {
      throw new Error(`${how}, the tabs differ in ${what}: ${values}`);
    }
  }
  for (const { name, width, words } of sizes) {
    if (words.width >= width) {
      throw new Error(`${how}, the name of ${name} does not fit its tab`);
    }
  }
}

// Every tab's icon as it is drawn, by its longer side: a list is wide and low, a
// gear is square, and they look one size when their longer sides are the same.
// Three pixels is about one point on this phone.
async function measureIcons(how: string): Promise<void> {
  const sides: number[] = [];
  for (const name of TAB_NAMES) {
    const { width, height } = await drawnSize(
      `//*[@resource-id="tab-${name}"]//com.horcrux.svg.SvgView`,
    );
    sides.push(Math.max(width, height));
  }
  fact(
    `icons ${how}`,
    TAB_NAMES.map((name, i) => `${name} ${sides[i]}`).join(", "),
  );
  if (spread(sides) > 3) {
    throw new Error(`${how}, the icons do not look one size: ${sides} pixels`);
  }
}

describe("The six tabs of the Test Runner app", () => {
  it("have one width, one height, names of one height and icons that look one size, upright and sideways", async () => {
    expected(
      "the six tabs differ by at most one pixel in width, height, place and the height of their names, every name fits its tab, and the icons' longer sides by at most three",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    await step("measure the tabs and their icons upright", async () => {
      await measure("upright");
      await measureIcons("upright");
    });
    try {
      await step("measure them sideways", async () => {
        const upright = await tabs.tab("dashboard").getSize("width");
        await driver.setOrientation("LANDSCAPE");
        // The bar is drawn again for the wider screen.
        await driver.waitUntil(
          async () => (await tabs.tab("settings").getSize("width")) > upright,
          { timeoutMsg: "the tabs never got wider sideways" },
        );
        await measure("sideways");
        await measureIcons("sideways");
      });
    } finally {
      await driver.setOrientation("PORTRAIT");
    }
  });
});

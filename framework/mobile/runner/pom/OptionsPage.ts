// Run options in the Test Runner app: where the site runs, in which browser, and
// how the tests are shared out (mobile-runner/src/screens/OptionsScreen.tsx).

// The drop-downs.
import { Dropdown } from "./shell/Dropdown";

export class OptionsPage {
  get page() {
    return $("id=panel-options");
  }

  // Where the site runs.
  readonly environment = new Dropdown("option-environment");
  get targetUrl() {
    return $("id=option-target-url");
  }

  // How the tests run.
  readonly browser = new Dropdown("option-browser");
  readonly shards = new Dropdown("option-shards");
  readonly retries = new Dropdown("option-retries");
  readonly workers = new Dropdown("option-workers");

  // Everything back as it was at first.
  get reset() {
    return $("id=options-reset");
  }
}

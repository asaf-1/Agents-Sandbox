// A drop-down of the Test Runner app, the same on every screen that has one: a box
// with the choice in it, and a sheet with the list (Select in
// mobile-runner/src/components/sheets.tsx).

// Scrolling to a part, and waiting for it to stop before a press.
import { press } from "../../../android";

export class Dropdown {
  // `id` is the testID the app gives the box.
  constructor(private readonly id: string) {}

  // The box, the choice shown in it, and the sheet with the list.
  get box() {
    return $(`id=${this.id}`);
  }
  get value() {
    return $(`id=${this.id}-value`);
  }
  get sheet() {
    return $(`id=${this.id}-sheet`);
  }

  // One line of the list. The first one, "all of them", has no value. Android is
  // asked for the whole id: some have a colon, which it reads in its own way.
  choice(value: string) {
    return $(
      `android=new UiSelector().resourceId("${this.id}-${value || "all"}")`,
    );
  }

  // Opens the list and picks one; done when the list is closed again.
  async pick(value: string): Promise<void> {
    await press(this.box);
    await press(this.choice(value));
    await expect(this.sheet).not.toBeExisting({
      message: `picking "${value || "all"}" closes the list`,
    });
  }
}

// Settings in the Test Runner app: the account, Users for an administrator, the
// app's own choices, and signing out
// (mobile-runner/src/screens/SettingsScreen.tsx).

export class SettingsPage {
  get page() {
    return $("id=panel-settings");
  }

  // Who is signed in, and their role.
  get username() {
    return $("id=session-username");
  }
  get role() {
    return $("id=session-role");
  }

  // The Users line (administrators only).
  get users() {
    return $("id=settings-users");
  }

  // The theme, one of three.
  theme(choice: "system" | "light" | "dark") {
    return $(`id=theme-${choice}`);
  }

  // Where runs go: its line, and the sheet it opens.
  get runsGoTo() {
    return $("id=runs-go-to");
  }
  get runsGoToSheet() {
    return $("id=runs-go-to-sheet");
  }
  get repository() {
    return $("id=dispatch-repo");
  }
  get branch() {
    return $("id=dispatch-ref");
  }
  get workflow() {
    return $("id=dispatch-workflow");
  }

  get signOut() {
    return $("id=signout-button");
  }
}

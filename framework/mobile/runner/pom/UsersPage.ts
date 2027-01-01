// Users in the Test Runner app, for an administrator: the accounts on the runner,
// and the sheet that changes one (mobile-runner/src/screens/UsersScreen.tsx).

export class UsersPage {
  // The screen, and the part of it that scrolls.
  get page() {
    return $("id=panel-users");
  }
  get list() {
    return $("id=users-page");
  }

  // One person's line, and their role on it.
  person(username: string) {
    return $(`id=user-${username}`);
  }
  roleOf(username: string) {
    return $(`id=user-${username}-role`);
  }

  // How accounts are made on this runner.
  get signUpMode() {
    return $("id=users-signup-mode");
  }
  get inviteCode() {
    return $("id=users-invite-code");
  }

  // A person's sheet: its three buttons, why some are off, and a refusal.
  get sheet() {
    return $("id=user-sheet");
  }
  get changeRole() {
    return $("id=user-role");
  }
  get resetPassword() {
    return $("id=user-password");
  }
  get delete() {
    return $("id=user-delete");
  }
  get locked() {
    return $("id=user-locked");
  }
  get problem() {
    return $("id=user-error");
  }

  // After Reset password: the new one, and its two buttons.
  get newPassword() {
    return $("id=user-new-password");
  }
  get savePassword() {
    return $("id=user-password-save");
  }
  get cancelPassword() {
    return $("id=user-password-cancel");
  }

  // After Delete: Keep, and Delete again.
  get keep() {
    return $("id=user-delete-cancel");
  }
  get confirmDelete() {
    return $("id=user-delete-confirm");
  }
}

// The app's Edit profile screen, for the phone tests (EditProfileScreen in
// mobile/src/screens/YouScreens.tsx).

export class EditProfilePage {
  // The whole screen, and its boxes.
  get page() {
    return $("id=edit-profile-page");
  }
  get fullName() {
    return $("id=profile-full-name");
  }
  get phone() {
    return $("id=profile-phone");
  }
  get address() {
    return $("id=profile-address");
  }
  get city() {
    return $("id=profile-city");
  }
  get postalCode() {
    return $("id=profile-postal");
  }

  // The Country line, and one country of the list it opens (United-States).
  get country() {
    return $("id=profile-country");
  }
  countryChoice(name: string) {
    return $(`id=profile-country-${name}`);
  }

  // Save, what is wrong, and "Saved."
  get save() {
    return $("id=profile-save");
  }
  get problem() {
    return $("id=profile-error");
  }
  get saved() {
    return $("id=profile-saved");
  }
}

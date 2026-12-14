// The app's Cards tab, for the phone tests (mobile/src/screens/CardsScreen.tsx).

export class CardsScreen {
  // The whole screen.
  get page() {
    return $("id=cards-page");
  }

  // One card's Freeze switch (Android reads it as checked when frozen), and
  // the card's status line, by the card's id.
  freeze(cardId: string) {
    return $(`id=card-freeze-${cardId}`);
  }
  status(cardId: string) {
    return $(`id=card-status-${cardId}`);
  }
}

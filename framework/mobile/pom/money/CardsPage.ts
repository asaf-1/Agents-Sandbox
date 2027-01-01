// The app's Cards tab, for the phone tests (mobile/src/screens/CardsScreen.tsx).

export class CardsPage {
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

  // No card yet: the button that orders one. A card for another account.
  get order() {
    return $("id=cards-issue");
  }
  getCard(accountId: string) {
    return $(`id=card-get-${accountId}`);
  }

  // One card: its picture, what it spent today, the line that shows or hides its
  // details, and the details themselves, by the card's id.
  picture(cardId: string) {
    return $(`id=card-masked-${cardId}`);
  }
  spent(cardId: string) {
    return $(`id=card-spent-${cardId}`);
  }
  detailsLine(cardId: string) {
    return $(`id=card-details-${cardId}`);
  }
  number(cardId: string) {
    return $(`id=card-number-${cardId}`);
  }
  expires(cardId: string) {
    return $(`id=card-expires-${cardId}`);
  }
  code(cardId: string) {
    return $(`id=card-cvv-${cardId}`);
  }

  // Why the cards didn't load, or what the bank refused.
  get problem() {
    return $("id=cards-error");
  }
}

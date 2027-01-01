// Practice mode: the catalogue of planted bugs, and the set of flags the
// switch arms.
//
// This is the one place the bug list lives in code. The switch in the top bar
// arms exactly these flags, and the Practice page at /app/practice reads the
// same rows, so the two can never drift apart. `docs/react-surface-defects.md`
// stays as the written reference for people reading the repo.
//
// Every bug is armed for one visitor's run key only (see FLAG_DEFAULTS and
// getRunKey in server.js), so turning practice mode on never changes what
// anybody else sees. Which bugs are armed is deliberately not saved anywhere:
// a visitor turns them on, practises, and leaves. A visitor may arm them all
// (the switch) or pick some (the Practice page). What a signed-up customer
// has found is saved, in bank_practice_progress (bank/progress.js).

// A bug the practice switch turns on.
//
//   flag    the runtime flag, and the row's id
//   value   what the flag is set to (true, or a replacement string)
//   title   what goes wrong, in a sentence
//   where   where to go and look
//   kind    the family it belongs to, for grouping
//   verdict REPORT (a real fault; file it) or HEAL (the test should adapt)
//   hint    what to try, without giving it away
//   reveal  what is actually wrong, and why it is easy to miss
const BUGS = [
  // --- The back office: access control ------------------------------------
  // The value is the one the server checks (DELETE /api/users/:id in
  // server.js); until 2026-11-20 it was `true`, which never fired.
  {
    flag: "rbacBug",
    value: "editor-delete",
    title: "An Editor is allowed to delete a user",
    where:
      "/app/users, signed in to the back office as an Editor (bob@demo.local, on /app/account)",
    kind: "Access control",
    verdict: "REPORT",
    hint: "Sign in as an Editor and try to delete a user you created. Watch what the server answers, not what the page shows.",
    reveal:
      "The page shows Delete to an Admin only, but the server answers 200 and deletes the user for an Editor too. Hiding a control is not a permission check: anything the UI refuses must also be refused by the API, because a request can be sent without the UI.",
  },

  // --- The React back office ---------------------------------------------
  {
    flag: "userCreateConflict",
    value: true,
    title: "A new user appears in the table, then vanishes",
    where: "/app/users — create a user",
    kind: "Async / state",
    verdict: "REPORT",
    hint: "Create a user and watch the row closely for a second after you submit.",
    reveal:
      "The page adds the row before the server has agreed (an optimistic update). The server answers 409, so the row rolls back. The bug is that nothing tells the person it failed — the row simply disappears.",
  },
  {
    flag: "usersSearchStale",
    value: true,
    title: "Search shows the results for what you typed a moment ago",
    where: "/app/users — the search box",
    kind: "Async / closure",
    verdict: "REPORT",
    hint: "Type a few letters quickly, then a few more. Compare what is in the box with what is in the table.",
    reveal:
      "The debounced search closes over the previous query, so it always runs one keystroke behind. It looks right if you type slowly, which is why it survives manual testing.",
  },
  {
    flag: "usersLocaleBug",
    value: true,
    title: "A date is formatted in the wrong country's style",
    where: "/app/users — the 'Directory as of' line",
    kind: "Internationalisation",
    verdict: "REPORT",
    hint: "Look at how the date is punctuated, and compare it with the rest of the site.",
    reveal:
      "The date is formatted as de-DE (15.01.26) while the rest of the page is en-US. 01.02.26 is the first of February in one and the second of January in the other, so the same string means two different days.",
  },
  {
    flag: "usersA11yBug",
    value: true,
    title: "A form field has no name a screen reader can use",
    where: "/app/users — the New user dialog",
    kind: "Accessibility",
    verdict: "REPORT",
    hint: "The field looks labelled on screen. Run an accessibility check over the dialog, or try it with a screen reader.",
    reveal:
      "The Name input has visible text beside it but nothing connecting the two — no `for`/`id` pair and no `aria-label`. Anyone not looking at the screen hears an unnamed text box. axe reports it as a `label` violation.",
  },
  {
    flag: "ordersRefreshLabel",
    value: "Reload",
    title: "A button's text changes, but nothing else does",
    where: "/app/orders — the Refresh button",
    kind: "DOM / selector",
    verdict: "HEAL",
    hint: "Nothing is broken for a person here. Think about what it does to a test that finds the button by its words.",
    reveal:
      "Refresh becomes Reload. The button still works and its `data-testid` is unchanged, so this is not a fault to report — it is a test that should have been written against the test id instead of the visible text. The one case here where the right answer is to fix the test.",
  },
  {
    flag: "productSchemaDrift",
    value: true,
    title: "A price comes back as text instead of a number",
    where: "GET /api/products",
    kind: "API contract",
    verdict: "REPORT",
    hint: "The page still looks fine. Read the raw JSON, and compare it with the published schema at /api/docs.",
    reveal:
      '`price` is sent as "19.99" rather than 19.99. JavaScript hides it — the page prints it the same either way — but anything doing arithmetic concatenates instead of adding, and the response violates the OpenAPI schema the API publishes about itself.',
  },

  // --- The bank: money ----------------------------------------------------
  {
    flag: "bankNegativeTransfer",
    value: true,
    title: "Sending a negative amount pulls money the other way",
    where: "/app/bank/transfer",
    kind: "Validation",
    verdict: "REPORT",
    hint: "Try an amount that is not a sensible amount of money.",
    reveal:
      'The amount is checked for "not zero" instead of "above zero", in the form and again on the server. Send -50 and the sender gains 50 while the recipient loses it.',
  },
  {
    flag: "bankDoubleSubmit",
    value: true,
    title: "One transfer, charged twice",
    where: "/app/bank/transfer — the Confirm button",
    kind: "Async / state",
    verdict: "REPORT",
    hint: "Press Confirm twice, quickly, the way an impatient person does on a slow connection.",
    reveal:
      "The button stays enabled while the request is in flight, and each click sends a fresh idempotency key, so the server treats them as two separate transfers. The key exists precisely to stop this, and the page defeats it.",
  },
  {
    flag: "bankTransferRace",
    value: true,
    title: "Two transfers at once overdraw the account",
    where: "POST /api/bank/transfers",
    kind: "Concurrency",
    verdict: "REPORT",
    hint: "One at a time is always fine. Send two large ones at the same instant.",
    reveal:
      'Check-then-act: the balance is read, checked, and written back later without an "only if there is still enough" condition. Both requests read the same balance, both pass, and the account goes negative. Clicking slowly never finds this.',
  },
  {
    flag: "bankStaleBalance",
    value: true,
    title: "The balance does not change after you move money",
    where: "/app/bank — after making a transfer",
    kind: "Async / cache",
    verdict: "REPORT",
    hint: "Make a transfer, then go back to the overview without reloading the page.",
    reveal:
      "The transfer really happened — the receipt is right and a reload shows the truth. The cached balances are simply never refreshed, so the page keeps showing numbers that are no longer true.",
  },
  {
    flag: "bankDateFilterOffByOne",
    value: true,
    title: "A date range quietly leaves out its last day",
    where: "/app/bank/accounts/{id} — the history filter, and the CSV",
    kind: "Off-by-one",
    verdict: "REPORT",
    hint: "Filter to a range whose last day you know has a transaction in it.",
    reveal:
      'The period ends at the start of the "to" day instead of the start of the day after, so everything on that final day is dropped. The answer looks completely reasonable, which is why it survives.',
  },
  {
    flag: "bankStatementTotal",
    value: true,
    title: "The statement's total does not match its own rows",
    where: "/app/bank/accounts/{id} — download the CSV",
    kind: "Reporting",
    verdict: "REPORT",
    hint: "Add the rows up by hand and compare with the Total line.",
    reveal:
      "The total skips the last row. On a statement with many rows the difference is small enough to look like a rounding quirk rather than a missing entry.",
  },
  {
    flag: "bankLoanRounding",
    value: true,
    title: "The loan's payments never actually pay it off",
    where: "/app/bank/loans — ask for a quote and open the schedule",
    kind: "Rounding",
    verdict: "REPORT",
    hint: "Scroll to the last month of the schedule and look at what is left.",
    reveal:
      "The monthly payment is cut off rather than rounded, so every month is a fraction short and the final month never settles. A balance is still owed at the end of the term.",
  },
  {
    flag: "bankPayeeIdor",
    value: true,
    title: "You can delete somebody else's saved payee",
    where: "DELETE /api/bank/payees/{id}",
    kind: "Security / IDOR",
    verdict: "REPORT",
    hint: "Two customers, one payee id. The UI will never offer you this — send the request yourself.",
    reveal:
      "The delete looks the payee up by id and never checks whose it is. Knowing the id is enough. This is an IDOR: the object is referenced directly, and ownership is assumed rather than verified.",
  },

  // --- The bank: connected screens ---------------------------------------
  {
    flag: "bankNotificationCount",
    value: true,
    title: "The unread badge never goes down",
    where: "The bell in the top bar, and /app/notifications",
    kind: "Async / state",
    verdict: "REPORT",
    hint: "Read your notifications, then look at the badge again.",
    reveal:
      "The count query counts every notification rather than the unread ones, so marking them read changes nothing. The list is right; only the number is wrong.",
  },
  {
    flag: "bankRequestDoublePay",
    value: true,
    title: "A money request can be paid twice",
    where: "/app/bank/requests",
    kind: "Concurrency / state",
    verdict: "REPORT",
    hint: "Pay a request, then try to pay the same one again.",
    reveal:
      'The claim updates the request without the condition "only while it is still pending", so a second payment goes through and the money moves twice for one request.',
  },
  {
    flag: "bankSupportStatus",
    value: true,
    title: "A customer's reply never reaches support",
    where: "/app/support — reply to an answered ticket",
    kind: "Workflow / state",
    verdict: "REPORT",
    hint: "Reply to a ticket that staff have already answered, then look at it from the support inbox.",
    reveal:
      'The reply keeps the ticket on "answered" instead of setting it back to "open", so it never returns to the support queue. The customer sees their message; staff never do.',
  },

  // --- The bank: GraphQL --------------------------------------------------
  {
    flag: "bankGraphqlOwnerLeak",
    value: true,
    title: "A nested field returns another customer's name and email",
    where: "POST /api/bank/graphql, and the explorer at /app/graphql",
    kind: "Access control",
    verdict: "REPORT",
    hint: "Ask a transaction for the details of whoever is on the other side of it.",
    reveal:
      "The nested resolver loads the counterparty without checking who is asking. The top-level query is guarded; the field underneath it is not. In GraphQL the caller picks the shape, so every field needs its own check.",
  },
  {
    flag: "bankGraphqlErrorDetail",
    value: true,
    title: "An error replies with the server's own stack trace",
    where: "POST /api/bank/graphql",
    kind: "Information leak",
    verdict: "REPORT",
    hint: "Make something fail unexpectedly and read the whole error, not just its message.",
    reveal:
      "The error shaper passes the original error straight through, so the answer carries the internal message and a stack trace — file paths, library versions, and the shape of the database.",
  },
  {
    flag: "bankGraphqlDepth",
    value: true,
    title: "A deeply nested query is run instead of refused",
    where: "POST /api/bank/graphql",
    kind: "Resource exhaustion",
    verdict: "REPORT",
    hint: "Follow a relationship back and forth: account to transaction to account, and keep going.",
    reveal:
      "The depth limit is skipped, and the cost limit beside it. Because the caller writes the query and types can point back at each other, a short request can ask for an enormous amount of work. A depth limit is the cheapest guard against that, and a cost limit catches the wide queries it misses.",
  },

  // --- The exchange -------------------------------------------------------
  {
    flag: "bankCryptoPriceType",
    value: true,
    title: "A price comes back as text instead of a number",
    where: "GET /api/bank/market",
    kind: "API contract",
    verdict: "REPORT",
    hint: "The market page looks fine. Read the raw JSON and check it against the published schema.",
    reveal:
      "`priceMicros` is sent with quotes around it. The page renders it identically, so only a schema check or arithmetic catches it — which is exactly what a contract test is for.",
  },
  {
    flag: "bankQuoteExpired",
    value: true,
    title: "A price you were quoted minutes ago still goes through",
    where: "/app/markets/{coin} — the trade panel",
    kind: "Time / state",
    verdict: "REPORT",
    hint: "Ask for a price, then wait past the countdown before confirming.",
    reveal:
      "The expiry on the quote is never checked, so a stale price is honoured. In a market that moves every second, that is money made or lost for free — and in the right direction, every time.",
  },
  {
    flag: "bankProfitSign",
    value: true,
    title: "A gain is shown as a loss, and a loss as a gain",
    where: "/app/portfolio",
    kind: "Sign / display",
    verdict: "REPORT",
    hint: "Buy something, then compare what you paid with what the page says you are up or down.",
    reveal:
      "The sign on the unrealised figure is flipped. The size is right, which is what makes it slip past: the number looks plausible, and only the direction is wrong.",
  },
  {
    flag: "bankFeeHidden",
    value: true,
    title: "The total on a quote leaves the fee out",
    where: "/app/markets/{coin} — sell something",
    kind: "Money / display",
    verdict: "REPORT",
    hint: "Note what the quote says you will receive, then check what actually arrives in your account.",
    reveal:
      "The quote shows the value before the fee as the total, while the trade charges the real one. The customer agrees to one number and gets another.",
  },

  // --- The wallet ---------------------------------------------------------
  {
    flag: "bankBadAddress",
    value: true,
    title: "A mistyped address is accepted and the coin is lost",
    where: "/app/wallet — send",
    kind: "Validation",
    verdict: "REPORT",
    hint: "Change one character in the middle of a valid address and send to it.",
    reveal:
      "The address's checksum is never verified. The send reports success, the coin leaves your wallet, and no wallet holds that address — the history row says it never landed. This is the one bug here that cannot be undone.",
  },
  {
    flag: "bankCryptoFloat",
    value: true,
    title: "You send slightly less than you typed",
    where: "/app/wallet — send or swap",
    kind: "Floating point",
    verdict: "REPORT",
    hint: "Type 0.29 and read back what the preview says you are sending.",
    reveal:
      "The decimal is multiplied as a float and then cut off, so 0.29 becomes 0.28999999. Binary floating point cannot hold most decimals exactly — the same reason 0.1 + 0.2 is 0.30000000000000004. The fix is to read the digits as text, which is what the correct path does.",
  },
  {
    flag: "bankWalletSilentRefusal",
    value: true,
    title: "The bank refuses a swap or a send, and the page says nothing",
    where: "/app/wallet — send or swap",
    kind: "Error handling",
    verdict: "REPORT",
    hint: "Swap far more coin than you hold, and look for the page to tell you why it didn't happen.",
    reveal:
      "The bank refuses correctly (409, There isn't enough to cover that) and no coin moves, but the page only shows messages that belong to a field and drops every other one, so the button seems to do nothing. A refusal the user never sees is a bug too: check what the page says, not only that the money is safe.",
  },

  // --- Devices ------------------------------------------------------------
  {
    flag: "bankEndOthersKeepsOne",
    value: true,
    title: '"Log out everywhere else" leaves one device signed in',
    where: "/app/devices — signed in from two other browsers",
    kind: "Off-by-one",
    verdict: "REPORT",
    hint: "Sign in from three browsers, press the button in one, and count what is left on the other two.",
    reveal:
      "The query that ends the other sessions skips the most recently used one, so the number the page reports is one short and a device the customer meant to sign out stays signed in. With one other device it looks like nothing happened at all; the gap only shows with two or more.",
  },
  // --- Scheduled payments -------------------------------------------------
  {
    flag: "bankMonthlyRepeatOverflow",
    value: true,
    title: "A monthly payment set for the 31st skips February",
    where:
      "/app/bank/bills — a monthly scheduled payment, with your date moved past the 31st (+1 day, in the top bar)",
    kind: "Dates and time",
    verdict: "REPORT",
    hint: "Schedule a monthly payment for the 31st of a month, advance your clock past it, and read the next date it shows.",
    reveal:
      "The next date is worked out by adding one to the month and keeping the day, and JavaScript rolls a 31st that does not exist over into the month after: January 31 plus one month becomes March 3, so February is never paid. The fix is to clamp the day to the length of the next month, which is what the correct path does.",
  },
  // --- Cards --------------------------------------------------------------
  {
    flag: "bankCardLimitPerCharge",
    value: true,
    title: "Many small purchases walk past a card's daily limit",
    where: "/app/bank/cards — spend with a card",
    kind: "Validation",
    verdict: "REPORT",
    hint: "Set a daily limit, then pay a few amounts that are each below it but together above it.",
    reveal:
      "The limit is compared with the single purchase instead of the day's total, so every purchase under the limit goes through and the day's spending climbs past it. The correct path adds today's approved purchases first. A limit that only looks at one transaction is the most common way a 'daily' limit turns out not to be daily.",
  },
  // --- Limit orders ---------------------------------------------------------
  {
    flag: "bankSellLimitInverted",
    value: true,
    title: "A sell order fills below the limit you set",
    where:
      "/app/markets/BTC — place a sell order with a limit well above the price",
    kind: "Validation",
    verdict: "REPORT",
    hint: "Buy some coin, then place a sell order with a limit far above today's price and watch what happens on your next click.",
    reveal:
      "The comparison for a sell points the wrong way: it fills when the price is at or below the limit instead of at or above it. The customer asked for at least that price and gets less. A buy order is unaffected, which is why it is easy to miss until somebody sells.",
  },
  // --- API keys -------------------------------------------------------------
  {
    flag: "bankKeyScopeLeak",
    value: true,
    title: "A read-only API key can add a payee",
    where:
      "/app/developer — make a read key, then POST /api/bank/payees with it",
    kind: "Access control",
    verdict: "REPORT",
    hint: "Make a key with the read scope and try each write endpoint with it. All but one answer 403.",
    reveal:
      "The scope check skips one write endpoint, POST /api/bank/payees, so a key that may only read can add a payee. Every other change is refused. A permission check with one exception is the hardest kind to notice, because the rule works everywhere you happen to try first.",
  },

  // --- The database and GraphQL (plan 2, phase B) -----------------------------
  {
    flag: "bankMemoNoLimit",
    value: true,
    title: "A transfer memo of any length is stored",
    where:
      "/app/bank/transfer, or POST /api/bank/transfers with a very long memo",
    kind: "Data integrity",
    verdict: "REPORT",
    hint: "The page says how long a memo may be. Send a much longer one through the API, then read it back from the history.",
    reveal:
      "The server's length check is skipped, and nothing behind it says no: the memo columns in the database have no length constraint of their own (bank/schema.sql). One check in the app is the only line of defence, so when it slips, 5,000 characters land in the history and the statement. A constraint in the database would have refused it.",
  },
  {
    flag: "bankGraphqlKeyScope",
    value: true,
    title: "A read-only API key can pay with a card through GraphQL",
    where: "POST /api/bank/graphql with a read key, the chargeCard mutation",
    kind: "Access control",
    verdict: "REPORT",
    hint: "Make a read key on /app/developer. REST refuses every change it tries; try the same changes as GraphQL mutations.",
    reveal:
      "GraphQL refuses mutations to a read key by reading the document, and one mutation, chargeCard, is let through. REST still answers 403 for the very same charge, so a test that only checks REST never sees it. Two doors to one rule need the rule in both.",
  },
  {
    flag: "bankCursorSkip",
    value: true,
    title: "Paging the history with cursors loses a row",
    where: "POST /api/bank/graphql, MoneyAccount.history with first and after",
    kind: "Off-by-one",
    verdict: "REPORT",
    hint: "Page through an account's history two rows at a time, collect every id, and compare with total.",
    reveal:
      "The page after a cursor starts one row late, so the first row of every next page is on no page at all. Each page looks complete and total is right, which is what hides it: only collecting every page and counting shows the gap.",
  },

  // --- The gear shop ("a more real back end", phase 2) ------------------------
  {
    flag: "bankShopOversell",
    value: true,
    title: "The last item in stock sells twice",
    where:
      "/app/products/<a product with 1 in stock> — two customers check out at the same moment",
    kind: "Concurrency",
    verdict: "REPORT",
    hint: "One checkout at a time is always fine. Put the last one in two customers' carts and pay with both at the same instant.",
    reveal:
      "The stock is read before the payment with no lock, the request waits, and the new stock is written as 'what I read minus what I bought'. Both checkouts read 1, both pass, both write 0: two orders, two payments, one item. The stock still reads 0, so nothing on the page looks wrong; only counting the orders shows it. The correct path locks the product row and takes the stock 'only if there is still enough'.",
  },
  {
    flag: "bankShopClientPrice",
    value: true,
    title: "Checkout charges whatever total the browser sends",
    where: "POST /api/bank/shop/checkout — the expectedTotalCents field",
    kind: "Access control",
    verdict: "REPORT",
    hint: "Checkout sends the total you were shown. Send a different one and read what your account was charged.",
    reveal:
      "The total the page showed is meant as a check: if it differs from the server's own total, nothing is charged and the new total comes back. With the bug the server charges the number the browser sent instead, so editing the request buys an $820 miner for $1. The order's lines still say $820, which is how a reviewer spots it. Never trust a price that came from the client.",
  },
  {
    flag: "bankShopBackorderBuyable",
    value: true,
    title: "A backordered product can still be bought",
    where: "POST /api/bank/shop/cart with a Backordered product (sku-009, say)",
    kind: "Validation",
    verdict: "REPORT",
    hint: "The page hides Add to cart on a Backordered product. Try adding one through the API.",
    reveal:
      "The rule lives only in the page: the button is hidden, and the server never checks the status, so the API takes it into the cart and checkout sells it. A rule enforced only in the browser is not a rule; the server has to say no too.",
  },

  // --- The shop's back office (phase 3) ----------------------------------------
  {
    flag: "bankShopRefundTwice",
    value: true,
    title: "One shop order, refunded twice",
    where:
      "/app/admin/shop-orders, or POST /api/bank/admin/shop/orders/<id>/refund twice",
    kind: "Business logic",
    verdict: "REPORT",
    hint: "Refund an order, then send the same refund again.",
    reveal:
      "The refund does not check whether the order was already refunded, so the second one pays the whole total back again and puts the stock back twice. refundedCents ends up at twice the total, which is the evidence.",
  },
  {
    flag: "bankShopStatusSkip",
    value: true,
    title: "An order jumps steps, or goes backwards",
    where: "PATCH /api/bank/admin/shop/orders/<id> with a status",
    kind: "State machine",
    verdict: "REPORT",
    hint: "An order goes placed, packed, shipped, delivered, one step at a time. Ask for a step that is not the next one.",
    reveal:
      "Any of the four steps is accepted from any step, so a placed order becomes delivered without ever being packed or shipped, and a delivered one can go back to packed -- which also makes it refundable again. The correct path allows only the next step.",
  },
  {
    flag: "bankShopSupportRefund",
    value: true,
    title: "Read-only Support staff can refund an order",
    where:
      "POST /api/bank/admin/shop/orders/<id>/refund, signed in as Support (sam@)",
    kind: "Access control",
    verdict: "REPORT",
    hint: "The page hides Refund from Support. Send the refund through the API while signed in as Support.",
    reveal:
      "The refund route checks 'is this staff?' instead of 'is this an Admin?', so Support -- read-only everywhere else -- can send money back. Moving an order still refuses Support, which is why it is easy to miss: the rule is right everywhere you look first.",
  },

  // --- Bank rules (phase 4) ------------------------------------------------------
  {
    flag: "bankIdempotencyMismatch",
    value: true,
    title: "A reused Idempotency-Key hides a different payment",
    where:
      "POST /api/bank/transfers (or any money request) with an Idempotency-Key",
    kind: "API contract",
    verdict: "REPORT",
    hint: "Send a transfer with an Idempotency-Key. Then send a different amount with the same key and read the answer.",
    reveal:
      "A key is tied to the request it was first used with. The same key with a different amount should be refused (422), because the client is asking for a new payment by mistake. With the bug the first result comes back as if the new payment went through -- the client believes money moved that never did.",
  },
  {
    flag: "bankAuditGraphqlGap",
    value: true,
    title: "Changes made through GraphQL leave no trace in the audit log",
    where: "/app/admin/audit after a transfer made with POST /api/bank/graphql",
    kind: "Logging / audit",
    verdict: "REPORT",
    hint: "Make the same transfer once through REST and once through GraphQL, then read the audit log as an Admin.",
    reveal:
      "GraphQL requests are never written to the log, so only the REST transfer shows up. The log looks complete to anyone who tests one door. Two doors to one action need the record in both -- the same lesson as every other GraphQL bug here.",
  },
  {
    flag: "bankRefundNoEntry",
    value: true,
    title: "A refund the statement never shows",
    where: "/app/admin/books after a shop refund",
    kind: "Data integrity",
    verdict: "REPORT",
    hint: "Refund a shop order, then compare the account's balance with its history, or open the Books page as an Admin.",
    reveal:
      "The money goes back to the account but no history row is written, so the balance no longer equals the sum of the history. The customer's statement is short by the refund, and the books check lists the account as out of balance. Every balance change needs its record in the same transaction.",
  },

  // --- Insights (md/plans/insights-service-plan.md, Part 7) ------------------
  // Three live in the Insights service, which holds no run keys: the bank
  // sends the ones armed for the caller with each call (bank/insights.js).
  {
    flag: "insightsOpeningCounted",
    value: true,
    title: "Insights counts your opening balance as money in",
    where: "/app/insights, as a customer who signed up this month",
    kind: "Reporting",
    verdict: "REPORT",
    hint: "Sign up, open Insights, and read Money in next to the page's own note on what counts.",
    reveal:
      "The service adds the opening row to money in, so a new customer's first month shows their whole starting balance as income, while the note on the same page says the opening balance isn't money in. It is real money, so the figure looks plausible; only reading the rule next to it gives it away.",
  },
  {
    flag: "insightsShareOfIncome",
    value: true,
    title: "The spending shares on Insights don't add up to 100%",
    where: "/app/insights, the percentage after each bar",
    kind: "Reporting",
    verdict: "REPORT",
    hint: "Spend money two or three ways, add some money in, then add up the percentages next to the bars.",
    reveal:
      "Each share is divided by money in instead of by what was spent, so the column adds up to spending as a share of income: 30%, or 240%, never 100%. The bars and amounts are right, so only adding the column catches it. A share of a whole has to be divided by that whole.",
  },
  {
    flag: "insightsOwnTransferCounted",
    value: true,
    title: "Moving money to your own Savings counts as spending and as income",
    where:
      "/app/insights with All accounts picked, after a transfer from Checking to your own Savings",
    kind: "Business logic",
    verdict: "REPORT",
    hint: "Move money between your own two accounts, then compare All accounts with each account on its own.",
    reveal:
      "With both accounts shown, a move between them never left you, so it is neither spending nor income. The service stops pairing its two sides, so the move counts once as Transfers and again as money in, and the 'left out' line disappears. Each account on its own still looks right, which is where most people check.",
  },
  {
    flag: "insightsRefundAsSpend",
    value: true,
    title: "A shop refund makes Shop spending go up",
    where:
      "/app/insights after a shop order is refunded (an Admin refunds it on /app/admin/shop-orders, alex@sandboxbank.test)",
    kind: "Business logic",
    verdict: "REPORT",
    hint: "Buy something in the shop, have an Admin refund it, then compare Shop on Insights with what you kept.",
    reveal:
      "A refund is stored as plus and should lower Shop. The service adds its size instead, so a refunded order counts as spending twice. It takes a second person, staff, to set up, which is why it is rarely tried.",
  },
  {
    flag: "insightsAccountIdor",
    value: true,
    title: "Insights answers for someone else's account",
    where: "GET /api/bank/insights?account=<another customer's account id>",
    kind: "Security / IDOR",
    verdict: "REPORT",
    hint: "Sign up twice, in two browsers. Signed in as the first, ask Insights about the second customer's account id.",
    reveal:
      "The bank checks that the id is a real account, not that it is yours, so another customer's spending, payees and income come back. The page only offers your own accounts, so it never shows there; only a request with someone else's id does. Every other route asks 'is this account the caller's?'; this one forgot.",
  },

  // --- More of the bank (Part 7): parts that had no planted bug ----------------
  {
    flag: "bankSignupEmailCase",
    value: true,
    title:
      "Signing up with capitals in the email makes an account you can't log in to",
    where:
      "/app/signup with an email like New.Person@example.com, then /app/login",
    kind: "Validation",
    verdict: "REPORT",
    hint: "Sign up with capital letters in your email, log out, then log in with exactly what you typed.",
    reveal:
      "Sign-up stores the email as typed, but log-in lowers it before looking it up, so the two never match: the account exists and can't be entered. The email column compares letter for letter, so Maya.New@ and maya.new@ also become two accounts. One identifier needs one rule everywhere it is written or read.",
  },
  {
    flag: "bankLoanRejectPays",
    value: true,
    title: "A rejected loan still pays the money in",
    where:
      "/app/admin/loans (an Admin rejects the loan, alex@sandboxbank.test), then the customer's /app/bank",
    kind: "Workflow / state",
    verdict: "REPORT",
    hint: "Ask for a loan as a customer, reject it as an Admin, then read the customer's balance and history.",
    reveal:
      "The loan is saved as rejected and the customer is told so, but the money is paid in as if it were approved, with a loan payment row in the history. The status is right everywhere you look first; only the balance shows it.",
  },
  {
    flag: "bankLoyaltyCountsRefunds",
    value: true,
    title: "A refunded order still counts towards your loyalty discount",
    where:
      "/app/shop/cart after a big order is refunded (an Admin refunds it on /app/admin/shop-orders)",
    kind: "Business logic",
    verdict: "REPORT",
    hint: "Spend past a loyalty tier in one order, have an Admin refund it, then put something in the cart and read the discount.",
    reveal:
      "The tier adds up every order the customer placed, refunded ones too, so money that came back still buys the bigger discount, and checkout charges the lower price. The rule is that refunds are left out. The cart, the product page and checkout read the same tier through REST and GraphQL.",
  },
  {
    flag: "bankAlertRepeats",
    value: true,
    title: "A price alert tells you again on every visit",
    where:
      "/app/markets/BTC (set an alert the price has already reached), then the bell",
    kind: "State",
    verdict: "REPORT",
    hint: "Set an alert the price has already passed, then use the bank for a minute and count the bell's notifications.",
    reveal:
      "An alert should fire once and be marked fired. It is never marked, so every request checks it again and adds another notification, and the alert still reads as armed. A state change that never happens repeats forever.",
  },
  {
    flag: "bankCardUnfreezeOwn",
    value: true,
    title: "A customer can unfreeze a card the bank froze",
    where:
      "PATCH /api/bank/cards/<id> with status active (or GraphQL updateCard), after an Admin freezes the card on /app/admin/users",
    kind: "Access control",
    verdict: "REPORT",
    hint: "Have an Admin freeze your card. The Cards page won't let you unfreeze it; send the unfreeze through the API.",
    reveal:
      "Only the bank may undo a bank freeze, so the customer's unfreeze should be refused with CARD_FROZEN_BY_BANK. The check is skipped, so the card works again. The page disables the button, which hides it from anyone who only clicks; both doors, the cards route and GraphQL's updateCard, skip the same check.",
  },

  // --- Signing up, and people who already have an account --------------------
  {
    flag: "bankSignupPasswordCut",
    value: true,
    title: "You can sign up, but you can't come back",
    where:
      "/app/signup with a password longer than 8 characters, then log out and /app/login",
    kind: "Data integrity",
    verdict: "REPORT",
    hint: "Create an account with a long password, log out, and log in again with exactly what you typed.",
    reveal:
      "Sign-up stores only the first 8 characters of the password, and signs you in at once, so everything looks fine until the next log-in, which checks the whole password and refuses it. The first 8 characters open the account. A sign-up test that stops at 'signed in' never sees it: log out and come back.",
  },
  {
    flag: "bankSignupTermsIgnored",
    value: true,
    title: "An account is opened without the terms being accepted",
    where:
      "POST /api/bank/register with acceptTerms false, or the phone app's Create an account with the terms switched off",
    kind: "Validation",
    verdict: "REPORT",
    hint: "The website won't send the form without the terms. Send the same sign-up yourself, without them.",
    reveal:
      "The server no longer checks acceptTerms, so it answers 201 and opens the account. The website's form still asks, which hides it from anyone who only uses the page; the phone app leaves the check to the server, so there it shows. A rule that only the page enforces is not enforced.",
  },
  {
    flag: "bankLoginLockEarly",
    value: true,
    title: "One wrong password and you are locked out",
    where: "/app/login with your own email and one wrong password",
    kind: "Off-by-one",
    verdict: "REPORT",
    hint: "Mistype your password once, then type it right.",
    reveal:
      "The bank should hold an email only after 5 wrong passwords in a row. The limit is 1, so the first slip already starts the hold, and the right password straight after it is refused too, for a minute. Tests that only try one wrong password, or only count up to the hold, both miss it: try wrong, then right.",
  },
  {
    flag: "bankLogoutKeepsSession",
    value: true,
    title: "Logging out leaves you logged in",
    where: "Log out from the account menu, log in again, then /app/devices",
    kind: "Security / session",
    verdict: "REPORT",
    hint: "Log out, log in again, and count your devices.",
    reveal:
      "Log out only removes the cookie from your browser. The session itself stays good on the server, so anyone who copied the cookie is still in, and Devices lists the session you ended. The page looks signed out either way; only the devices list, or replaying the old cookie, shows it.",
  },
  {
    flag: "bankProfilePhoneLost",
    value: true,
    title: "The profile says it saved your phone number, and forgets it",
    where:
      "/app/profile/edit (change the phone and something else), then reload",
    kind: "Data integrity",
    verdict: "REPORT",
    hint: "Save a phone number on your profile, then reload the page.",
    reveal:
      "The phone is left out of what is stored, but the server's answer repeats what you sent, so the page shows it as saved. Every other field is kept. Only a reload, or reading the profile again, shows the old number: trust what is read back, not what the save answered.",
  },
];

// How hard each bug is to find, by how you find it (not by how bad it is):
//   easy    in the browser, on one page, by using it
//   medium  in the browser with care: comparing two places, timing, a second
//           account, the raw JSON, or an accessibility check
//   hard    only by sending requests yourself (API, GraphQL, headers), or by
//           doing two things at the same instant or from several browsers
const LEVELS = {
  easy: [
    "userCreateConflict",
    "usersLocaleBug",
    "bankNegativeTransfer",
    "bankStaleBalance",
    "bankLoanRounding",
    "bankNotificationCount",
    "bankProfitSign",
    "bankCryptoFloat",
    "bankWalletSilentRefusal",
    "insightsOpeningCounted",
    "insightsShareOfIncome",
    "bankSignupPasswordCut",
    "bankLoginLockEarly",
    "bankProfilePhoneLost",
  ],
  medium: [
    "usersSearchStale",
    "usersA11yBug",
    "ordersRefreshLabel",
    "productSchemaDrift",
    "bankDoubleSubmit",
    "bankDateFilterOffByOne",
    "bankStatementTotal",
    "bankRequestDoublePay",
    "bankSupportStatus",
    "bankCryptoPriceType",
    "bankQuoteExpired",
    "bankFeeHidden",
    "bankBadAddress",
    "bankMonthlyRepeatOverflow",
    "bankCardLimitPerCharge",
    "bankSellLimitInverted",
    "bankRefundNoEntry",
    "insightsOwnTransferCounted",
    "bankSignupEmailCase",
    "bankLoanRejectPays",
    "bankAlertRepeats",
    "bankLogoutKeepsSession",
  ],
  hard: [
    "rbacBug",
    "bankTransferRace",
    "bankPayeeIdor",
    "bankGraphqlOwnerLeak",
    "bankGraphqlErrorDetail",
    "bankGraphqlDepth",
    "bankEndOthersKeepsOne",
    "bankKeyScopeLeak",
    "bankMemoNoLimit",
    "bankGraphqlKeyScope",
    "bankCursorSkip",
    "bankShopOversell",
    "bankShopClientPrice",
    "bankShopBackorderBuyable",
    "bankShopRefundTwice",
    "bankShopStatusSkip",
    "bankShopSupportRefund",
    "bankIdempotencyMismatch",
    "bankAuditGraphqlGap",
    "insightsRefundAsSpend",
    "insightsAccountIdor",
    "bankLoyaltyCountsRefunds",
    "bankCardUnfreezeOwn",
    "bankSignupTermsIgnored",
  ],
};

// Each bug's level, by flag. Every bug has exactly one, and every flag named
// is a bug: anything else stops the server at start-up, so a new bug cannot
// arrive without a level.
const LEVEL_OF = new Map();
for (const [level, flags] of Object.entries(LEVELS)) {
  for (const flag of flags) {
    if (LEVEL_OF.has(flag)) {
      throw new Error(`practice.js: ${flag} has two levels`);
    }
    LEVEL_OF.set(flag, level);
  }
}
for (const bug of BUGS) {
  if (!LEVEL_OF.has(bug.flag)) {
    throw new Error(`practice.js: ${bug.flag} has no level in LEVELS`);
  }
}
if (LEVEL_OF.size !== BUGS.length) {
  throw new Error("practice.js: LEVELS names a flag that is not a bug");
}

// The flags the switch arms, as the flag store wants them.
function practiceFlags() {
  return Object.fromEntries(BUGS.map((bug) => [bug.flag, bug.value]));
}

// The flags turned back to their defaults, for switching practice mode off.
function cleanFlags(defaults) {
  return Object.fromEntries(BUGS.map((bug) => [bug.flag, defaults[bug.flag]]));
}

// Exactly the bugs picked armed, and every other one back to its default,
// for the Practice page's own choice. The caller checks the flags are bugs.
function pickedFlags(flags, defaults) {
  const picked = new Set(flags);
  return Object.fromEntries(
    BUGS.map((bug) => [
      bug.flag,
      picked.has(bug.flag) ? bug.value : defaults[bug.flag],
    ]),
  );
}

// The bugs armed in a set of flags in force, by flag, in catalogue order.
function armedFlags(flags) {
  return BUGS.filter((bug) => flags[bug.flag] === bug.value).map(
    (bug) => bug.flag,
  );
}

// Whether a flag is one of the bugs.
function isBug(flag) {
  return LEVEL_OF.has(flag);
}

// The catalogue as the Practice page shows it: no `value`, because what a flag
// is set to is an implementation detail nobody practising needs, and each
// bug's level.
function catalogue() {
  return BUGS.map(({ value, ...rest }) => ({
    ...rest,
    level: LEVEL_OF.get(rest.flag),
  }));
}

module.exports = {
  BUGS,
  LEVELS,
  armedFlags,
  catalogue,
  cleanFlags,
  isBug,
  pickedFlags,
  practiceFlags,
};

// The wait inside the two planted race bugs (bankTransferRace, bankShopOversell).
// Each one reads a number, waits, and only then writes, so that two requests sent
// together both read the old number. Nothing here runs with the bugs off.
//
// The first request waits for the second one's read, and not for a fixed time. A
// fixed 250 ms failed once (2026-12-27): on a busy cluster the bank stood still for
// longer than that, and the second request read too late.

// A request that is alone goes on after this many short waits, about 2 seconds. Many
// short ones and not one long one: a server that stands still loses one of them, and
// the other request still gets its turn.
const TURNS = 20;
const TURN_MS = 100;

// The requests waiting now, by what they both read: what lets each one go on.
const waiting = new Map();

// Call it right after the read. The first request with this key waits; the second one
// lets it go on, and goes on itself at once.
function waitForTheOther(key, { turns = TURNS, turnMs = TURN_MS } = {}) {
  const goOn = waiting.get(key);
  if (goOn) {
    goOn();
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let left = turns;
    let timer;
    // Done waiting: the other one came, or nobody did.
    const done = () => {
      clearTimeout(timer);
      waiting.delete(key);
      resolve();
    };
    // One short wait after another.
    const turn = () => {
      if (left === 0) {
        done();
        return;
      }
      left -= 1;
      timer = setTimeout(turn, turnMs);
    };
    waiting.set(key, done);
    turn();
  });
}

module.exports = { waitForTheOther };

---
name: diagnosing-bugs
description: A strict loop for a hard bug, a failing test or a slow path. First a command that fails on the bug, then shrink it, then ranked guesses, then the fix with a guard test. Use when the user types /diagnosing-bugs.
disable-model-invocation: true
---

# Diagnosing bugs

A discipline for hard bugs. Skip a phase only when you say why.

## Rules that come before everything below

- **Planted bugs are deliberate.** First check whether the failure is one of the
  bank's planted bugs (`BUGS` in `bank/practice.js`). If it is, stop and say so.
  Never fix a planted bug.
- **Real-life scale.** No 100x loops or stress that real use never sees, unless
  the user says yes. A mock-only or extreme problem gets one line and waits for
  his word.
- **Nothing changes without his word.** Reading, running tests and showing output
  are fine. Temporary debug logs, the fix and the guard test each wait for him to
  say go. No git: never commit, push, stash or switch commits.
- **Redact.** Write `<REDACTED>` in place of any secret in a command, an output
  or a captured file. Quote only the lines that carry the signal.

## Phase 1: Build a feedback loop

This is the skill. With a fast, sure pass/fail signal that goes red on this bug,
you will find the cause. Without one, reading code will not save you.

Ways to build one, roughly in this order:

1. A failing test at the layer that reaches the bug: unit (`npm run test:unit`),
   API or browser (Playwright).
2. A curl or HTTP script against the local server.
3. A Playwright script that drives the page and checks the DOM, the console or
   the network.
4. A captured request or log, replayed through the code path on its own.
5. A small harness: one service, with the rest stubbed.
6. Bisection: if it broke between two commits, `git bisect run` with the loop.
   Only on the user's word, because it switches commits.
7. Last, a person in the loop: give the user numbered steps, one action each, and
   ask what he saw.

Start with the fastest run: `npm run test:sanity` for the website,
`npm run test:runner` (the stub) for the runner. Never the full suite to
reproduce.

Make the loop tight:

- Faster: narrow the scope, skip what the bug does not need.
- Sharper: check the exact symptom, not "it did not crash".
- Steadier: the same verdict on every run.

A bug that fails only sometimes: aim for a higher failure rate at real-life load.
Repeat the one test (`--repeat-each`), not the whole suite.

If you cannot build a loop, stop. Say what you tried, and ask the user for
access, a captured log, or a yes to add temporary logging. Do not guess without a
loop.

**Done when** you can name one command, already run once (show it and its
output), that fails on the user's exact symptom, gives the same verdict every
run, takes seconds, and runs without a person.

## Phase 2: Reproduce and shrink

Run the loop and watch it go red. Check that it is the user's failure, not a
nearby one: the wrong bug means the wrong fix.

Then cut inputs, steps and data one at a time, re-running the loop after each
cut, until every piece left is needed for the failure.

## Phase 3: Guess, then wait

Write 3 to 5 ranked guesses. Each one says what it predicts: "If X is the cause,
changing Y makes it pass." A guess with no prediction is dropped.

Show the ranked list to the user and wait. He often knows which one it is, or
has already ruled one out.

## Phase 4: Instrument

One probe per guess, and change one thing at a time. Use a debugger, or a
targeted log at the boundary that tells the guesses apart. Never "log everything
and search".

Tag every temporary log with `[DEBUG-xxxx]`, so the clean-up is one search.

For slowness, logs are usually the wrong tool: measure a baseline first, then
narrow it down. Measure before fixing.

## Phase 5: Fix and guard

Say the cause and the planned fix in plain words. Fix on the user's word.

Write the guard test before the fix, if there is a layer where the test meets the
bug the way real use does. If there is none, say so: that is a finding.

1. Turn the shrunk case into a failing test. Follow the repo's test rules: the
   test makes its own data (`uniqueRunKey` from `framework/helpers/bank.ts`),
   never changes a seeded row, and has a plain title and a message on each check.
2. Watch it fail.
3. Apply the fix.
4. Watch it pass.
5. Re-run the Phase 1 loop on the original case.

Fix the cause and the reason it could happen. A named risk gets a guard.

## Phase 6: Clean up

- The original case no longer fails (re-run the Phase 1 loop).
- The guard test passes, or the missing layer is written down.
- No `[DEBUG-` is left (search for it).
- Throwaway scripts and files a test wrote are deleted.
- Tell the user, in one line, which guess was right.

## Credit

Adapted from the `diagnosing-bugs` skill in
[mattpocock/skills](https://github.com/mattpocock/skills), under the MIT License:

> Copyright (c) 2026 Matt Pocock
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of
> this software and associated documentation files (the "Software"), to deal in
> the Software without restriction, including without limitation the rights to
> use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
> the Software, and to permit persons to whom the Software is furnished to do so,
> subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
> FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
> COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
> IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
> CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

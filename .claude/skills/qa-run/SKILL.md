---
name: qa-run
description: Run any test suite in this project by name. Use when the user wants to run tests, validate a change, or check regression.
allowed-tools: Bash Read
---

Run the requested test suite for this Playwright project at C:\Users\asafn\Desktop\GenAI+AgenticAI-Demo.

The user passed: $ARGUMENTS

Map the argument to the correct test path:

- "sanity" or "smoke" → tests/e2e/sanity/
- "functional" or "func" → tests/e2e/functional/
- "contracts" or "contract" → tests/e2e/contracts/
- "scenarios" or "scenario" or "agentic" → tests/e2e/scenarios/
- "non-functional" or "nonfunctional" or "perf" → tests/e2e/non-functional/
- "all" or no argument → run all tests
- "mobile" or "phone" or "appium" → not Playwright: `npm run test:mobile` (the bank app's 34 tests on the emulator; one file with `-- --spec tests/mobile/<file>.spec.ts`), `npm run test:mobile:py` for its 3 Python tests, and `npm run test:mobile:runner` ("runner app": the Test Runner app's 34, each on a pretend runner of its own)
  (Android apps on an emulator, with Appium and WebdriverIO; they start their
  own bank or runner, so step 1 is not needed). Needs Android Studio and Java
  17 on the PC. Expect `19 passed` spec files for the bank app, `16 passed` for
  the runner app.

Steps:

1. Usually skip this: the Playwright config starts its own server. Only when a
   suite needs one already running, check: curl -s http://127.0.0.1:4173/api/bank/health/ready
   If not: start `node server.js` in the background and wait for its ready line
   ("running at http://…"), never a fixed number of seconds (the iron rule
   against flaky tests, 2026-12-13).
2. Run: npx playwright test <path> --reporter=list
3. Report: passed count, failed count, any failure names and errors.
4. If failures exist, classify using framework/agents/diagnosis/FailureClassifier.ts categories and suggest next step.

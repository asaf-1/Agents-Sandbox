// Where the live runner is (agents-playground-test-runner in render.yaml). Used
// instead of address.ts only by `npm run mobile:runner:live`, which makes a
// second app, "Test Runner Live", beside the one the tests use. No test ever runs
// it: its users are real, and Start run there starts a real run on GitHub.
export const RUNNER_URL = "https://agents-playground-test-runner.onrender.com";

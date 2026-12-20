// Where the live bank is (agents-playground-app in render.yaml). Used instead of
// address.ts only by `npm run mobile:live`, which makes a second app, "Sandbox
// Bank Live", beside the one the tests use. No test ever runs it: its customers
// are kept in Neon.
export const BANK_URL = "https://agents-playground-app.onrender.com";

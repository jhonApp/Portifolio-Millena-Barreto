// The one place that decides how long a slow integration test may run.
//
// The integration config allows 30 s per test. A test that renders several PDFs, or generates several
// orders, passes that limit when the machine is busy (another session, the whole suite). Those tests
// import this constant instead of writing their own number, so the limit is changed in one place and
// `tests/unit/diagnostico/integration-timeouts.test.ts` fails when a file brings its own long timeout.
export const RENDER_TEST_TIMEOUT_MS = 120_000;

# Contributing

Thanks for considering a contribution.

## Getting started

```sh
npm install
npm test
```

## Guidelines

- **Match Plaid's documented shapes.** When adding or changing an endpoint, mirror
  Plaid's field names (snake_case), `request_id`, and error structure. Cite the
  Plaid docs in your PR. Add a test that starts the in-process server and asserts
  the response shape.
- **Keep data deterministic.** All generated data flows from the seed; don't
  introduce non-seeded randomness (it breaks reproducibility in CI).
- **Keep it dependency-free.** The server uses only Node's built-in `http`.
- Error scenarios live in `src/handlers.ts` (`SCENARIO_ERRORS`) — additions should
  use real Plaid `error_code`s.
- Use synthetic/example data only — never real account numbers or PII.
- Run `npm run typecheck` and `npm test` before a PR. CI runs on Node 24.

## Scope

This mocks **account information (AIS)** for Plaid. Payment initiation, other
providers (TrueLayer/Tink) and full Bank Income fidelity are out of scope for now
but welcome as clearly-separated additions.

## Reporting issues

Include the endpoint, the request, the response you got and the Plaid-documented
shape you expected. For security issues see [SECURITY.md](./SECURITY.md).

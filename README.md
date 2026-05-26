# open-banking-mock

A local, **dependency-free mock of Plaid's account-information (AIS) API**.
Develop and CI-test against deterministic, seedable fake data — no live Plaid
sandbox credentials, no network, no flakiness.

> Not affiliated with or endorsed by Plaid. Response shapes mirror Plaid's
> documented API to ease local development; verify against Plaid's docs for your
> integration.

```sh
npx @pametan/open-banking-mock --port 8080 --seed 42
# point your Plaid client's base URL at http://localhost:8080
```

## Why

Plaid's sandbox is great, but you don't always want a network round-trip (or
credentials) in unit tests, CI, demos or offline work. This serves the AIS
endpoints with realistic, **reproducible** data and lets you trigger error
scenarios on demand.

## Install / run

```sh
npm install --save-dev @pametan/open-banking-mock
```

Requires Node 24+. Run it as a server, embed it in tests, or use the Docker image.

### As a server (CLI)

```sh
open-banking-mock --port 8080 --seed 42 --transactions 30 --institution "First Platypus Bank"
```

### Embedded (tests)

```ts
import { startMockServer } from '@pametan/open-banking-mock';

const mock = await startMockServer({ seed: 42 }, 0); // 0 = ephemeral port
// point your Plaid client at mock.url, run your code…
await mock.close();
```

`createMockServer(config)` returns a plain Node `http.Server` if you'd rather
manage the lifecycle yourself.

### Docker

```sh
docker build -t open-banking-mock .
docker run -p 8080:8080 open-banking-mock --seed 42 --scenario default
```

## Endpoints

POST, matching Plaid's request/response shapes:

| Endpoint | Returns |
| --- | --- |
| `/link/token/create` | `link_token`, `expiration` |
| `/sandbox/public_token/create` | `public_token` |
| `/item/public_token/exchange` | `access_token`, `item_id` |
| `/accounts/get`, `/accounts/balance/get` | `accounts[]` (with `balances`), `item` |
| `/auth/get` | `accounts[]`, `numbers` (`ach`, plus `bacs`/`eft`/`international` slots) |
| `/identity/get` | `accounts[]` with `owners[]` |
| `/transactions/sync` | `added`/`modified`/`removed`, `next_cursor`, `has_more` |
| `/transactions/get` | `transactions[]` (paged), `total_transactions` |
| `/institutions/get` | `institutions[]` |
| `/item/get` | `item` |
| `/credit/bank_income/get` | a simplified income summary |
| `GET /health` | liveness check |

Auth isn't enforced — it's a mock. The `/auth/get` `bacs`/`eft` slots line up with
[`@pametan/modulus-check-uk`](https://github.com/pametan/modulus-check-uk) and
[`@pametan/eft-canada`](https://github.com/pametan/eft-canada) if you populate them.

## Deterministic data

All data is generated from `--seed` (default 1), so the same seed always yields
the same institutions, accounts (checking, savings, credit card with a limit) and
transactions (with `personal_finance_category`). Use `generateDataset({ seed })`
to get the data object directly.

## Error scenarios

Force a Plaid error on the data endpoints — per server (`--scenario` / `config.scenario`)
or per request (the `Plaid-Mock-Scenario` header):

| Scenario | Result |
| --- | --- |
| `default` | happy path |
| `item_login_required` | 400 `ITEM_LOGIN_REQUIRED` |
| `invalid_access_token` | 400 `INVALID_ACCESS_TOKEN` |
| `rate_limit` | 429 `TRANSACTIONS_LIMIT` |
| `institution_down` | 503 `INSTITUTION_DOWN` |

```sh
curl -X POST localhost:8080/accounts/get -H 'Plaid-Mock-Scenario: item_login_required' -d '{}'
```

## Development

```sh
npm install
npm run typecheck
npm test          # starts an in-process server and exercises every endpoint + scenario
npm run build
```

## Disclaimer

A testing aid that imitates Plaid's API shapes; not affiliated with Plaid, and
not for production traffic. Confirm shapes against Plaid's documentation. MIT
licensed — see [`LICENSE`](./LICENSE).

---

### Need the production version of this?

We're [Pametan](https://pametan.co) — a specialist fintech/regtech engineering
agency working across UK, US and Canadian rails (FCA · CFPB · FCAC). We build the
real open-banking integrations behind this — Plaid/TrueLayer/Tink connectivity,
consent flows, transaction enrichment and reconciliation.

**[Talk to us →](https://pametan.co/contact)**

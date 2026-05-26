/**
 * open-banking-mock — a local, dependency-free mock of Plaid's account-information
 * (AIS) API. Develop and CI-test against deterministic, seedable fake data without
 * live Plaid sandbox credentials. Not affiliated with Plaid.
 *
 * @packageDocumentation
 */
export { createMockServer, startMockServer } from './server.js';
export type { StartedServer } from './server.js';
export { generateDataset } from './data.js';
export { dispatch } from './handlers.js';
export type { MockResponse } from './handlers.js';
export type {
  MockConfig,
  Scenario,
  Dataset,
  Account,
  Transaction,
  Balances,
  Item,
  Owner,
  AchNumber,
} from './types.js';

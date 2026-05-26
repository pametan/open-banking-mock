import { strict as assert } from 'node:assert';
import { test, after, before } from 'node:test';
import { startMockServer, generateDataset } from '../src/index.js';
import type { StartedServer } from '../src/index.js';

let s: StartedServer;
before(async () => {
  s = await startMockServer({ seed: 42, transactionCount: 30 });
});
after(async () => {
  await s.close();
});

async function post(path: string, body: unknown = {}, headers: Record<string, string> = {}): Promise<{ status: number; json: any }> {
  const res = await fetch(`${s.url}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  return { status: res.status, json: await res.json() };
}

// ---- Link / token flow ----

test('link/token, sandbox public token, and exchange', async () => {
  const link = await post('/link/token/create', { user: { client_user_id: 'u1' }, products: ['transactions'] });
  assert.match(link.json.link_token, /^link-sandbox-/);
  assert.ok(link.json.request_id);

  const pub = await post('/sandbox/public_token/create', { institution_id: 'ins_mock_0', initial_products: ['transactions'] });
  assert.match(pub.json.public_token, /^public-sandbox-/);

  const ex = await post('/item/public_token/exchange', { public_token: pub.json.public_token });
  assert.match(ex.json.access_token, /^access-sandbox-/);
  assert.ok(ex.json.item_id);
});

// ---- Accounts / balance ----

test('accounts/get returns Plaid-shaped accounts with balances', async () => {
  const { status, json } = await post('/accounts/get', { access_token: 'access-sandbox-x' });
  assert.equal(status, 200);
  assert.ok(Array.isArray(json.accounts) && json.accounts.length >= 3);
  const a = json.accounts[0];
  assert.ok(a.account_id && a.type && a.subtype && a.mask);
  assert.equal(typeof a.balances.current, 'number');
  assert.equal(a.balances.iso_currency_code, 'USD');
  assert.ok(json.item.item_id);
});

test('credit card account exposes a limit', async () => {
  const { json } = await post('/accounts/balance/get', {});
  const cc = json.accounts.find((x: any) => x.type === 'credit');
  assert.ok(cc);
  assert.equal(typeof cc.balances.limit, 'number');
});

// ---- Auth (numbers) ----

test('auth/get returns ach numbers plus bacs/eft slots', async () => {
  const { json } = await post('/auth/get', {});
  assert.ok(Array.isArray(json.numbers.ach) && json.numbers.ach.length >= 1);
  const ach = json.numbers.ach[0];
  assert.match(ach.routing, /^\d{9}$/);
  assert.ok(ach.account && ach.account_id);
  assert.deepEqual(json.numbers.bacs, []);
  assert.deepEqual(json.numbers.eft, []);
});

// ---- Identity ----

test('identity/get attaches owners to accounts', async () => {
  const { json } = await post('/identity/get', {});
  assert.ok(json.accounts[0].owners[0].names.length >= 1);
  assert.ok(json.accounts[0].owners[0].emails[0].data.includes('@'));
});

// ---- Transactions ----

test('transactions/sync pages with a cursor', async () => {
  const first = await post('/transactions/sync', {});
  assert.ok(first.json.added.length === 30);
  assert.equal(first.json.has_more, false);
  assert.equal(first.json.next_cursor, 'cursor_end');
  const t = first.json.added[0];
  assert.ok(t.transaction_id && t.account_id);
  assert.ok(t.personal_finance_category.primary);

  const second = await post('/transactions/sync', { cursor: 'cursor_end' });
  assert.equal(second.json.added.length, 0);
});

test('transactions/get paginates with count/offset', async () => {
  const { json } = await post('/transactions/get', { options: { count: 5, offset: 0 } });
  assert.equal(json.transactions.length, 5);
  assert.equal(json.total_transactions, 30);
});

// ---- Institutions / item ----

test('institutions/get and item/get', async () => {
  const inst = await post('/institutions/get', { count: 10, offset: 0 });
  assert.equal(inst.json.institutions[0].institution_id, 'ins_mock_0');
  const item = await post('/item/get', {});
  assert.ok(item.json.item.item_id);
});

// ---- Income (simplified) ----

test('credit/bank_income/get returns a summary', async () => {
  const { json } = await post('/credit/bank_income/get', {});
  assert.ok(json.bank_income[0].bank_income_summary.total_amount >= 0);
  assert.equal(json.bank_income[0].bank_income_summary.iso_currency_code, 'USD');
});

// ---- Scenarios ----

test('per-request scenario header forces a Plaid error on data endpoints', async () => {
  const { status, json } = await post('/accounts/get', {}, { 'Plaid-Mock-Scenario': 'item_login_required' });
  assert.equal(status, 400);
  assert.equal(json.error_code, 'ITEM_LOGIN_REQUIRED');
  assert.equal(json.error_type, 'ITEM_ERROR');
  assert.ok(json.request_id);
});

test('rate_limit scenario returns 429', async () => {
  const { status, json } = await post('/transactions/sync', {}, { 'Plaid-Mock-Scenario': 'rate_limit' });
  assert.equal(status, 429);
  assert.equal(json.error_code, 'TRANSACTIONS_LIMIT');
});

test('scenarios do not break the link/token flow', async () => {
  const { status } = await post('/link/token/create', {}, { 'Plaid-Mock-Scenario': 'institution_down' });
  assert.equal(status, 200);
});

// ---- Determinism ----

test('the same seed produces identical data', () => {
  const a = generateDataset({ seed: 7 });
  const b = generateDataset({ seed: 7 });
  assert.deepEqual(a, b);
  const c = generateDataset({ seed: 8 });
  assert.notDeepEqual(a.accounts[0]!.account_id, c.accounts[0]!.account_id);
});

// ---- Health ----

test('GET /health responds ok', async () => {
  const res = await fetch(`${s.url}/health`);
  const json = (await res.json()) as { status: string };
  assert.equal(json.status, 'ok');
});

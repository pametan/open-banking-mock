import type { Dataset, Scenario } from './types.js';

export interface MockResponse {
  status: number;
  body: unknown;
}

const rid = (): string => Math.random().toString(36).slice(2, 12);

/** Endpoints that read account data and are therefore affected by error scenarios. */
const DATA_ENDPOINTS = new Set([
  '/accounts/get',
  '/accounts/balance/get',
  '/auth/get',
  '/identity/get',
  '/transactions/sync',
  '/transactions/get',
  '/credit/bank_income/get',
  '/item/get',
]);

const SCENARIO_ERRORS: Record<Exclude<Scenario, 'default'>, { status: number; error_type: string; error_code: string; error_message: string; display_message: string }> = {
  item_login_required: { status: 400, error_type: 'ITEM_ERROR', error_code: 'ITEM_LOGIN_REQUIRED', error_message: 'the login details of this item have changed and a user login is required', display_message: 'Please reconnect your account.' },
  invalid_access_token: { status: 400, error_type: 'INVALID_INPUT', error_code: 'INVALID_ACCESS_TOKEN', error_message: 'provided access token is invalid', display_message: 'Something went wrong. Please try again.' },
  rate_limit: { status: 429, error_type: 'RATE_LIMIT_EXCEEDED', error_code: 'TRANSACTIONS_LIMIT', error_message: 'rate limit exceeded for this endpoint', display_message: 'Too many requests. Please try again later.' },
  institution_down: { status: 503, error_type: 'INSTITUTION_ERROR', error_code: 'INSTITUTION_DOWN', error_message: 'the institution is not currently responding', display_message: 'This institution is temporarily unavailable.' },
};

function scenarioError(scenario: Scenario): MockResponse {
  const e = SCENARIO_ERRORS[scenario as Exclude<Scenario, 'default'>];
  return { status: e.status, body: { error_type: e.error_type, error_code: e.error_code, error_message: e.error_message, display_message: e.display_message, request_id: rid(), causes: [], status: null, documentation_url: 'https://plaid.com/docs/errors/', suggested_action: null } };
}

/** Dispatch a request to the matching Plaid-shaped handler. */
export function dispatch(pathname: string, body: Record<string, unknown>, dataset: Dataset, scenario: Scenario): MockResponse {
  // Force the configured error on data endpoints.
  if (scenario !== 'default' && DATA_ENDPOINTS.has(pathname)) {
    return scenarioError(scenario);
  }

  switch (pathname) {
    case '/link/token/create':
      return { status: 200, body: { link_token: `link-sandbox-${rid()}`, expiration: new Date(Date.now() + 4 * 3600_000).toISOString(), request_id: rid() } };
    case '/sandbox/public_token/create':
      return { status: 200, body: { public_token: `public-sandbox-${rid()}`, request_id: rid() } };
    case '/item/public_token/exchange':
      return { status: 200, body: { access_token: `access-sandbox-${rid()}`, item_id: dataset.item.item_id, request_id: rid() } };
    case '/accounts/get':
    case '/accounts/balance/get':
      return { status: 200, body: { accounts: dataset.accounts, item: dataset.item, request_id: rid() } };
    case '/auth/get':
      return {
        status: 200,
        body: {
          accounts: dataset.accounts,
          numbers: { ach: dataset.ach, eft: [], bacs: [], international: [] },
          item: dataset.item,
          request_id: rid(),
        },
      };
    case '/identity/get':
      return {
        status: 200,
        body: {
          accounts: dataset.accounts.map((a) => ({ ...a, owners: dataset.owners })),
          item: dataset.item,
          request_id: rid(),
        },
      };
    case '/transactions/sync': {
      const cursor = typeof body.cursor === 'string' ? body.cursor : '';
      if (cursor === 'cursor_end') {
        return { status: 200, body: { added: [], modified: [], removed: [], next_cursor: 'cursor_end', has_more: false, request_id: rid() } };
      }
      return { status: 200, body: { added: dataset.transactions, modified: [], removed: [], next_cursor: 'cursor_end', has_more: false, request_id: rid() } };
    }
    case '/transactions/get': {
      const options = (body.options as { count?: number; offset?: number } | undefined) ?? {};
      const count = options.count ?? 100;
      const offset = options.offset ?? 0;
      const slice = dataset.transactions.slice(offset, offset + count);
      return { status: 200, body: { accounts: dataset.accounts, transactions: slice, total_transactions: dataset.transactions.length, item: dataset.item, request_id: rid() } };
    }
    case '/institutions/get':
      return { status: 200, body: { institutions: [dataset.institution], total: 1, request_id: rid() } };
    case '/item/get':
      return { status: 200, body: { item: dataset.item, status: null, request_id: rid() } };
    case '/credit/bank_income/get': {
      // Simplified bank-income summary (not full Plaid Bank Income fidelity).
      const monthly = Math.abs(
        dataset.transactions.filter((t) => t.personal_finance_category.primary === 'INCOME').reduce((s, t) => s + t.amount, 0),
      );
      return {
        status: 200,
        body: {
          bank_income: [
            {
              bank_income_id: `inc_${rid()}`,
              generated_time: new Date().toISOString(),
              bank_income_summary: {
                total_amount: Math.round(monthly * 100) / 100,
                iso_currency_code: 'USD',
                income_sources_count: 1,
                income_categories_count: 1,
                start_date: '2026-04-26',
                end_date: '2026-05-26',
              },
            },
          ],
          request_id: rid(),
        },
      };
    }
    default:
      return {
        status: 400,
        body: { error_type: 'INVALID_REQUEST', error_code: 'INVALID_FIELD', error_message: `unknown endpoint: ${pathname}`, display_message: null, request_id: rid() },
      };
  }
}

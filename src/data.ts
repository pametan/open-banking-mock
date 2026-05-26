import type { Account, Dataset, MockConfig, Transaction } from './types.js';
import { Rng } from './prng.js';

const MERCHANTS = [
  { name: 'Tesco', merchant: 'Tesco', primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_GROCERIES' },
  { name: 'Uber', merchant: 'Uber', primary: 'TRANSPORTATION', detailed: 'TRANSPORTATION_TAXIS_AND_RIDE_SHARES' },
  { name: 'Netflix', merchant: 'Netflix', primary: 'ENTERTAINMENT', detailed: 'ENTERTAINMENT_STREAMING' },
  { name: 'Shell', merchant: 'Shell', primary: 'TRANSPORTATION', detailed: 'TRANSPORTATION_GAS' },
  { name: 'Amazon', merchant: 'Amazon', primary: 'GENERAL_MERCHANDISE', detailed: 'GENERAL_MERCHANDISE_ONLINE_MARKETPLACES' },
  { name: 'Starbucks', merchant: 'Starbucks', primary: 'FOOD_AND_DRINK', detailed: 'FOOD_AND_DRINK_COFFEE' },
  { name: 'Payroll Deposit', merchant: null, primary: 'INCOME', detailed: 'INCOME_WAGES' },
];

const round2 = (n: number): number => Math.round(n * 100) / 100;

function makeAccounts(rng: Rng): Account[] {
  const checking: Account = {
    account_id: `acc_chk_${rng.digits(8)}`,
    balances: { available: round2(rng.int(50000, 500000) / 100), current: round2(rng.int(50000, 500000) / 100), limit: null, iso_currency_code: 'USD', unofficial_currency_code: null },
    mask: rng.digits(4),
    name: 'Plaid Checking',
    official_name: 'Plaid Gold Standard 0% Interest Checking',
    type: 'depository',
    subtype: 'checking',
  };
  const savings: Account = {
    account_id: `acc_sav_${rng.digits(8)}`,
    balances: { available: round2(rng.int(100000, 2000000) / 100), current: round2(rng.int(100000, 2000000) / 100), limit: null, iso_currency_code: 'USD', unofficial_currency_code: null },
    mask: rng.digits(4),
    name: 'Plaid Saving',
    official_name: 'Plaid Silver Standard 0.1% Interest Saving',
    type: 'depository',
    subtype: 'savings',
  };
  const limit = rng.int(2000, 10000);
  const current = round2(rng.int(0, limit * 100) / 100);
  const credit: Account = {
    account_id: `acc_cc_${rng.digits(8)}`,
    balances: { available: round2(limit - current), current, limit, iso_currency_code: 'USD', unofficial_currency_code: null },
    mask: rng.digits(4),
    name: 'Plaid Credit Card',
    official_name: 'Plaid Diamond 12.5% APR Interest Credit Card',
    type: 'credit',
    subtype: 'credit card',
  };
  return [checking, savings, credit];
}

function makeTransactions(rng: Rng, accountId: string, count: number): Transaction[] {
  const txns: Transaction[] = [];
  const today = new Date('2026-05-26T00:00:00Z');
  for (let i = 0; i < count; i += 1) {
    const m = rng.pick(MERCHANTS);
    const isIncome = m.primary === 'INCOME';
    const d = new Date(today.getTime() - rng.int(0, 30) * 86_400_000);
    const date = d.toISOString().slice(0, 10);
    const amount = isIncome ? -round2(rng.int(150000, 350000) / 100) : round2(rng.int(200, 12000) / 100);
    txns.push({
      transaction_id: `txn_${rng.digits(12)}`,
      account_id: accountId,
      amount, // Plaid convention: positive = money out, negative = money in
      iso_currency_code: 'USD',
      unofficial_currency_code: null,
      date,
      authorized_date: date,
      name: m.name,
      merchant_name: m.merchant,
      pending: false,
      payment_channel: isIncome ? 'other' : 'in store',
      category: [m.primary],
      personal_finance_category: { primary: m.primary, detailed: m.detailed, confidence_level: 'HIGH' },
    });
  }
  return txns.sort((a, b) => (a.date < b.date ? 1 : -1));
}

/** Generate a deterministic dataset for a seed. */
export function generateDataset(config: MockConfig = {}): Dataset {
  const seed = config.seed ?? 1;
  const rng = new Rng(seed);
  const institutionName = config.institutionName ?? 'First Platypus Bank';
  const accounts = makeAccounts(rng);
  const checking = accounts[0] as Account;
  const transactions = makeTransactions(rng, checking.account_id, config.transactionCount ?? 24);

  const ach = accounts
    .filter((a) => a.type === 'depository')
    .map((a) => ({ account_id: a.account_id, account: rng.digits(10), routing: rng.digits(9), wire_routing: rng.digits(9) }));

  const owners = [
    {
      names: ['Alberta Bobbeth Charleson'],
      phone_numbers: [{ data: '+14155550123', primary: true, type: 'mobile' }],
      emails: [{ data: 'accountholder@example.com', primary: true, type: 'primary' }],
      addresses: [{ data: { street: '2992 Cameron Road', city: 'Malakoff', region: 'NY', postal_code: '14236', country: 'US' }, primary: true }],
    },
  ];

  return {
    institution: { institution_id: 'ins_mock_0', name: institutionName, products: ['auth', 'transactions', 'identity', 'balance'], country_codes: ['US'], oauth: false },
    item: {
      item_id: `item_${rng.digits(12)}`,
      institution_id: 'ins_mock_0',
      institution_name: institutionName,
      webhook: null,
      available_products: ['balance', 'identity'],
      billed_products: ['auth', 'transactions'],
      products: ['auth', 'transactions'],
      consent_expiration_time: null,
      update_type: 'background',
      error: null,
    },
    accounts,
    transactions,
    owners,
    ach,
  };
}

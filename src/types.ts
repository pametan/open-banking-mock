/** Error scenarios the mock can be forced into (per-server or per-request). */
export type Scenario =
  | 'default'
  | 'item_login_required'
  | 'invalid_access_token'
  | 'rate_limit'
  | 'institution_down';

export interface MockConfig {
  /** Seed for deterministic data. Default 1. */
  seed?: number;
  /** Number of transactions to generate. Default 24. */
  transactionCount?: number;
  /** Force a scenario on data endpoints. Default 'default' (happy path). */
  scenario?: Scenario;
  /** Institution name shown in generated data. */
  institutionName?: string;
}

export interface Balances {
  available: number | null;
  current: number;
  limit: number | null;
  iso_currency_code: string;
  unofficial_currency_code: null;
}

export interface Account {
  account_id: string;
  balances: Balances;
  mask: string;
  name: string;
  official_name: string;
  type: string;
  subtype: string;
}

export interface Transaction {
  transaction_id: string;
  account_id: string;
  amount: number;
  iso_currency_code: string;
  unofficial_currency_code: null;
  date: string;
  authorized_date: string;
  name: string;
  merchant_name: string | null;
  pending: boolean;
  payment_channel: string;
  category: string[];
  personal_finance_category: { primary: string; detailed: string; confidence_level: string };
}

export interface Owner {
  names: string[];
  phone_numbers: { data: string; primary: boolean; type: string }[];
  emails: { data: string; primary: boolean; type: string }[];
  addresses: { data: { street: string; city: string; region: string; postal_code: string; country: string }; primary: boolean }[];
}

export interface AchNumber {
  account_id: string;
  account: string;
  routing: string;
  wire_routing: string;
}

export interface Item {
  item_id: string;
  institution_id: string;
  institution_name: string;
  webhook: string | null;
  available_products: string[];
  billed_products: string[];
  products: string[];
  consent_expiration_time: string | null;
  update_type: string;
  error: null;
}

/** The deterministic dataset generated from a seed. */
export interface Dataset {
  institution: { institution_id: string; name: string; products: string[]; country_codes: string[]; oauth: boolean };
  item: Item;
  accounts: Account[];
  transactions: Transaction[];
  owners: Owner[];
  ach: AchNumber[];
}

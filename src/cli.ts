#!/usr/bin/env node
import type { MockConfig, Scenario } from './types.js';
import { startMockServer } from './server.js';

function parseArgs(argv: string[]): { port: number; config: MockConfig; help: boolean } {
  const config: MockConfig = {};
  let port = 8080;
  let help = false;
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    const val = (): string => {
      const v = argv[i + 1];
      i += 1;
      return v ?? '';
    };
    if (a === '--port' || a === '-p') port = Number(val());
    else if (a === '--seed') config.seed = Number(val());
    else if (a === '--transactions') config.transactionCount = Number(val());
    else if (a === '--scenario') config.scenario = val() as Scenario;
    else if (a === '--institution') config.institutionName = val();
    else if (a === '--help' || a === '-h') help = true;
  }
  return { port, config, help };
}

const USAGE = `open-banking-mock — a local mock of Plaid's account-information API

Usage:
  open-banking-mock [--port 8080] [--seed 1] [--transactions 24] [--scenario default] [--institution "First Platypus Bank"]

Point your Plaid client's base URL at this server. Auth is not enforced (it's a mock).
Scenarios: default, item_login_required, invalid_access_token, rate_limit, institution_down
(or set the 'Plaid-Mock-Scenario' request header per call).`;

async function main(): Promise<void> {
  const { port, config, help } = parseArgs(process.argv.slice(2));
  if (help) {
    process.stdout.write(`${USAGE}\n`);
    return;
  }
  const started = await startMockServer(config, port);
  process.stdout.write(`open-banking-mock listening on ${started.url} (scenario: ${config.scenario ?? 'default'}, seed: ${config.seed ?? 1})\n`);
}

void main();

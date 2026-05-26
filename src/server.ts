import { createServer, type Server } from 'node:http';
import type { MockConfig, Scenario } from './types.js';
import { generateDataset } from './data.js';
import { dispatch } from './handlers.js';

const SCENARIOS: Scenario[] = ['default', 'item_login_required', 'invalid_access_token', 'rate_limit', 'institution_down'];

function readBody(req: import('node:http').IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => {
      data += c;
      if (data.length > 1_000_000) req.destroy(); // basic guard
    });
    req.on('end', () => {
      try {
        resolve(data ? (JSON.parse(data) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

/**
 * Create a mock Plaid HTTP server. Returns a standard Node `http.Server` — call
 * `.listen(port)` yourself, or use `startMockServer` for a started instance.
 *
 * The default scenario is the happy path; override per-server via `config.scenario`
 * or per-request via the `Plaid-Mock-Scenario` header.
 */
export function createMockServer(config: MockConfig = {}): Server {
  const dataset = generateDataset(config);
  const serverScenario: Scenario = config.scenario ?? 'default';

  return createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    if (req.method === 'GET' && (req.url === '/health' || req.url === '/')) {
      res.statusCode = 200;
      res.end(JSON.stringify({ status: 'ok', mock: 'plaid', institution: dataset.institution.name }));
      return;
    }
    if (req.method !== 'POST') {
      res.statusCode = 405;
      res.end(JSON.stringify({ error_type: 'INVALID_REQUEST', error_code: 'METHOD_NOT_ALLOWED', error_message: 'use POST', request_id: '' }));
      return;
    }

    void readBody(req).then((body) => {
      const pathname = (req.url ?? '').split('?')[0] ?? '';
      const header = req.headers['plaid-mock-scenario'];
      const requested = Array.isArray(header) ? header[0] : header;
      const scenario: Scenario = SCENARIOS.includes(requested as Scenario) ? (requested as Scenario) : serverScenario;
      const result = dispatch(pathname, body, dataset, scenario);
      res.statusCode = result.status;
      res.end(JSON.stringify(result.body));
    });
  });
}

export interface StartedServer {
  server: Server;
  url: string;
  port: number;
  close: () => Promise<void>;
}

/** Start a mock server on `port` (0 = ephemeral). Resolves with its URL + a close fn. */
export function startMockServer(config: MockConfig = {}, port = 0): Promise<StartedServer> {
  const server = createMockServer(config);
  return new Promise((resolve) => {
    server.listen(port, () => {
      const addr = server.address();
      const actualPort = typeof addr === 'object' && addr ? addr.port : port;
      resolve({
        server,
        port: actualPort,
        url: `http://127.0.0.1:${actualPort}`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

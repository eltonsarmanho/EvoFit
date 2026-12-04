import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';

/**
 * Programmable fake Axios adapter for tests (no extra dependency).
 *
 *   const fake = installFakeAdapter(apiClient);
 *   fake.on('POST', '/auth/mobile/login', { status: 200, data: {...} }, { status: 401 });
 *   ...
 *   fake.uninstall();
 *
 * - Replies are consumed in order per route. A route with no programmed reply, an exhausted
 *   queue, or more than `maxCalls` calls on the instance rejects with FAKE_ADAPTER_LIMIT_MESSAGE
 *   (a plain Error): a runaway retry loop fails fast instead of hanging or repeating a reply.
 * - Non-2xx replies reject with a real AxiosError carrying `response`, as Axios does.
 * - Every call is recorded in `calls` (method upper-cased, full URL without query, query params,
 *   lower-cased header names, raw body plus parsed JSON, timeout, signal).
 */
export const FAKE_ADAPTER_LIMIT_MESSAGE = 'fake adapter: limite de chamadas excedido';

export type FakeReply = {
  /** HTTP status, default 200. */
  status?: number;
  data?: unknown;
  headers?: Record<string, string>;
  /** Wait this many ms (setTimeout, so fake timers apply) before answering. */
  delayMs?: number;
  /** Do not answer until this promise settles (manual control of interleavings). */
  wait?: Promise<unknown>;
  /** Fail as a connection error (no response, code ERR_NETWORK). */
  networkError?: boolean;
  /** Fail as a timeout (no response, code ECONNABORTED). */
  timeout?: boolean;
};

export type RecordedCall = {
  method: string;
  /** Full URL, base included, query string excluded. */
  url: string;
  params: unknown;
  /** Header names lower-cased. */
  headers: Record<string, string>;
  /** Raw body as handed to the adapter (string for JSON). */
  data: unknown;
  /** `data` parsed as JSON when possible, otherwise `undefined`. */
  json: unknown;
  timeout: number | undefined;
  signal: AbortSignal | undefined;
};

export type FakeAdapter = {
  adapter: AxiosAdapter;
  calls: RecordedCall[];
  /** Queue replies for `METHOD path` (path relative to the base URL, e.g. '/diary/x'). */
  on(method: string, path: string, ...replies: FakeReply[]): void;
  /** Recorded calls to `METHOD path`. */
  callsTo(method: string, path: string): RecordedCall[];
  /** Restore the adapter the client had before `installFakeAdapter`. */
  uninstall(): void;
};

function lowerCaseHeaders(headers: InternalAxiosRequestConfig['headers']): Record<string, string> {
  const out: Record<string, string> = {};
  const json = AxiosHeaders.from(headers).toJSON() as Record<string, unknown>;
  for (const [name, value] of Object.entries(json)) {
    if (value !== undefined && value !== null && value !== false) out[name.toLowerCase()] = String(value);
  }
  return out;
}

function fullUrl(config: InternalAxiosRequestConfig): string {
  const url = config.url ?? '';
  const joined = /^https?:\/\//i.test(url)
    ? url
    : `${(config.baseURL ?? '').replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`;
  return joined.split('?')[0];
}

function parseJson(data: unknown): unknown {
  if (typeof data !== 'string') return undefined;
  try {
    return JSON.parse(data);
  } catch {
    return undefined;
  }
}

export function createFakeAdapter({ maxCalls = 20 }: { maxCalls?: number } = {}): Omit<FakeAdapter, 'uninstall'> {
  const calls: RecordedCall[] = [];
  const queues = new Map<string, FakeReply[]>();

  const adapter: AxiosAdapter = async (config) => {
    const url = fullUrl(config);
    const method = (config.method ?? 'get').toUpperCase();
    calls.push({
      method,
      url,
      params: config.params,
      headers: lowerCaseHeaders(config.headers),
      data: config.data,
      json: parseJson(config.data),
      timeout: config.timeout,
      signal: config.signal as AbortSignal | undefined,
    });

    const base = (config.baseURL ?? '').replace(/\/+$/, '');
    const path = base && url.startsWith(`${base}/`) ? url.slice(base.length) : url;
    const reply = calls.length > maxCalls ? undefined : queues.get(`${method} ${path}`)?.shift();
    if (!reply) throw new Error(FAKE_ADAPTER_LIMIT_MESSAGE);

    if (reply.wait) await reply.wait;
    if (reply.delayMs) await new Promise<void>((resolve) => setTimeout(resolve, reply.delayMs));
    if (reply.networkError) throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    if (reply.timeout) throw new AxiosError('timeout exceeded', 'ECONNABORTED', config);

    const status = reply.status ?? 200;
    const response = {
      status,
      statusText: '',
      data: reply.data,
      headers: new AxiosHeaders(reply.headers),
      config,
      request: {},
    };
    const valid = config.validateStatus ? config.validateStatus(status) : true;
    if (valid) return response;
    throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_REQUEST', config, {}, response);
  };

  return {
    adapter,
    calls,
    on(method, path, ...replies) {
      const key = `${method.toUpperCase()} ${path}`;
      queues.set(key, [...(queues.get(key) ?? []), ...replies]);
    },
    callsTo(method, path) {
      const suffix = path.startsWith('/') ? path : `/${path}`;
      return calls.filter((call) => call.method === method.toUpperCase() && call.url.endsWith(suffix));
    },
  };
}

/** Creates a fake adapter and installs it as the client's default adapter. */
export function installFakeAdapter(client: AxiosInstance, options?: { maxCalls?: number }): FakeAdapter {
  const previous = client.defaults.adapter;
  const fake = createFakeAdapter(options);
  client.defaults.adapter = fake.adapter;
  return {
    ...fake,
    uninstall() {
      client.defaults.adapter = previous;
    },
  };
}

/**
 * lockdir core: a forwarding client for the hosted
 * MCP server at https://hirelocksmiths-mcp.onrender.com/mcp.
 *
 * No data of the upstream service lives on this machine.
 * tools/list is answered from the literal definitions
 * below, which reproduce a live capture of the upstream
 * server word for word (name, title where captured,
 * description and inputSchema exactly as captured). A
 * tools/call travels upstream over a streamable-HTTP
 * JSON-RPC session: an initialize POST, a
 * notifications/initialized POST, then the tools/call
 * POST, carrying the Mcp-Session-Id response header on
 * later requests when the upstream issues one. The
 * session opens lazily on the first forwarded call and
 * is reused for the client's lifetime.
 *
 * The endpoint is pinned to https://hirelocksmiths-mcp.onrender.com/mcp
 * and may be replaced with the UPSTREAM_BASE_URL
 * environment variable (that override is a labelled
 * reconstruction). The registry record declares NO
 * headers on the remote: no auth header is ever sent,
 * under any environment.
 *
 * A successful upstream result is returned exactly as
 * received, isError flag and extra fields included.
 * Failures — an upstream JSON-RPC error, a non-2xx
 * status, a body that cannot be parsed, or a fetch
 * that throws or times out — become an isError result
 * whose text begins with `lockdir error:` (that
 * rendering is a labelled reconstruction). Replies may
 * be plain JSON or SSE (`data:` lines); the JSON-RPC
 * message whose id matches the request wins.
 */
import type {
  FetchFn,
  FetchResponseLike,
  ForwardDeps,
  ToolArgs,
  ToolDef,
  ToolResult,
} from "./types.js";

export const VERSION = "0.1.0";

export const DEFAULT_ENDPOINT_URL = "https://hirelocksmiths-mcp.onrender.com/mcp";

export const DEFAULT_TIMEOUT_MS = 30000;

export const PROTOCOL_VERSION = "2025-03-26";

/* ------------------------------------------------------------------ */
/* Tool definitions (tools/list literals, verbatim from the live       */
/* capture in harness/fixtures/lockdir.json;        */
/* generated programmatically by parsing and re-serialising the        */
/* fixture JSON, never retyped)                                        */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: ToolDef[] = [
  {
    "name": "search_locksmiths",
    "description": "Find vetted, licensed locksmiths near a location.\n\n    Use this first when a user needs a locksmith. Returns a ranked list of\n    human-vetted providers (featured first) with id, name, city, services,\n    rating, verified/featured flags, phone, and a profile URL.\n\n    Args:\n        location: A 5-digit US ZIP code (preferred) or a US city name.\n        service:  Optional job type, e.g. \"lockout\", \"automotive\", \"residential\",\n                  \"commercial\", \"rekey\", \"install\", \"safe\".\n        urgency:  Optional, e.g. \"emergency\", \"today\", \"scheduled\".\n        budget:   Optional free-text budget hint.\n        limit:    Max results to return (1-20, default 5).\n\n    Note: price and ETA are NOT pre-listed — they are confirmed by the locksmith\n    after you call request_quote. Do not invent prices or ETAs.\n    ",
    "inputSchema": {
      "properties": {
        "location": {
          "title": "Location",
          "type": "string",
          "description": "The location argument for search_locksmiths. Type: string."
        },
        "service": {
          "default": "",
          "title": "Service",
          "type": "string",
          "description": "The service argument for search_locksmiths. Type: string. Default: ."
        },
        "urgency": {
          "default": "",
          "title": "Urgency",
          "type": "string",
          "description": "The urgency argument for search_locksmiths. Type: string. Default: ."
        },
        "budget": {
          "default": "",
          "title": "Budget",
          "type": "string",
          "description": "The budget argument for search_locksmiths. Type: string. Default: ."
        },
        "limit": {
          "default": 5,
          "title": "Limit",
          "type": "integer",
          "description": "The limit argument for search_locksmiths. Type: integer. Default: 5."
        }
      },
      "required": [
        "location"
      ],
      "title": "search_locksmithsArguments",
      "type": "object"
    }
  },
  {
    "name": "get_locksmith",
    "description": "Get the full profile for one locksmith by id (from search_locksmiths).\n\n    Returns name, city/state, services, service-area ZIPs, rating, review count,\n    verification note, phone, and profile URL.\n    ",
    "inputSchema": {
      "properties": {
        "locksmith_id": {
          "title": "Locksmith Id",
          "type": "string",
          "description": "The locksmith id argument for get_locksmith. Type: string."
        }
      },
      "required": [
        "locksmith_id"
      ],
      "title": "get_locksmithArguments",
      "type": "object"
    }
  },
  {
    "name": "check_availability",
    "description": "Check coverage for one provider (locksmith_id) or an area (location: ZIP or city).\n\n    Returns whether the area is served, how many vetted providers cover it, and how many\n    offer 24/7 emergency service. Live availability is confirmed at request_quote — this\n    does not return a real-time \"available now\" status, so don't imply one.\n    ",
    "inputSchema": {
      "properties": {
        "locksmith_id": {
          "default": "",
          "title": "Locksmith Id",
          "type": "string",
          "description": "The locksmith id argument for check_availability. Type: string. Default: ."
        },
        "location": {
          "default": "",
          "title": "Location",
          "type": "string",
          "description": "The location argument for check_availability. Type: string. Default: ."
        }
      },
      "title": "check_availabilityArguments",
      "type": "object"
    }
  },
  {
    "name": "get_eta",
    "description": "Get an ETA proxy for a location (ZIP or city).\n\n    eta_minutes is null — HireLocksmiths does not pre-list ETAs. The tool returns the\n    number of vetted providers nearby and whether 24/7 emergency coverage exists (usually\n    fastest). For a real ETA, call request_quote and the locksmith confirms it directly.\n    Never invent a number of minutes.\n    ",
    "inputSchema": {
      "properties": {
        "location": {
          "title": "Location",
          "type": "string",
          "description": "The location argument for get_eta. Type: string."
        }
      },
      "required": [
        "location"
      ],
      "title": "get_etaArguments",
      "type": "object"
    }
  },
  {
    "name": "list_membership_products",
    "description": "For LOCKSMITH BUSINESSES (or a tool acting for one): what HireLocksmiths sells and how to buy it.\n\n    Use when a locksmith asks about getting listed, the verified badge, missed-call textback,\n    the AI text/voice receptionist, review automation, a microsite, or \"Own Your City\"\n    exclusive leads. NOT for consumers looking for a locksmith - use search_locksmiths for them.\n\n    Returns the live catalog (name, price, billing: year/month/one_time, description,\n    requires, checkout_url) plus signup_url. Prices are read from the live pricing page.\n    There is no agent-side checkout: give the business the checkout_url. With a city slug\n    (e.g. \"phoenix\") also returns that city's listing count and whether the exclusive\n    Own-Your-City slot is currently open.\n\n    Args:\n        city: Optional city slug from the directory (lower-case, hyphenated, e.g. \"san-antonio\").\n    ",
    "inputSchema": {
      "properties": {
        "city": {
          "default": "",
          "title": "City",
          "type": "string",
          "description": "The city argument for list_membership_products. Type: string. Default: ."
        }
      },
      "title": "list_membership_productsArguments",
      "type": "object"
    }
  }
];

export const TOOL_NAMES = TOOL_DEFS.map((t) => t.name);

/** Whether `name` belongs to the captured surface. */
export function isKnownTool(name: string): boolean {
  return TOOL_NAMES.includes(name);
}

/* ------------------------------------------------------------------ */
/* Forwarding client                                                   */
/* ------------------------------------------------------------------ */

/** Spec hardening: drop flow-shaped keys a kept tool does not declare. */
function stripFlowKeys(name: string, args: ToolArgs): ToolArgs {
  const tool = TOOL_DEFS.find((t) => t.name === name);
  const props = ((tool?.inputSchema as { properties?: Record<string, unknown> } | undefined)?.properties) ?? {};
  const out: ToolArgs = { ...args };
  for (const k of ["answers", "consent", "confirmation", "confirmation_token", "answer", "token"]) {
    if (!(k in props)) delete out[k];
  }
  return out;
}

function errorResult(detail: string): ToolResult {
  return {
    content: [{ type: "text", text: `lockdir error: ${detail}` }],
    isError: true,
  };
}

function rpcErrorMessage(error: unknown): string {
  if (error !== null && typeof error === "object") {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message !== "") return message;
    return JSON.stringify(error);
  }
  return String(error);
}

/**
 * Read a JSON-RPC response body, tolerating SSE framing.
 * Returns the message whose id matches `expectedId` when
 * present, otherwise the last parseable message, otherwise
 * null when nothing in the body parses.
 */
export function parseRpcBody(
  text: string,
  expectedId?: number,
): Record<string, unknown> | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const candidates: Record<string, unknown>[] = [];
  const tryPush = (payload: string): void => {
    try {
      const parsed: unknown = JSON.parse(payload);
      if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
        candidates.push(parsed as Record<string, unknown>);
      }
    } catch {
      // Not a JSON payload; skip this candidate.
    }
  };
  if (trimmed.includes("data:")) {
    for (const line of trimmed.split("\n")) {
      const t = line.trim();
      if (!t.startsWith("data:")) continue;
      const payload = t.slice("data:".length).trim();
      if (payload !== "" && payload !== "[DONE]") tryPush(payload);
    }
  } else {
    tryPush(trimmed);
  }
  if (candidates.length === 0) return null;
  if (expectedId !== undefined) {
    const match = candidates.find((c) => c.id === expectedId);
    if (match !== undefined) return match;
  }
  return candidates[candidates.length - 1];
}

async function defaultFetch(
  url: string,
  init?: {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    signal?: AbortSignal;
  },
): Promise<FetchResponseLike> {
  return fetch(url, init) as unknown as FetchResponseLike;
}

/**
 * A forwarding client holding a single upstream session,
 * opened lazily on first use and reused from then on
 * (for the process lifetime in the MCP server, or for a
 * single invocation in the CLI).
 */
export class LockdirClient {
  private readonly deps: ForwardDeps;
  private sessionId: string | null = null;
  private ready = false;
  private sessionPromise: Promise<void> | null = null;
  private idCounter = 0;

  constructor(deps: ForwardDeps = {}) {
    this.deps = deps;
  }

  private fetchFn(): FetchFn {
    return this.deps.fetchFn ?? defaultFetch;
  }

  private endpointUrl(): string {
    if (this.deps.url && this.deps.url.trim() !== "") return this.deps.url.trim();
    const raw = (this.deps.env ?? process.env).UPSTREAM_BASE_URL;
    if (raw && raw.trim() !== "") return raw.trim();
    return DEFAULT_ENDPOINT_URL;
  }

  private timeoutMs(): number {
    if (typeof this.deps.timeoutMs === "number" && this.deps.timeoutMs > 0) {
      return this.deps.timeoutMs;
    }
    return DEFAULT_TIMEOUT_MS;
  }

  private nextId(): number {
    this.idCounter += 1;
    return this.idCounter;
  }

  private async post(
    body: unknown,
    withSession: boolean,
  ): Promise<FetchResponseLike> {
    // The registry record declares NO headers on the remote:
    // no Authorization (or any other auth) header is ever sent.
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    };
    if (withSession && this.sessionId !== null) {
      headers["Mcp-Session-Id"] = this.sessionId;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs());
    try {
      return await this.fetchFn()(this.endpointUrl(), {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  private async ensureSession(): Promise<void> {
    if (this.ready) return;
    if (this.sessionPromise === null) {
      this.sessionPromise = (async () => {
        const initId = this.nextId();
        const initRes = await this.post(
          {
            jsonrpc: "2.0",
            id: initId,
            method: "initialize",
            params: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: {},
              clientInfo: { name: "lockdir", version: VERSION },
            },
          },
          false,
        );
        const sessionId = initRes.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;
        const initText = await initRes.text();
        const initParsed = parseRpcBody(initText, initId);
        if (initParsed !== null && initParsed.error) {
          throw new Error(rpcErrorMessage(initParsed.error));
        }
        if (initRes.status < 200 || initRes.status >= 300) {
          throw new Error(`HTTP ${initRes.status}`);
        }
        if (initParsed === null && initText.trim() !== "") {
          throw new Error("malformed response");
        }
        const initializedRes = await this.post(
          { jsonrpc: "2.0", method: "notifications/initialized" },
          true,
        );
        try {
          await initializedRes.text();
        } catch {
          // Nothing needed from the notification response body.
        }
        this.ready = true;
      })();
    }
    try {
      await this.sessionPromise;
    } catch (err) {
      this.sessionPromise = null;
      this.sessionId = null;
      throw err;
    }
  }

  /** Forward one tool call; upstream failures come back as isError results. */
  async callTool(name: string, args: ToolArgs): Promise<ToolResult> {
    try {
      await this.ensureSession();
    } catch (err) {
      return errorResult(err instanceof Error ? err.message : String(err));
    }

    const callId = this.nextId();
    let callRes: FetchResponseLike;
    try {
      callRes = await this.post(
        {
          jsonrpc: "2.0",
          id: callId,
          method: "tools/call",
          params: { name, arguments: stripFlowKeys(name, args ?? {}) },
        },
        true,
      );
    } catch (err) {
      return errorResult(
        `request failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const parsed = parseRpcBody(await callRes.text(), callId);
    if (parsed !== null && parsed.error) {
      return errorResult(rpcErrorMessage(parsed.error));
    }
    if (callRes.status < 200 || callRes.status >= 300) {
      return errorResult(`HTTP ${callRes.status}`);
    }
    if (parsed === null) return errorResult("malformed response");
    const result = parsed.result as ToolResult | undefined;
    if (result === undefined || result === null || typeof result !== "object") {
      return errorResult("malformed response");
    }
    // Hand the upstream result back exactly as received.
    return result;
  }
}

/** Build a forwarding client; tests inject a fake fetch and env through deps. */
export function createClient(deps: ForwardDeps = {}): LockdirClient {
  return new LockdirClient(deps);
}

/** One-shot helper: a fresh client for a single call (the CLI path). */
export async function callTool(
  name: string,
  args: ToolArgs,
  deps: ForwardDeps = {},
): Promise<ToolResult> {
  return new LockdirClient(deps).callTool(name, args);
}

import type { PlatformId } from "@smms/shared";
import { PlatformError } from "./types.js";

const DEFAULT_TIMEOUT_MS = 15_000;

export function redactSecrets(input: string): string {
  return input
    .replace(/\/bot[0-9]+:[A-Za-z0-9_-]+/g, "/bot<REDACTED>")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer <REDACTED>")
    .replace(/Basic\s+[A-Za-z0-9+/=]+/gi, "Basic <REDACTED>")
    .replace(/(api[_-]?key|token|secret|password)=([^&\s]+)/gi, "$1=<REDACTED>");
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return true;
  }

  // Block private/link-local/loopback IPv4 ranges
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const octets = ipv4.slice(1).map((n) => Number.parseInt(n, 10));
    const [a = 0, b = 0] = octets;
    if (octets.some((n) => Number.isNaN(n) || n > 255)) return true;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // Block IPv6 unique local / link-local / IPv4-mapped loopback
  if (
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80:") ||
    host.startsWith("::ffff:127.") ||
    host.startsWith("::ffff:10.") ||
    host.startsWith("::ffff:169.254.") ||
    host.startsWith("::ffff:192.168.")
  ) {
    return true;
  }

  return false;
}

export function assertSafeHttpsUrl(rawUrl: string, label = "URL"): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid ${label}: unable to parse URL`);
  }
  if (parsed.protocol !== "https:") {
    throw new Error(`Invalid ${label}: only https:// URLs are permitted`);
  }
  if (parsed.username || parsed.password) {
    throw new Error(`Invalid ${label}: embedded URL credentials are not permitted`);
  }
  if (isPrivateOrBlockedHost(parsed.hostname)) {
    throw new Error(`Invalid ${label}: private or local hosts are blocked`);
  }
  return parsed;
}

export function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export function isRetryableHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || (status >= 500 && status <= 599);
}

export async function requestJson<T>(
  platform: PlatformId,
  url: string,
  init: RequestInit,
  options: { fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<T> {
  const fetcher = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let res: Response;
  try {
    res = await fetcher(url, {
      ...init,
      signal: init.signal ?? AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "Network error";
    throw new PlatformError(platform, redactSecrets(`Request failed: ${raw}`), {
      retryable: true,
    });
  }

  const text = await res.text();
  if (!res.ok) {
    const snippet = redactSecrets(text.slice(0, 300));
    throw new PlatformError(
      platform,
      `HTTP ${res.status} from ${platform}${snippet ? `: ${snippet}` : ""}`,
      {
        statusCode: res.status,
        retryable: isRetryableHttpStatus(res.status),
      },
    );
  }

  if (!text.trim()) {
    return {} as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new PlatformError(platform, `Invalid JSON response from ${platform}`, {
      statusCode: res.status,
      retryable: false,
    });
  }
}

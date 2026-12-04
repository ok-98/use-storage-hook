export type CookieOptions = {
  /** Defaults to `"/"`, so the cookie is visible on every page. */
  path?: string;
  domain?: string;
  /** Lifetime in seconds. Omit for a session cookie. */
  maxAge?: number;
  /** Defaults to `"lax"`. */
  sameSite?: "strict" | "lax" | "none";
  secure?: boolean;
};

const decode = (value: string) => {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
};

/** Parses a `Cookie` header or `document.cookie` string. The first cookie of a name wins. */
const parseCookies = (header: string): Map<string, string> => {
  const cookies = new Map<string, string>();
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const name = decode(part.slice(0, i).trim());
    if (!cookies.has(name)) cookies.set(name, decode(part.slice(i + 1).trim()));
  }
  return cookies;
};

/**
 * `Storage`-compatible view of cookies. Names and values are URI-encoded.
 *
 * Reads `document.cookie`, or `cookieHeader` when given (e.g. a request's
 * `Cookie` header on the server; such an instance is for reading only).
 * Writes set `document.cookie` with `options`; cookies the browser rejects
 * (too large, blocked) are dropped silently, as with `document.cookie`.
 * `clear()` removes every cookie visible to the page under these `path`/`domain`
 * options, not only ones written through this instance.
 */
export class CookieStorage implements Storage {
  constructor(
    private options: CookieOptions = {},
    private cookieHeader?: string,
  ) {}

  private read(): Map<string, string> {
    return parseCookies(this.cookieHeader ?? document.cookie);
  }

  private write(key: string, value: string, maxAge = this.options.maxAge): void {
    const { path = "/", domain, sameSite = "lax", secure } = this.options;
    let cookie = `${encodeURIComponent(key)}=${encodeURIComponent(value)}; path=${path}; samesite=${sameSite}`;
    if (domain) cookie += `; domain=${domain}`;
    if (maxAge !== undefined) cookie += `; max-age=${maxAge}`;
    if (secure) cookie += "; secure";
    document.cookie = cookie;
  }

  get length(): number {
    return this.read().size;
  }

  clear(): void {
    for (const key of this.read().keys()) this.removeItem(key);
  }

  getItem(key: string): string | null {
    return this.read().get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.read().keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.write(key, "", 0);
  }

  setItem(key: string, value: string): void {
    this.write(key, String(value));
  }
}

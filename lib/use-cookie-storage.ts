import {
  createContext,
  createElement,
  Dispatch,
  ReactNode,
  SetStateAction,
  useContext,
  useMemo,
} from "react";
import { CookieOptions, CookieStorage } from "./cookie-storage";
import { useStorage } from "./use-storage";
import { isSSR } from "./util";

const CookieContext = createContext<string | undefined>(undefined);

/**
 * Gives `useCookieStorage` the request's cookies, so server rendering (and
 * hydration) shows stored values instead of `initialValue`. Render it at the
 * root with the incoming `Cookie` header on the server, and with the same
 * string on the client (e.g. passed down as a prop) so hydration matches.
 *
 * @example
 * <CookieStorageProvider cookies={request.headers.get("cookie")}>
 *   <App />
 * </CookieStorageProvider>
 */
export const CookieStorageProvider = ({
  cookies,
  children,
}: {
  cookies: string | null | undefined;
  children?: ReactNode;
}) => createElement(CookieContext.Provider, { value: cookies ?? "" }, children);

/**
 * React hook for persisting state in a cookie (JSON, URI-encoded).
 *
 * Unlike browser storage, cookies reach the server: inside a
 * `CookieStorageProvider` the server renders the stored value. Without one,
 * the server renders `initialValue` and the client updates after hydration.
 * Keep values small (browsers cap a cookie at about 4 KB) — every request
 * carries them. Changes from other tabs show up on the next update or remount.
 *
 * @param key - The cookie name.
 * @param initialValue - Optional initial value used when the cookie is not set.
 * @param options - Cookie attributes: `path` (default `"/"`), `domain`,
 *   `maxAge` in seconds (default: session cookie), `sameSite` (default `"lax"`), `secure`.
 * @returns A tuple of `[value, setValue, removeValue]`.
 *   - `value` — current stored value (or `initialValue` / `undefined`).
 *   - `setValue` — setter, same signature as `React.useState`.
 *   - `removeValue` — deletes the cookie and resets to `initialValue` / `undefined`.
 *
 * @example
 * const [theme, setTheme] = useCookieStorage("theme", "light", { maxAge: 60 * 60 * 24 * 365 });
 */
export const useCookieStorage = (<T>(key: string, initialValue?: T, options?: CookieOptions) => {
  const serverCookies = useContext(CookieContext);
  const { path, domain, maxAge, sameSite, secure } = options ?? {};
  const storage = useMemo(
    () => (isSSR() ? "ssr" : new CookieStorage({ path, domain, maxAge, sameSite, secure })),
    [path, domain, maxAge, sameSite, secure],
  );
  const serverStorage = useMemo(
    () => (serverCookies === undefined ? undefined : new CookieStorage({}, serverCookies)),
    [serverCookies],
  );
  return useStorage<T>("cookieStorage", storage, key, initialValue, undefined, serverStorage);
}) as UseCookieStorageFn;

export type UseCookieStorageFn = (<T>(
  key: string,
  initialValue?: undefined,
  options?: CookieOptions,
) => [T | undefined, Dispatch<SetStateAction<T>>, () => void]) &
  (<T>(
    key: string,
    initialValue: T,
    options?: CookieOptions,
  ) => [T, Dispatch<SetStateAction<T>>, () => void]);

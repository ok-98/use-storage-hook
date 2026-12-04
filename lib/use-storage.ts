import {
  Dispatch,
  SetStateAction,
  useCallback,
  useMemo,
  useRef,
  useEffect,
  useSyncExternalStore,
} from "react";
import { StorageKey, StorageParser, StorageValue } from "./types";
import { isDefined } from "only-utils";
import { isLoading } from "./suspense-utils";

type SubscribableStorage = { subscribe: (key: string, listener: () => void) => () => void };

const hasSubscribe = (storage: unknown): storage is SubscribableStorage =>
  typeof (storage as Partial<SubscribableStorage> | null)?.subscribe === "function";

/** Marks "no usable stored value" (missing or unparseable), so a stored `null` stays `null`. */
const MISSING = Symbol("missing");

const jsonParser: StorageParser<unknown> = {
  parse: (value) => JSON.parse(value),
  stringify: (value) => JSON.stringify(value),
};

export const useStorage = <T>(
  storageName: StorageKey,
  storage: StorageValue,
  key: string,
  initialValue?: T,
  customParser?: StorageParser<T>,
  /** Read for the server snapshot (server render and hydration) instead of `initialValue`. */
  serverStorage?: Pick<Storage, "getItem">,
) => {
  const { parse, stringify } = customParser ?? (jsonParser as StorageParser<T>);

  const eventName = `${storageName}-storage-${key}`;
  const initialValueRef = useRef(initialValue);
  useEffect(() => {
    initialValueRef.current = initialValue;
  }, [initialValue]);

  const subscribe = useCallback(
    (onChange: () => void) => {
      let active = true;
      document.addEventListener(eventName, onChange);
      // Other tabs: localStorage fires "storage" events natively...
      const onStorageEvent = (event: StorageEvent) => {
        if (event.storageArea === storage && (event.key === key || event.key === null)) onChange();
      };
      window.addEventListener("storage", onStorageEvent);
      // ...and storages with their own change feed (IndexedDBStorage) expose subscribe().
      const unsubscribe = hasSubscribe(storage) ? storage.subscribe(key, onChange) : undefined;
      // Async-loaded storage (e.g. IndexedDB): re-read once it has loaded.
      if (isLoading(storage)) {
        storage.ready.then(() => {
          if (active) onChange();
        });
      }
      return () => {
        active = false;
        document.removeEventListener(eventName, onChange);
        window.removeEventListener("storage", onStorageEvent);
        unsubscribe?.();
      };
    },
    [eventName, key, storage],
  );

  const rawValue = useSyncExternalStore(
    subscribe,
    () => (storage === "ssr" ? undefined : storage.getItem(key)),
    () =>
      serverStorage
        ? serverStorage.getItem(key)
        : isDefined(initialValue)
          ? stringify(initialValue)
          : undefined,
  );

  const safeParse = useCallback(
    (raw: string | null): T | typeof MISSING => {
      if (raw === null) return MISSING;
      try {
        return parse(raw);
      } catch (error) {
        console.warn(`Could not parse ${storageName} key "${key}"`, { error });
        return MISSING;
      }
    },
    [key, parse, storageName],
  );

  const storedValue = useMemo(() => safeParse(rawValue ?? null), [rawValue, safeParse]);

  const setValue: Dispatch<SetStateAction<T | undefined>> = useCallback(
    (value: SetStateAction<T | undefined>) => {
      if (storage === "ssr") {
        return;
      }
      try {
        let valueToStore = value;
        if (value instanceof Function) {
          // Read from storage, not render state, so back-to-back updates compose.
          const current = safeParse(storage.getItem(key));
          valueToStore = value((current === MISSING ? initialValueRef.current : current) as T);
        }
        // JSON.stringify(undefined) is not a string; storing it would save "undefined".
        if (valueToStore === undefined) storage.removeItem(key);
        else storage.setItem(key, stringify(valueToStore as T));
        document.dispatchEvent(new Event(eventName));
      } catch (error) {
        console.error(`Could not write ${storageName} key "${key}"`, { error });
      }
    },
    [eventName, key, safeParse, storage, storageName, stringify],
  );

  const removeValue = useCallback(() => {
    if (storage === "ssr") {
      console.warn(`Cannot remove ${storageName} key "${key}": storage unavailable`);
      return;
    }
    storage.removeItem(key);
    document.dispatchEvent(new Event(eventName));
  }, [eventName, key, storage, storageName]);

  return [storedValue === MISSING ? initialValue : storedValue, setValue, removeValue] as const;
};

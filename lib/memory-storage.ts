/**
 * `Storage`-compatible in-memory store. Values live until the page unloads:
 * nothing is persisted and other tabs don't see them. Handy for tests, as a
 * stand-in where browser storage is unavailable, or for state shared between
 * components without a context.
 *
 * @example
 * const store = new MemoryStorage();
 * const [value, setValue] = useCustomStorage("myStorage", store, "key", 0);
 */
export class MemoryStorage implements Storage {
  private data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
}

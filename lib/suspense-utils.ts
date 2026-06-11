const serverSuspensePromise: Promise<never> = new Promise(() => {});

export function throwIfServer(): void {
  if (typeof window === "undefined") {
    throw serverSuspensePromise;
  }
}

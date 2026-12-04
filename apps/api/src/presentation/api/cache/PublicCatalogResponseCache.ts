type CacheEntry = {
  value: unknown;
  expiresAt: number;
};

const MAX_ENTRIES = 400;
const store = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

function isCacheDisabled(): boolean {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
}

export async function getOrLoadPublicCache<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  shouldCache?: (value: T) => boolean,
): Promise<T> {
  if (isCacheDisabled() || ttlMs <= 0) {
    return loader();
  }

  const now = Date.now();
  const cached = store.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }
  if (cached) {
    store.delete(key);
  }

  const pending = inFlight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }

  const promise = (async () => {
    try {
      const value = await loader();
      if (!shouldCache || shouldCache(value)) {
        if (store.size >= MAX_ENTRIES) {
          const oldestKey = store.keys().next().value;
          if (oldestKey !== undefined) store.delete(oldestKey);
        }
        store.set(key, { value, expiresAt: Date.now() + ttlMs });
      }
      return value;
    } finally {
      inFlight.delete(key);
    }
  })();

  inFlight.set(key, promise);
  return promise;
}

export function clearPublicCatalogResponseCache(): void {
  store.clear();
  inFlight.clear();
}

import { useCallback, useEffect, useRef, useState } from 'react';
export interface CatalogPage<T> { data: T[]; total: number | null; nextCursor?: string | null; }
export interface BoundedCatalogOptions {
  /** When total <= autoLoadMax, continue loading subsequent cursor pages in the background. */
  autoLoadMax?: number;
}

interface CachedCatalogEntry {
  rows: any[];
  total: number | null;
  cursor: string | null;
  ts: number;
}

const CATALOG_CACHE_TTL_MS = 10 * 60 * 1000;
const SESSION_CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;
const SESSION_CATALOG_PREFIX = 'mn_bounded_catalog_v1:';
const CATALOG_CACHE_MAX = 80;
const boundedCatalogCache = new Map<string, CachedCatalogEntry>();

function readSessionCatalogCache(identity: string): CachedCatalogEntry | undefined {
  if (typeof window === 'undefined' || !window.sessionStorage) return undefined;
  try {
    const raw = window.sessionStorage.getItem(`${SESSION_CATALOG_PREFIX}${identity}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as CachedCatalogEntry;
    if (
      !parsed ||
      !Array.isArray(parsed.rows) ||
      typeof parsed.ts !== 'number' ||
      Date.now() - parsed.ts > SESSION_CATALOG_CACHE_TTL_MS
    ) {
      window.sessionStorage.removeItem(`${SESSION_CATALOG_PREFIX}${identity}`);
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

function writeSessionCatalogCache(identity: string, entry: CachedCatalogEntry): void {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    // Only persist compact first-page snapshots (up to 60 rows) so sessionStorage stays fast & light.
    if (entry.rows.length > 60) return;
    window.sessionStorage.setItem(`${SESSION_CATALOG_PREFIX}${identity}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

function getFreshCatalogCache<T>(identity: string): CachedCatalogEntry | undefined {
  const entry = boundedCatalogCache.get(identity);
  if (entry) {
    if (Date.now() - entry.ts <= CATALOG_CACHE_TTL_MS) return entry;
    boundedCatalogCache.delete(identity);
  }
  const persisted = readSessionCatalogCache(identity);
  if (persisted) {
    boundedCatalogCache.set(identity, persisted);
    return persisted;
  }
  return undefined;
}

function setCatalogCache(identity: string, entry: Omit<CachedCatalogEntry, 'ts'>): void {
  if (boundedCatalogCache.size >= CATALOG_CACHE_MAX) {
    const oldest = boundedCatalogCache.keys().next().value;
    if (oldest) boundedCatalogCache.delete(oldest);
  }
  const fullEntry: CachedCatalogEntry = { ...entry, ts: Date.now() };
  boundedCatalogCache.set(identity, fullEntry);
  writeSessionCatalogCache(identity, fullEntry);
}

/** Cursor-backed owner catalog loader with instant in-memory cache across section navigation. */
export function useBoundedCatalog<T extends { id: string }>(
  identity: string,
  loader: (cursor: string | undefined, signal: AbortSignal) => Promise<CatalogPage<T>>,
  options?: BoundedCatalogOptions,
) {
  const initialCached = getFreshCatalogCache<T>(identity);
  const loadRef = useRef(loader); loadRef.current = loader;
  const autoLoadMaxRef = useRef(options?.autoLoadMax ?? 0); autoLoadMaxRef.current = options?.autoLoadMax ?? 0;
  const identityRef = useRef(identity); identityRef.current = identity;
  const generation = useRef(0), lock = useRef(false), controller = useRef<AbortController | null>(null);
  const rowsRef = useRef<T[]>((initialCached?.rows as T[]) ?? []);
  const cursorRef = useRef<string | null>(initialCached?.cursor ?? null);
  const targetCountRef = useRef(0);
  const [rows, setRows] = useState<T[]>(() => (initialCached?.rows as T[]) ?? []);
  const [total, setTotal] = useState<number | null>(() => initialCached?.total ?? null);
  const [cursor, setCursor] = useState<string | null>(() => initialCached?.cursor ?? null);
  const [busy, setBusy] = useState(() => !initialCached);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const read = useCallback(async (after?: string, minCount = 0) => {
    if (minCount > targetCountRef.current) targetCountRef.current = minCount;
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    const current = generation.current, signal = controller.current!.signal;
    const activeIdentity = identityRef.current;
    try {
      let nextAfter = after;
      let loaded = after ? rowsRef.current : [];
      for (let guard = 0; guard < 40; guard += 1) {
        const page = await loadRef.current(nextAfter, signal);
        if (current !== generation.current || signal.aborted) return;
        if (!Array.isArray(page.data) || page.data.length > 100 || (page.total !== null && (!Number.isSafeInteger(page.total) || page.total < 0))) {
          throw new Error('CATALOG_RESPONSE_INVALID');
        }
        if (page.nextCursor && page.nextCursor === nextAfter) throw new Error('CATALOG_CURSOR_DID_NOT_ADVANCE');
        loaded = nextAfter
          ? [...loaded, ...page.data.filter((item) => !loaded.some((known) => known.id === item.id))]
          : page.data;
        rowsRef.current = loaded;
        const upcomingCursor = page.nextCursor ?? null;
        cursorRef.current = upcomingCursor;
        setRows(loaded);
        setTotal(page.total);
        setCursor(upcomingCursor);
        setCatalogCache(activeIdentity, { rows: loaded, total: page.total, cursor: upcomingCursor });

        const autoMax = autoLoadMaxRef.current;
        const shouldAutoContinue =
          Boolean(upcomingCursor) &&
          autoMax > 0 &&
          loaded.length < autoMax &&
          (page.total === null || page.total <= autoMax);
        const shouldFulfillTarget = Boolean(upcomingCursor) && loaded.length < targetCountRef.current;

        if (!shouldAutoContinue && !shouldFulfillTarget) break;
        nextAfter = upcomingCursor ?? undefined;
      }
    } catch {
      if (current === generation.current && !signal.aborted) setError('CATALOG_UNAVAILABLE');
    } finally {
      if (current === generation.current) {
        lock.current = false;
        setBusy(false);
        if (cursorRef.current && rowsRef.current.length < targetCountRef.current && !signal.aborted) {
          void read(cursorRef.current, targetCountRef.current);
        }
      }
    }
  }, []);

  useEffect(() => {
    const current = ++generation.current;
    controller.current?.abort(); controller.current = new AbortController(); lock.current = false;
    targetCountRef.current = 0;

    const cached = retry === 0 ? getFreshCatalogCache<T>(identity) : undefined;
    if (cached) {
      rowsRef.current = cached.rows as T[];
      cursorRef.current = cached.cursor;
      setRows(cached.rows as T[]);
      setTotal(cached.total);
      setCursor(cached.cursor);
      setError('');
      // If autoLoadMax was still partially loaded, continue silently without wiping cached rows!
      const autoMax = autoLoadMaxRef.current;
      const needsMoreAuto =
        Boolean(cached.cursor) &&
        autoMax > 0 &&
        cached.rows.length < autoMax &&
        (cached.total === null || cached.total <= autoMax);
      setBusy(needsMoreAuto);
      if (needsMoreAuto && cached.cursor) {
        void read(cached.cursor);
      }
      return () => { controller.current?.abort(); generation.current = current + 1; };
    }

    rowsRef.current = []; cursorRef.current = null;
    setRows([]); setTotal(null); setCursor(null); setBusy(true); setError('');
    const timer = setTimeout(() => void read(), 60);
    return () => { clearTimeout(timer); controller.current?.abort(); generation.current = current + 1; };
    // identity is the complete filter/locale contract; loader is read through its ref.
  }, [identity, retry, read]);

  const ensureLoaded = useCallback((minCount: number) => {
    if (minCount > targetCountRef.current) targetCountRef.current = minCount;
    if (rowsRef.current.length >= minCount || !cursorRef.current) return;
    void read(cursorRef.current, minCount);
  }, [read]);

  return {
    rows,
    total,
    cursor,
    busy,
    error,
    more: () => { if (cursorRef.current) void read(cursorRef.current); },
    ensureLoaded,
    retry: () => setRetry((value) => value + 1),
  };
}

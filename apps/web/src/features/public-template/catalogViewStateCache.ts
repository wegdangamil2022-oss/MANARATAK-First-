export interface SavedCatalogViewState<TFilters = Record<string, unknown>> {
  filters: TFilters;
  page: number;
  scrollY: number;
  lastCardId?: string;
  shouldRestoreScroll?: boolean;
}

const catalogStateStore = new Map<string, SavedCatalogViewState<any>>();

export function readCatalogViewState<TFilters>(
  key: string,
): SavedCatalogViewState<TFilters> | undefined {
  return catalogStateStore.get(key) as SavedCatalogViewState<TFilters> | undefined;
}

export function writeCatalogViewState<TFilters>(
  key: string,
  state: SavedCatalogViewState<TFilters>,
): void {
  catalogStateStore.set(key, state);
}

export function markCatalogCardOpened(key: string, cardId: string): void {
  const existing = catalogStateStore.get(key);
  const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
  if (existing) {
    catalogStateStore.set(key, {
      ...existing,
      scrollY,
      lastCardId: cardId,
      shouldRestoreScroll: true,
    });
  } else {
    catalogStateStore.set(key, {
      filters: {},
      page: 1,
      scrollY,
      lastCardId: cardId,
      shouldRestoreScroll: true,
    });
  }
}

/**
 * Restores the exact card or scroll position once the catalog list has rendered items.
 * Returns true if restoration ran so callers don't repeat it.
 */
export function restoreCatalogScrollIfPending(key: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const saved = catalogStateStore.get(key);
  if (!saved?.shouldRestoreScroll) return false;

  const cardId = saved.lastCardId;
  const targetEl = cardId
    ? document.querySelector<HTMLElement>(`[data-catalog-card-id="${CSS.escape(cardId)}"]`)
    : null;

  if (targetEl) {
    catalogStateStore.set(key, { ...saved, shouldRestoreScroll: false });
    window.requestAnimationFrame(() => {
      targetEl.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
    });
    return true;
  }

  if (saved.scrollY > 0) {
    catalogStateStore.set(key, { ...saved, shouldRestoreScroll: false });
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: saved.scrollY, behavior: 'instant' as ScrollBehavior });
    });
    return true;
  }

  catalogStateStore.set(key, { ...saved, shouldRestoreScroll: false });
  return false;
}

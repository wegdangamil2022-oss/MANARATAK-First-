import './security/BrowserValidationPolicy';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';

// Safe Storage Polyfill for iframe environment compatibility
(() => {
  const setupPolyfill = (storageName: 'localStorage' | 'sessionStorage') => {
    try {
      const testKey = '__storage_test__';
      window[storageName].setItem(testKey, testKey);
      window[storageName].removeItem(testKey);
    } catch {
      const memoryStorage: Record<string, string> = {};
      const safeStorage: Storage = {
        getItem: (key: string) => (key in memoryStorage ? memoryStorage[key] : null),
        setItem: (key: string, value: string) => { memoryStorage[key] = String(value); },
        removeItem: (key: string) => { delete memoryStorage[key]; },
        clear: () => { Object.keys(memoryStorage).forEach(key => delete memoryStorage[key]); },
        get length() { return Object.keys(memoryStorage).length; },
        key: (index: number) => Object.keys(memoryStorage)[index] || null,
      };

      try {
        Object.defineProperty(window, storageName, {
          value: safeStorage,
          configurable: true,
          writable: true,
        });
      } catch {
        try {
          Object.defineProperty(Object.getPrototypeOf(window), storageName, {
            get: () => safeStorage,
            configurable: true,
          });
        } catch {
          // Ignore if cannot be redefined
        }
      }
    }
  };

  setupPolyfill('localStorage');
  setupPolyfill('sessionStorage');
})();

// Self-healing deploy-rollover guard: if a stale cached HTML document references a
// superseded hashed CSS/JS asset under /assets/, reload once to fetch the latest bundle.
(() => {
  const RECOVERY_KEY = 'mn_asset_recover_ts';
  const RECOVERY_COOLDOWN_MS = 60_000;

  const recoverStaleAssets = () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    try {
      const lastAttempt = Number(window.sessionStorage.getItem(RECOVERY_KEY) || '0');
      if (Number.isFinite(lastAttempt) && Date.now() - lastAttempt < RECOVERY_COOLDOWN_MS) {
        return;
      }
      window.sessionStorage.setItem(RECOVERY_KEY, String(Date.now()));
    } catch {
      return;
    }
    window.location.reload();
  };

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    recoverStaleAssets();
  });

  const inspectAssetStylesheets = () => {
    const assetLinks = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="/assets/"]'),
    );
    if (assetLinks.length === 0) return;

    const hasLoadedStylesheet = assetLinks.some((link) => {
      if (!link.sheet) return false;
      try {
        return link.sheet.cssRules.length > 0;
      } catch {
        // Cross-origin CSSOM throws SecurityError when sheet IS loaded
        return true;
      }
    });

    if (!hasLoadedStylesheet) {
      recoverStaleAssets();
    }
  };

  for (const link of Array.from(
    document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][href*="/assets/"]'),
  )) {
    link.addEventListener('error', recoverStaleAssets, { once: true });
  }

  if (document.readyState === 'complete') {
    inspectAssetStylesheets();
  } else {
    window.addEventListener('load', inspectAssetStylesheets, { once: true });
  }
})();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

import tailwindcss from '@tailwindcss/vite';
import { cmsAppEntryPlugin } from './config/CmsAppEntryPlugin';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv, Plugin } from 'vite';
import { frontendSecurityHeadersPlugin } from '../frontend-security/ViteFrontendSecurityHeaders';
import { assertPublicBuildDataMode, prototypeCapabilityEnabled } from './src/config/PublicDataModePolicy';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function disableHmrPlugin(): Plugin {
  return {
    name: 'disable-hmr-plugin',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        if (process.env.DISABLE_HMR === 'true') {
          return html.replace(/<script type="module" src="(?:\/admin)?\/@vite\/client"><\/script>/g, '');
        }
        return html;
      }
    }
  };
}

function expressApiPlugin(apiProxyTarget = ''): Plugin {
  let cachedApp: any = null;
  return {
    name: 'express-api-plugin',
    configureServer(server) {
      server.httpServer?.on('close', async () => {
        try {
          const workerModule = await server.ssrLoadModule(path.resolve(__dirname, '../api/src/infrastructure/workers/PollingWorkerRuntime.ts'));
          await workerModule.stopPollingWorkers?.();
        } catch {
          // Ignore cleanup errors on server shutdown
        }
      });
      server.middlewares.use(async (req, res, next) => {
        if (req.url === '/admin') {
          res.writeHead(301, { Location: '/admin/' });
          res.end();
          return;
        }
        if (!apiProxyTarget && req.url && (req.url === '/api' || req.url.startsWith('/api/') || req.url.startsWith('/api?'))) {
          const method = (req.method || 'GET').toUpperCase();
          const localReadOnly = process.env.VITE_LOCAL_ADMIN_READ_ONLY === 'true';
          if (localReadOnly && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
            res.statusCode = 423;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
              error: 'READ_ONLY_PREVIEW',
              message: 'Database mutations are blocked in local admin preview mode.',
            }));
            return;
          }
          try {
            if (!cachedApp) {
              const apiModule = await server.ssrLoadModule(path.resolve(__dirname, '../api/src/app.ts'));
              cachedApp = await apiModule.createApiApp({ resetCache: false });
              try {
                const containerModule = await server.ssrLoadModule(path.resolve(__dirname, '../api/src/infrastructure/di/container.ts'));
                const configModule = await server.ssrLoadModule('@manaratak/config');
                const workerModule = await server.ssrLoadModule(path.resolve(__dirname, '../api/src/infrastructure/workers/PollingWorkerRuntime.ts'));
                const envProvider = new configModule.EnvironmentConfigurationProvider();
                const loader = new configModule.EnvironmentLoader([envProvider]);
                let config;
                if (configModule.ConfigurationRegistry.isInitialized()) {
                  config = configModule.ConfigurationRegistry.getInstance();
                } else {
                  try {
                    config = await configModule.ConfigurationRegistry.bootstrap(loader, new configModule.ZodEnvironmentValidator());
                  } catch {
                    config = configModule.ConfigurationRegistry.getInstance();
                  }
                }
                await workerModule.startPollingWorkers(containerModule.container, config);
              } catch (workerErr) {
                console.warn('[Vite Api Plugin] Could not initialize polling workers:', workerErr);
              }
            }
            cachedApp(req, res, next);
          } catch (err) {
            cachedApp = null;
            console.error('[Vite Api Plugin Error]', err);
            next(err);
          }
        } else {
          next();
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const rootDir = path.resolve(__dirname, '../..');
  const env = loadEnv(mode, __dirname, '');
  const apiProxyTarget = (process.env.VITE_API_PROXY_TARGET || env.VITE_API_PROXY_TARGET || '').trim();
  const disableHmr = process.env.DISABLE_HMR === 'true';
  process.env.PRISMA_TELEMETRY_DISABLED = '1';
  assertPublicBuildDataMode({ mode, nodeEnv: process.env.NODE_ENV, dataMode: process.env.VITE_PUBLIC_TEMPLATE_DATA_MODE });
  return {
    root: __dirname,
    envDir: __dirname,
    define: {
      '__MANARATAK_PROTOTYPE_DATA_ENABLED__': JSON.stringify(prototypeCapabilityEnabled(process.env.NODE_ENV || mode)),
    },
    plugins: [frontendSecurityHeadersPlugin(), react(), tailwindcss(), cmsAppEntryPlugin(),
      expressApiPlugin(apiProxyTarget), disableHmrPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@manaratak/application': path.resolve(rootDir, 'packages/application/src/index.ts'),
        '@manaratak/config': path.resolve(rootDir, 'packages/config/src/index.ts'),
        '@manaratak/core': path.resolve(rootDir, 'packages/core/src/index.ts'),
        '@manaratak/domain': path.resolve(rootDir, 'packages/domain/src/index.ts'),
        '@manaratak/infrastructure': path.resolve(rootDir, 'packages/infrastructure/src/index.ts'),
        '@manaratak/shared': path.resolve(rootDir, 'packages/shared/src/index.ts'),
        '@manaratak/types': path.resolve(rootDir, 'packages/types/src/index.ts'),
        '@manaratak/ui': path.resolve(rootDir, 'packages/ui/src/index.tsx'),
      },
    },
    build: {
      sourcemap: false,
      minify: 'esbuild',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('admin-preview')) {
              return 'admin-preview-data';
            }
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/') || id.includes('node_modules/react-router')) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
          }
        }
      }
    },
    server: {
      proxy: {
        ...(apiProxyTarget
          ? {
              '/api': {
                target: apiProxyTarget,
                changeOrigin: false,
              },
            }
          : {}),
        '/mailpit': {
          target: 'http://127.0.0.1:8025',
          changeOrigin: true,
          ws: true,
        },
        '/admin': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          ws: !disableHmr,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'text/plain' });
                res.end('Admin Service Unavailable');
              }
            });
          },
        },
        '/study-destinations': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          ws: !disableHmr,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'text/plain' });
                res.end('Service Unavailable');
              }
            });
          },
        },
        '/academic-taxonomy': {
          target: 'http://127.0.0.1:3001',
          changeOrigin: true,
          ws: !disableHmr,
          configure: (proxy) => {
            proxy.on('error', (_err, _req, res) => {
              if (res && 'writeHead' in res && !res.headersSent) {
                res.writeHead(502, { 'Content-Type': 'text/plain' });
                res.end('Service Unavailable');
              }
            });
          },
        },
      },
      hmr: disableHmr ? false : undefined,
      port: 3000,
      host: '0.0.0.0',
      watch: {
        ignored: ['**/tmp/**', '**/*.log', '**/dist/**', '**/.prisma/**']
      }
    },
    ssr: {
      external: ['@prisma/client', 'bcrypt', 'jsonwebtoken']
    }
  };
});

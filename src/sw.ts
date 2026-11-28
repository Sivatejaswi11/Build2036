import localforage from 'localforage';
import { clientsClaim } from 'workbox-core';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst } from 'workbox-strategies';

interface ExtendableEventLike extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEventLike extends ExtendableEventLike {
  request: Request;
  respondWith(response: Promise<Response> | Response): void;
}

interface SyncEventLike extends ExtendableEventLike {
  tag: string;
}

interface ExtendableMessageEventLike extends ExtendableEventLike {
  data: unknown;
}

interface WindowClientLike {
  postMessage(message: unknown): void;
}

interface ServiceWorkerScopeLike {
  __WB_MANIFEST: Array<{ url: string; revision: string | null }>;
  skipWaiting(): Promise<void>;
  clients: {
    matchAll(options?: { type?: string; includeUncontrolled?: boolean }): Promise<WindowClientLike[]>;
  };
  registration: {
    sync?: {
      register(tag: string): Promise<void>;
    };
  };
  addEventListener(type: 'install' | 'activate', listener: (ev: ExtendableEventLike) => void): void;
  addEventListener(type: 'fetch', listener: (ev: FetchEventLike) => void): void;
  addEventListener(type: 'sync', listener: (ev: SyncEventLike) => void): void;
  addEventListener(type: 'message', listener: (ev: ExtendableMessageEventLike) => void): void;
}

const sw = self as unknown as ServiceWorkerScopeLike;

// IndexedDB instances via localforage (shared database with client offlineStore.ts)
const snapshotStore = localforage.createInstance({
  name: 'aabe-2036-offline',
  storeName: 'workspace_snapshots',
  driver: [localforage.INDEXEDDB],
});

const queueStore = localforage.createInstance({
  name: 'aabe-2036-offline',
  storeName: 'mutation_queue',
  driver: [localforage.INDEXEDDB],
});

// Precache static build manifest & take control promptly
void sw.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute((self as unknown as ServiceWorkerScopeLike).__WB_MANIFEST || []);

// Cache Google Fonts stylesheets & font files
registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'aabe-google-fonts',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }),
    ],
  })
);

// Cache local brand & editorial images
registerRoute(
  ({ request, url }) =>
    request.destination === 'image' &&
    url.origin === self.location.origin &&
    !url.pathname.startsWith('/api/'),
  new CacheFirst({
    cacheName: 'aabe-local-images',
    plugins: [
      new CacheableResponsePlugin({ statuses: [0, 200] }),
      new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 60 * 60 * 24 * 30 }),
    ],
  })
);

// NetworkFirst for SPA HTML navigation so app boots cleanly offline
registerRoute(
  ({ request, url }) => request.mode === 'navigate' && url.origin === self.location.origin,
  new NetworkFirst({
    cacheName: 'aabe-app-shell',
    networkTimeoutSeconds: 4,
    plugins: [new CacheableResponsePlugin({ statuses: [0, 200] })],
  })
);

const OFFLINE_MUTABLE_ENDPOINTS = [
  '/orders',
  '/products',
  '/inventory',
  '/customers',
  '/suppliers',
  '/expenses',
  '/employees',
  '/sustainability',
  '/settings',
];

function isOperationalMutation(pathname: string, method: string): boolean {
  if (!['POST', 'PATCH', 'DELETE'].includes(method)) return false;
  if (!pathname.startsWith('/api/workspace/')) return false;
  return OFFLINE_MUTABLE_ENDPOINTS.some((seg) => pathname.includes(seg));
}

function inferLabel(pathname: string, method: string, body: Record<string, unknown> | null): string {
  if (pathname.endsWith('/orders') && method === 'POST') {
    return `Order for ${String(body?.customerName || 'Customer')}`;
  }
  if (pathname.includes('/orders/') && method === 'PATCH') {
    return `Update order (${String(body?.status || body?.paymentStatus || 'status')})`;
  }
  if (pathname.endsWith('/expenses') && method === 'POST') {
    return `Expense: ₹${Number(body?.amount || 0)}`;
  }
  if (pathname.endsWith('/products') && method === 'POST') {
    return `Add product: ${String(body?.name || 'Item')}`;
  }
  if (pathname.endsWith('/customers') && method === 'POST') {
    return `Add customer: ${String(body?.name || 'Customer')}`;
  }
  return 'Offline business entry';
}

function inferOperationType(pathname: string, method: string): string {
  if (pathname.includes('/orders/') && method === 'PATCH') return 'update_order';
  if (pathname.endsWith('/orders') && method === 'POST') return 'create_order';
  if (pathname.includes('/products/') && method === 'DELETE') return 'delete_product';
  if (pathname.endsWith('/products') && method === 'POST') return 'create_product';
  if (pathname.includes('/inventory/') && method === 'PATCH') return 'adjust_inventory';
  if (pathname.endsWith('/inventory') && method === 'POST') return 'create_inventory';
  if (pathname.endsWith('/customers') && method === 'POST') return 'create_customer';
  if (pathname.endsWith('/suppliers') && method === 'POST') return 'create_supplier';
  if (pathname.endsWith('/expenses') && method === 'POST') return 'create_expense';
  if (pathname.endsWith('/employees') && method === 'POST') return 'create_employee';
  if (pathname.endsWith('/sustainability') && method === 'POST') return 'create_sustainability';
  return 'update_settings';
}

async function notifyClients(payload: Record<string, unknown>) {
  const clients = await sw.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) {
    client.postMessage(payload);
  }
}

async function replayQueueFromSw() {
  const keys = await queueStore.keys();
  const items: Array<Record<string, unknown>> = [];
  for (const k of keys) {
    const item = await queueStore.getItem<Record<string, unknown>>(k);
    if (item) items.push(item);
  }
  items.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));

  let synced = 0;
  for (const item of items) {
    const url = String(item.url || '');
    const id = String(item.id || '');
    if (!url || /\/-\d+/.test(url)) {
      if (id) await queueStore.removeItem(id);
      continue;
    }

    try {
      const res = await fetch(url, {
        method: String(item.method || 'POST'),
        headers: {
          'Content-Type': 'application/json',
          'X-AABE-Sync-Replay': '1',
        },
        body: item.body ? JSON.stringify(item.body) : undefined,
      });
      if (res.ok) {
        await queueStore.removeItem(id);
        synced += 1;
      } else if (res.status === 401) {
        // Requires fresh in-memory auth token from client window
        break;
      }
    } catch {
      break;
    }
  }

  const remainingKeys = await queueStore.keys();
  await notifyClients({
    type: 'OFFLINE_SYNC_COMPLETE',
    synced,
    remaining: remainingKeys.length,
  });
}

sw.addEventListener('fetch', (event: FetchEventLike) => {
  const { request } = event;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;

  // 1. Network-first + localforage IndexedDB cache for Workspace Summary reads
  const summaryMatch = url.pathname.match(/^\/api\/workspace\/(\d+)\/summary$/);
  if (request.method === 'GET' && summaryMatch) {
    const businessId = Number(summaryMatch[1]);
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            const cloned = networkRes.clone();
            const json = await cloned.json().catch(() => null);
            if (json) {
              await snapshotStore.setItem(`workspace_summary_${businessId}`, json);
            }
          }
          return networkRes;
        } catch {
          const cached = await snapshotStore.getItem(`workspace_summary_${businessId}`);
          if (cached) {
            return new Response(JSON.stringify(cached), {
              status: 200,
              headers: {
                'Content-Type': 'application/json',
                'X-AABE-Offline-Cache': 'indexeddb',
              },
            });
          }
          return new Response(
            JSON.stringify({ error: 'Offline and no cached workspace snapshot available yet.' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }
      })()
    );
    return;
  }

  // 2. Demo initialization fallback when offline (if previously cached)
  if (request.method === 'POST' && url.pathname === '/api/demo/annapurna') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            const cloned = networkRes.clone();
            const json = (await cloned.json().catch(() => null)) as { businessId?: number } | null;
            if (json?.businessId) {
              await snapshotStore.setItem('demo_business_id', json.businessId);
            }
          }
          return networkRes;
        } catch {
          const demoId = await snapshotStore.getItem<number>('demo_business_id');
          if (demoId) {
            return new Response(JSON.stringify({ businessId: demoId, fromOfflineCache: true }), {
              status: 200,
              headers: {
                'Content-Type': 'application/json',
                'X-AABE-Offline-Cache': 'indexeddb',
              },
            });
          }
          return new Response(
            JSON.stringify({ error: 'Offline: Connect once to initialize the sample business.' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        }
      })()
    );
    return;
  }

  // 3. Business Operational Mutations (Order Entry, Stock, Expenses, Customers)
  // Skip replay requests so sync loops never re-queue themselves
  if (
    isOperationalMutation(url.pathname, request.method) &&
    !request.headers.get('X-AABE-Sync-Replay')
  ) {
    const bizMatch = url.pathname.match(/^\/api\/workspace\/(\d+)\//);
    const businessId = bizMatch ? Number(bizMatch[1]) : 0;

    event.respondWith(
      (async () => {
        const clonedForBody = request.clone();
        try {
          return await fetch(request);
        } catch {
          const rawText = await clonedForBody.text().catch(() => '');
          let body: Record<string, unknown> | null = null;
          try {
            body = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : null;
          } catch {
            body = null;
          }

          const queueId = `sw_mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          const item = {
            id: queueId,
            businessId,
            url: url.pathname,
            method: request.method,
            body,
            operationType: inferOperationType(url.pathname, request.method),
            label: inferLabel(url.pathname, request.method, body),
            createdAt: new Date().toISOString(),
            attempts: 0,
          };

          await queueStore.setItem(queueId, item);

          if (sw.registration.sync) {
            try {
              await sw.registration.sync.register('aabe-offline-sync');
            } catch {
              // Background sync not available on this browser; client 'online' listener handles replay
            }
          }

          const keys = await queueStore.keys();
          await notifyClients({
            type: 'OFFLINE_QUEUE_UPDATED',
            count: keys.length,
            item,
          });

          return new Response(
            JSON.stringify({
              queuedOffline: true,
              queueId,
              needsOptimisticOverlay: true,
              item,
            }),
            {
              status: 202,
              headers: {
                'Content-Type': 'application/json',
                'X-AABE-Offline-Queued': 'indexeddb',
              },
            }
          );
        }
      })()
    );
  }
});

sw.addEventListener('sync', (event: SyncEventLike) => {
  if (event.tag === 'aabe-offline-sync') {
    event.waitUntil(replayQueueFromSw());
  }
});

sw.addEventListener('message', (event: ExtendableMessageEventLike) => {
  const data = event.data as { type?: string } | null;
  if (data?.type === 'FLUSH_OFFLINE_QUEUE') {
    event.waitUntil(replayQueueFromSw());
  }
});

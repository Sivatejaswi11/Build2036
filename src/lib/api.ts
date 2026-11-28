import {
  AuthUser,
  BusinessRecord,
  OrchestratorResponse,
  PredictionRecord,
  SimulationRecord,
  SupportedLanguage,
  WorkspaceSummary,
} from '../types/aabe.ts';
import {
  applyOptimisticMutation,
  enqueueOfflineMutation,
  getCachedDemoBusinessId,
  getCachedWorkspaceSummary,
  getQueuedMutations,
  OfflineMutationItem,
  setCachedWorkspaceSummary,
} from './offlineStore.ts';

// Keep auth token strictly in memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

const MUTATION_PATHS = [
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

function isOfflineMutableUrl(url: string, method?: string): boolean {
  if (!method || !['POST', 'PATCH', 'DELETE'].includes(method.toUpperCase())) return false;
  if (!url.startsWith('/api/workspace/')) return false;
  return MUTATION_PATHS.some((seg) => url.includes(seg));
}

function extractBusinessIdFromUrl(url: string): number {
  const match = url.match(/^\/api\/workspace\/(\d+)\//);
  return match ? Number(match[1]) : 0;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }

  const method = (options.method || 'GET').toUpperCase();
  const bodyJson =
    typeof options.body === 'string' && options.body.trim()
      ? (JSON.parse(options.body) as Record<string, unknown>)
      : null;

  try {
    const res = await fetch(url, {
      ...options,
      headers,
    });

    const data = await res.json().catch(() => ({}));

    // Handle 202 queued-offline response returned by Service Worker
    if (res.status === 202 && data?.queuedOffline) {
      const bizId = extractBusinessIdFromUrl(url);
      if (bizId && data.needsOptimisticOverlay && data.item) {
        const cached = await getCachedWorkspaceSummary(bizId);
        if (cached) {
          const updated = applyOptimisticMutation(cached, data.item as OfflineMutationItem);
          await setCachedWorkspaceSummary(bizId, updated);
        }
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('aabe-offline-queue-changed'));
      }
      return data as T;
    }

    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data as T;
  } catch (err) {
    // Fallback to IndexedDB (localforage) if offline / network unreachable
    const isNetworkError =
      err instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);

    if (isNetworkError && isOfflineMutableUrl(url, method)) {
      const bizId = extractBusinessIdFromUrl(url);
      const item = await enqueueOfflineMutation(
        bizId,
        url,
        method as 'POST' | 'PATCH' | 'DELETE',
        bodyJson
      );
      return {
        queuedOffline: true,
        queueId: item.id,
        item,
      } as unknown as T;
    }

    if (isNetworkError && url === '/api/demo/annapurna' && method === 'POST') {
      const cachedDemoId = await getCachedDemoBusinessId();
      if (cachedDemoId) {
        return { businessId: cachedDemoId, fromOfflineCache: true } as unknown as T;
      }
    }

    throw err;
  }
}

export const api = {
  register(payload: {
    name: string;
    email: string;
    password: string;
    preferredLanguage: SupportedLanguage;
  }) {
    return apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: { email: string; password: string }) {
    return apiRequest<{ token: string; user: AuthUser; businesses: BusinessRecord[] }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  syncFirebaseUser() {
    return apiRequest<{ user: AuthUser; businesses: BusinessRecord[] }>('/api/auth/firebase', {
      method: 'POST',
    });
  },
  getMe() {
    return apiRequest<{ user: AuthUser; businesses: BusinessRecord[] }>('/api/auth/me');
  },
  initAnnapurnaDemo() {
    return apiRequest<{ businessId: number }>('/api/demo/annapurna', { method: 'POST' });
  },
  resetAnnapurnaDemo() {
    return apiRequest<{ businessId: number }>('/api/demo/annapurna/reset', { method: 'POST' });
  },
  createBusiness(payload: {
    name: string;
    category: string;
    secondaryCategories?: string[];
    location: string;
    teamSize: string;
    primaryOffering: string;
    primaryChallenge: string;
    language: SupportedLanguage;
  }) {
    return apiRequest<{ business: BusinessRecord }>('/api/businesses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  async getWorkspaceSummary(businessId: number): Promise<WorkspaceSummary> {
    const applyPendingOverlay = async (base: WorkspaceSummary): Promise<WorkspaceSummary> => {
      const pending = await getQueuedMutations();
      const bizPending = pending.filter((m) => m.businessId === businessId);
      return bizPending.reduce(
        (acc, mut) => applyOptimisticMutation(acc, mut),
        base
      );
    };

    try {
      const fresh = await apiRequest<WorkspaceSummary>(`/api/workspace/${businessId}/summary`);
      await setCachedWorkspaceSummary(businessId, fresh);
      return await applyPendingOverlay(fresh);
    } catch (err) {
      const cached = await getCachedWorkspaceSummary(businessId);
      if (cached) {
        return await applyPendingOverlay(cached);
      }
      throw err;
    }
  },
  updateSettings(
    businessId: number,
    payload: {
      activeModules?: string[];
      advancedMode?: boolean;
      language?: SupportedLanguage;
      sustainabilityEnabled?: boolean;
    }
  ) {
    return apiRequest(`/api/workspace/${businessId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  createOrder(
    businessId: number,
    payload: {
      customerId?: number;
      customerName: string;
      dueDate: string;
      paymentStatus: 'paid' | 'pending' | 'partial';
      notes?: string;
      items: Array<{ productId?: number; productName: string; quantity: number; unitPrice: number }>;
    }
  ) {
    return apiRequest<{ queuedOffline?: boolean }>(`/api/workspace/${businessId}/orders`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateOrder(
    businessId: number,
    orderId: number,
    payload: { status?: string; paymentStatus?: string; deliveryStatus?: string }
  ) {
    return apiRequest(`/api/workspace/${businessId}/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  createProduct(
    businessId: number,
    payload: {
      name: string;
      category: string;
      description: string;
      price: number;
      costPrice: number;
      unit: string;
    }
  ) {
    return apiRequest(`/api/workspace/${businessId}/products`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  deleteProduct(businessId: number, productId: number) {
    return apiRequest(`/api/workspace/${businessId}/products/${productId}`, {
      method: 'DELETE',
    });
  },
  createInventory(
    businessId: number,
    payload: {
      name: string;
      itemType: string;
      currentStock: number;
      minStock: number;
      unit: string;
      unitCost: number;
      expiryDate?: string;
    }
  ) {
    return apiRequest(`/api/workspace/${businessId}/inventory`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  adjustInventory(
    businessId: number,
    inventoryId: number,
    payload: { delta: number; reason: string }
  ) {
    return apiRequest(`/api/workspace/${businessId}/inventory/${inventoryId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  createCustomer(
    businessId: number,
    payload: {
      name: string;
      phone: string;
      email?: string;
      address?: string;
      notes?: string;
      pendingBalance?: number;
    }
  ) {
    return apiRequest(`/api/workspace/${businessId}/customers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createSupplier(
    businessId: number,
    payload: {
      name: string;
      category: string;
      contactPhone: string;
      location: string;
      avgUnitPrice: number;
      leadTimeDays: number;
      productsSupplied: string[];
    }
  ) {
    return apiRequest(`/api/workspace/${businessId}/suppliers`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createExpense(
    businessId: number,
    payload: { category: string; description: string; amount: number; expenseDate: string }
  ) {
    return apiRequest(`/api/workspace/${businessId}/expenses`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createEmployee(
    businessId: number,
    payload: { name: string; role: string; phone: string; responsibility: string }
  ) {
    return apiRequest(`/api/workspace/${businessId}/employees`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  createSustainabilityLog(
    businessId: number,
    payload: { metricType: string; value: number; unit: string; note: string }
  ) {
    return apiRequest(`/api/workspace/${businessId}/sustainability`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  askCompanion(businessId: number, query: string, language: SupportedLanguage) {
    return apiRequest<OrchestratorResponse>(`/api/workspace/${businessId}/companion`, {
      method: 'POST',
      body: JSON.stringify({ query, language }),
    });
  },
  decideApproval(businessId: number, approvalId: number, decision: 'approved' | 'rejected') {
    return apiRequest(`/api/workspace/${businessId}/approvals/${approvalId}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
  },
  dismissRecommendation(businessId: number, recId: number) {
    return apiRequest(`/api/workspace/${businessId}/recommendations/${recId}/dismiss`, {
      method: 'POST',
    });
  },
  refreshPredictions(businessId: number) {
    return apiRequest<{ prediction: PredictionRecord }>(
      `/api/workspace/${businessId}/predictions/refresh`,
      {
        method: 'POST',
      }
    );
  },
  runSimulation(
    businessId: number,
    payload: {
      scenarioName: string;
      productionChangePct: number;
      supplierCostChangePct: number;
      priceChangePct: number;
      demandMultiplierPct: number;
      newProductMonthlyRev: number;
    }
  ) {
    return apiRequest<{ simulation: SimulationRecord }>(`/api/workspace/${businessId}/simulate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};

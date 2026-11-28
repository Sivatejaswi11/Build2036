import localforage from 'localforage';
import { OrderRecord, WorkspaceSummary } from '../types/aabe.ts';

export const OFFLINE_DB_NAME = 'aabe-2036-offline';
export const SNAPSHOT_STORE_NAME = 'workspace_snapshots';
export const QUEUE_STORE_NAME = 'mutation_queue';

export interface OfflineMutationItem {
  id: string;
  businessId: number;
  url: string;
  method: 'POST' | 'PATCH' | 'DELETE';
  body: Record<string, unknown> | null;
  operationType:
    | 'create_order'
    | 'update_order'
    | 'create_product'
    | 'delete_product'
    | 'create_inventory'
    | 'adjust_inventory'
    | 'create_customer'
    | 'create_supplier'
    | 'create_expense'
    | 'create_employee'
    | 'create_sustainability'
    | 'update_settings';
  label: string;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

const snapshotStore = localforage.createInstance({
  name: OFFLINE_DB_NAME,
  storeName: SNAPSHOT_STORE_NAME,
  driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
});

const queueStore = localforage.createInstance({
  name: OFFLINE_DB_NAME,
  storeName: QUEUE_STORE_NAME,
  driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
});

export function workspaceSnapshotKey(businessId: number): string {
  return `workspace_summary_${businessId}`;
}

export async function getCachedWorkspaceSummary(
  businessId: number
): Promise<WorkspaceSummary | null> {
  return (await snapshotStore.getItem<WorkspaceSummary>(workspaceSnapshotKey(businessId))) || null;
}

export async function setCachedWorkspaceSummary(
  businessId: number,
  summary: WorkspaceSummary
): Promise<void> {
  await snapshotStore.setItem(workspaceSnapshotKey(businessId), summary);
  if (summary.business?.isDemo) {
    await snapshotStore.setItem('demo_business_id', businessId);
  }
}

export async function getCachedDemoBusinessId(): Promise<number | null> {
  return (await snapshotStore.getItem<number>('demo_business_id')) || null;
}

export async function getQueuedMutations(): Promise<OfflineMutationItem[]> {
  const keys = await queueStore.keys();
  const items: OfflineMutationItem[] = [];
  for (const key of keys) {
    const item = await queueStore.getItem<OfflineMutationItem>(key);
    if (item) items.push(item);
  }
  return items.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeQueuedMutation(id: string): Promise<void> {
  await queueStore.removeItem(id);
}

export function inferOperationInfo(
  url: string,
  method: string,
  body: Record<string, unknown> | null
): { operationType: OfflineMutationItem['operationType']; label: string } {
  if (url.includes('/orders/') && method === 'PATCH') {
    return {
      operationType: 'update_order',
      label: `Update order status (${String(body?.status || body?.paymentStatus || 'updated')})`,
    };
  }
  if (url.endsWith('/orders') && method === 'POST') {
    const cust = String(body?.customerName || 'Customer');
    return {
      operationType: 'create_order',
      label: `Order for ${cust}`,
    };
  }
  if (url.includes('/products/') && method === 'DELETE') {
    return { operationType: 'delete_product', label: 'Remove product' };
  }
  if (url.endsWith('/products') && method === 'POST') {
    return {
      operationType: 'create_product',
      label: `Add product: ${String(body?.name || 'Item')}`,
    };
  }
  if (url.includes('/inventory/') && method === 'PATCH') {
    return {
      operationType: 'adjust_inventory',
      label: `Adjust stock (${Number(body?.delta || 0) >= 0 ? '+' : ''}${Number(body?.delta || 0)})`,
    };
  }
  if (url.endsWith('/inventory') && method === 'POST') {
    return {
      operationType: 'create_inventory',
      label: `Add stock item: ${String(body?.name || 'Material')}`,
    };
  }
  if (url.endsWith('/customers') && method === 'POST') {
    return {
      operationType: 'create_customer',
      label: `Add customer: ${String(body?.name || 'Customer')}`,
    };
  }
  if (url.endsWith('/suppliers') && method === 'POST') {
    return {
      operationType: 'create_supplier',
      label: `Add supplier: ${String(body?.name || 'Supplier')}`,
    };
  }
  if (url.endsWith('/expenses') && method === 'POST') {
    return {
      operationType: 'create_expense',
      label: `Expense: ₹${Number(body?.amount || 0)} (${String(body?.category || 'general')})`,
    };
  }
  if (url.endsWith('/employees') && method === 'POST') {
    return {
      operationType: 'create_employee',
      label: `Add team member: ${String(body?.name || 'Staff')}`,
    };
  }
  if (url.endsWith('/sustainability') && method === 'POST') {
    return {
      operationType: 'create_sustainability',
      label: `Sustainability log (${String(body?.metricType || 'resource')})`,
    };
  }
  return {
    operationType: 'update_settings',
    label: 'Update workspace preferences',
  };
}

let tempIdSeq = 1;

export function applyOptimisticMutation(
  summary: WorkspaceSummary,
  item: OfflineMutationItem
): WorkspaceSummary {
  const next: WorkspaceSummary = JSON.parse(JSON.stringify(summary));
  const body = item.body || {};
  tempIdSeq = (tempIdSeq % 900) + 1;
  const tempId = -(Math.abs(Date.now() % 1000000) * 1000 + tempIdSeq);

  switch (item.operationType) {
    case 'create_order': {
      const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
      const orderItems = rawItems.map((it, idx) => {
        const qty = Number(it.quantity || 1);
        const unitPrice = Number(it.unitPrice || 0);
        return {
          id: tempId - idx,
          orderId: tempId,
          productId: it.productId ? Number(it.productId) : null,
          productName: String(it.productName || 'Item'),
          quantity: qty,
          unitPrice,
          subtotal: qty * unitPrice,
        };
      });
      const totalAmount = orderItems.reduce((acc, i) => acc + i.subtotal, 0);
      const paymentStatus = String(body.paymentStatus || 'pending');
      const newOrder: OrderRecord & { offlinePending?: boolean } = {
        id: tempId,
        businessId: item.businessId,
        customerId: body.customerId ? Number(body.customerId) : null,
        customerName: String(body.customerName || 'Walk-in Customer'),
        status: 'pending',
        paymentStatus,
        totalAmount,
        dueDate: String(body.dueDate || new Date().toISOString().slice(0, 10)),
        deliveryStatus: 'scheduled',
        notes: `${String(body.notes || '').trim()} [Saved offline]`.trim(),
        customSpecs: {},
        items: orderItems,
        offlinePending: true,
      };
      next.orders = [newOrder, ...next.orders];
      next.metrics.activeOrdersCount += 1;
      next.metrics.totalRevenue += totalAmount;
      next.metrics.netProfit = next.metrics.totalRevenue - next.metrics.totalExpenses;
      if (paymentStatus === 'pending') {
        next.metrics.pendingPayments += totalAmount;
      } else if (paymentStatus === 'partial') {
        next.metrics.pendingPayments += totalAmount * 0.5;
      }
      break;
    }
    case 'update_order': {
      const match = item.url.match(/\/orders\/(-?\d+)/);
      const orderId = match ? Number(match[1]) : null;
      if (orderId !== null) {
        next.orders = next.orders.map((ord) =>
          ord.id === orderId
            ? {
                ...ord,
                status: body.status ? String(body.status) : ord.status,
                paymentStatus: body.paymentStatus ? String(body.paymentStatus) : ord.paymentStatus,
                deliveryStatus: body.deliveryStatus
                  ? String(body.deliveryStatus)
                  : ord.deliveryStatus,
              }
            : ord
        );
      }
      break;
    }
    case 'create_product': {
      next.products = [
        {
          id: tempId,
          businessId: item.businessId,
          name: String(body.name || 'New Product'),
          category: String(body.category || 'General'),
          description: String(body.description || ''),
          price: Number(body.price || 0),
          costPrice: Number(body.costPrice || 0),
          unit: String(body.unit || 'unit'),
          isAvailable: true,
        },
        ...next.products,
      ];
      next.metrics.totalProducts = next.products.length;
      break;
    }
    case 'delete_product': {
      const match = item.url.match(/\/products\/(-?\d+)/);
      const prodId = match ? Number(match[1]) : null;
      if (prodId !== null) {
        next.products = next.products.filter((p) => p.id !== prodId);
        next.metrics.totalProducts = next.products.length;
      }
      break;
    }
    case 'create_inventory': {
      next.inventory = [
        {
          id: tempId,
          businessId: item.businessId,
          productId: null,
          supplierId: null,
          name: String(body.name || 'Stock Item'),
          itemType: String(body.itemType || 'raw_material'),
          currentStock: Number(body.currentStock || 0),
          minStock: Number(body.minStock || 0),
          unit: String(body.unit || 'kg'),
          unitCost: Number(body.unitCost || 0),
          expiryDate: body.expiryDate ? String(body.expiryDate) : null,
        },
        ...next.inventory,
      ];
      next.metrics.lowStockCount = next.inventory.filter(
        (i) => i.currentStock <= i.minStock
      ).length;
      break;
    }
    case 'adjust_inventory': {
      const match = item.url.match(/\/inventory\/(-?\d+)/);
      const invId = match ? Number(match[1]) : null;
      const delta = Number(body.delta || 0);
      if (invId !== null) {
        next.inventory = next.inventory.map((inv) =>
          inv.id === invId
            ? { ...inv, currentStock: Math.max(0, inv.currentStock + delta) }
            : inv
        );
        next.metrics.lowStockCount = next.inventory.filter(
          (i) => i.currentStock <= i.minStock
        ).length;
      }
      break;
    }
    case 'create_customer': {
      const pendingBal = Number(body.pendingBalance || 0);
      next.customers = [
        {
          id: tempId,
          name: String(body.name || 'Customer'),
          phone: String(body.phone || ''),
          email: String(body.email || ''),
          address: String(body.address || ''),
          notes: String(body.notes || 'Added offline'),
          totalSpent: 0,
          pendingBalance: pendingBal,
        },
        ...next.customers,
      ];
      next.metrics.totalCustomers = next.customers.length;
      next.metrics.pendingPayments += pendingBal;
      break;
    }
    case 'create_supplier': {
      next.suppliers = [
        {
          id: tempId,
          name: String(body.name || 'Supplier'),
          category: String(body.category || 'Materials'),
          contactPhone: String(body.contactPhone || ''),
          location: String(body.location || ''),
          productsSupplied: Array.isArray(body.productsSupplied)
            ? (body.productsSupplied as string[])
            : ['Supplies'],
          avgUnitPrice: Number(body.avgUnitPrice || 0),
          leadTimeDays: Number(body.leadTimeDays || 1),
          reliabilityScore: 95,
          isVerifiedDemo: false,
          notes: 'Added offline',
        },
        ...next.suppliers,
      ];
      break;
    }
    case 'create_expense': {
      const amt = Number(body.amount || 0);
      next.expenses = [
        {
          id: tempId,
          category: String(body.category || 'other'),
          description: `${String(body.description || 'Expense')} [Saved offline]`,
          amount: amt,
          expenseDate: String(body.expenseDate || new Date().toISOString().slice(0, 10)),
        },
        ...next.expenses,
      ];
      next.metrics.totalExpenses += amt;
      next.metrics.netProfit = next.metrics.totalRevenue - next.metrics.totalExpenses;
      break;
    }
    case 'create_employee': {
      next.employees = [
        {
          id: tempId,
          name: String(body.name || 'Team Member'),
          role: String(body.role || 'Assistant'),
          phone: String(body.phone || ''),
          responsibility: String(body.responsibility || ''),
          assignedTasks: [],
          status: 'active',
        },
        ...next.employees,
      ];
      break;
    }
    case 'create_sustainability': {
      next.sustainabilityLogs = [
        {
          id: tempId,
          metricType: String(body.metricType || 'packaging_waste'),
          value: Number(body.value || 0),
          unit: String(body.unit || 'kg'),
          note: String(body.note || 'Logged offline'),
          loggedDate: new Date().toISOString().slice(0, 10),
        },
        ...next.sustainabilityLogs,
      ];
      break;
    }
    case 'update_settings': {
      if (next.settings) {
        if (Array.isArray(body.activeModules)) {
          next.settings.activeModules = body.activeModules as string[];
        }
        if (typeof body.advancedMode === 'boolean') {
          next.settings.advancedMode = body.advancedMode;
        }
        if (typeof body.sustainabilityEnabled === 'boolean') {
          next.settings.sustainabilityEnabled = body.sustainabilityEnabled;
        }
      }
      break;
    }
  }

  return next;
}

export async function enqueueOfflineMutation(
  businessId: number,
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body: Record<string, unknown> | null
): Promise<OfflineMutationItem> {
  const { operationType, label } = inferOperationInfo(url, method, body);
  const item: OfflineMutationItem = {
    id: `mut_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    businessId,
    url,
    method,
    body,
    operationType,
    label,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };

  await queueStore.setItem(item.id, item);

  const cached = await getCachedWorkspaceSummary(businessId);
  if (cached) {
    const updated = applyOptimisticMutation(cached, item);
    await setCachedWorkspaceSummary(businessId, updated);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aabe-offline-queue-changed'));
  }

  return item;
}

let syncInFlight: Promise<{ synced: number; remaining: number }> | null = null;

export async function syncOfflineMutations(
  getAuthTokenFn: () => string | null
): Promise<{ synced: number; remaining: number }> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    const items = await getQueuedMutations();
    if (items.length === 0) return { synced: 0, remaining: 0 };

    let synced = 0;
    for (const item of items) {
      // Skip optimistic updates targeting temporary negative IDs if still unresolved
      if (/\/-\d+/.test(item.url)) {
        await removeQueuedMutation(item.id);
        continue;
      }

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-AABE-Sync-Replay': '1',
      };
      const token = getAuthTokenFn();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      try {
        const res = await fetch(item.url, {
          method: item.method,
          headers,
          body: item.body ? JSON.stringify(item.body) : undefined,
        });

        if (res.ok) {
          await removeQueuedMutation(item.id);
          synced += 1;
        } else if (res.status >= 400 && res.status < 500 && res.status !== 401 && res.status !== 429) {
          // Permanent client validation error: remove or mark
          await removeQueuedMutation(item.id);
        } else {
          await queueStore.setItem(item.id, {
            ...item,
            attempts: item.attempts + 1,
            lastError: `Server status ${res.status}`,
          });
          break;
        }
      } catch {
        // Still offline
        break;
      }
    }

    const remainingList = await getQueuedMutations();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('aabe-offline-queue-changed'));
      if (synced > 0) {
        window.dispatchEvent(
          new CustomEvent('aabe-offline-synced', {
            detail: { synced, remaining: remainingList.length },
          })
        );
      }
    }
    return { synced, remaining: remainingList.length };
  })();

  try {
    return await syncInFlight;
  } finally {
    syncInFlight = null;
  }
}

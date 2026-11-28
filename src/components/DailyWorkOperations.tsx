import React, { useEffect, useState } from 'react';
import { Check, Leaf, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { api } from '../lib/api.ts';

interface DailyWorkOperationsProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
  initialSubTab?: string;
  onRefresh: () => Promise<void>;
  onOpenQuickModal: (modal: 'order' | 'product' | 'expense' | 'customer') => void;
}

const MODULE_OPTIONS = [
  { key: 'orders', label: 'Orders' },
  { key: 'products', label: 'Products & Services' },
  { key: 'inventory', label: 'Stock & Materials' },
  { key: 'customers', label: 'Customers' },
  { key: 'suppliers', label: 'Suppliers' },
  { key: 'finance', label: 'Money & Expenses' },
  { key: 'team', label: 'Team & Tasks' },
  { key: 'sustainability', label: 'Sustainability' },
];

export const DailyWorkOperations: React.FC<DailyWorkOperationsProps> = ({
  workspace,
  initialSubTab,
  onRefresh,
  onOpenQuickModal,
}) => {
  const [subTab, setSubTab] = useState(initialSubTab || 'orders');
  const [showModules, setShowModules] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Inline forms for Stock, Supplier, Team, Sustainability
  const [newInvName, setNewInvName] = useState('');
  const [newInvStock, setNewInvStock] = useState('10');
  const [newInvMin, setNewInvMin] = useState('5');
  const [newInvUnit, setNewInvUnit] = useState('kg');
  const [newInvCost, setNewInvCost] = useState('100');

  const [supName, setSupName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supLoc, setSupLoc] = useState('');
  const [supPrice, setSupPrice] = useState('150');
  const [supDays, setSupDays] = useState('2');

  const [empName, setEmpName] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empResp, setEmpResp] = useState('');

  const [susType, setSusType] = useState('packaging_waste');
  const [susValue, setSusValue] = useState('2.5');
  const [susNote, setSusNote] = useState('');

  const activeModules = workspace.settings?.activeModules || MODULE_OPTIONS.map((m) => m.key);

  const toggleModule = async (modKey: string) => {
    setErrorMsg('');
    try {
      const next = activeModules.includes(modKey)
        ? activeModules.filter((m) => m !== modKey)
        : [...activeModules, modKey];
      await api.updateSettings(workspace.business.id, { activeModules: next });
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update modules.');
    }
  };

  const handleOrderUpdate = async (orderId: number, status?: string, paymentStatus?: string) => {
    setBusyId(orderId);
    setErrorMsg('');
    try {
      await api.updateOrder(workspace.business.id, orderId, { status, paymentStatus });
      setStatusMsg('Order updated and records synced.');
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update order.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAdjustStock = async (inventoryId: number, delta: number, reason: string) => {
    setBusyId(inventoryId);
    setErrorMsg('');
    try {
      await api.adjustInventory(workspace.business.id, inventoryId, { delta, reason });
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update stock level.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInvName.trim()) return;
    setErrorMsg('');
    try {
      await api.createInventory(workspace.business.id, {
        name: newInvName,
        itemType: 'raw_material',
        currentStock: Number(newInvStock),
        minStock: Number(newInvMin),
        unit: newInvUnit,
        unitCost: Number(newInvCost),
      });
      setNewInvName('');
      setStatusMsg('Stock item saved.');
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add stock item.');
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    setErrorMsg('');
    try {
      await api.createSupplier(workspace.business.id, {
        name: supName,
        category: 'Materials',
        contactPhone: supPhone,
        location: supLoc,
        avgUnitPrice: Number(supPrice),
        leadTimeDays: Number(supDays),
        productsSupplied: ['Primary Supplies'],
      });
      setSupName('');
      setSupPhone('');
      setSupLoc('');
      setStatusMsg('Supplier saved.');
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add supplier.');
    }
  };

  const handleAddEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim()) return;
    setErrorMsg('');
    try {
      await api.createEmployee(workspace.business.id, {
        name: empName,
        role: empRole || 'Assistant',
        phone: '',
        responsibility: empResp,
      });
      setEmpName('');
      setEmpRole('');
      setEmpResp('');
      setStatusMsg('Team member added.');
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add team member.');
    }
  };

  const handleAddSustainability = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    try {
      await api.createSustainabilityLog(workspace.business.id, {
        metricType: susType,
        value: Number(susValue),
        unit: susType === 'energy' ? 'kWh' : susType === 'water' ? 'L' : 'kg',
        note: susNote || 'Logged resource usage',
      });
      setSusNote('');
      setStatusMsg('Sustainability entry recorded.');
      await onRefresh();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save sustainability log.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#E5E0D5]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#123524]">Daily Work</h1>
          <p className="text-sm text-[#526058]">
            {workspace.blueprint.offeringNoun} & {workspace.blueprint.inventoryNoun} — synced automatically in PostgreSQL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModules((s) => !s)}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-[#D4CEC1] rounded-lg hover:bg-[#F3EFE6] cursor-pointer"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#123524]" />
          Adapt Modules
        </button>
      </div>

      {showModules && (
        <div className="p-5 bg-[#F3EFE6] border border-[#D4CEC1] rounded-xl">
          <p className="text-xs font-semibold text-[#123524] mb-3">
            Enable or simplify modules as your business evolves (owner-controlled):
          </p>
          <div className="flex flex-wrap gap-2">
            {MODULE_OPTIONS.map((m) => {
              const active = activeModules.includes(m.key);
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => toggleModule(m.key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    active ? 'bg-[#123524] text-white border-[#123524]' : 'bg-white text-[#526058] border-[#D4CEC1]'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {statusMsg && (
        <div className="px-4 py-2.5 bg-[#E6F0EA] border border-[#C7DCD0] rounded-lg text-xs font-medium text-[#123524]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs font-medium text-[#B91C1C]">
          {errorMsg}
        </div>
      )}

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#F3EFE6] border border-[#E5E0D5] rounded-xl">
        {MODULE_OPTIONS.filter((m) => activeModules.includes(m.key) || m.key === subTab).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSubTab(tab.key)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === tab.key ? 'bg-white text-[#123524] shadow-sm font-semibold' : 'text-[#526058] hover:text-[#18221D]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#526058]">
              Completing or marking orders paid updates your customer balance and revenue automatically.
            </p>
            <button
              type="button"
              onClick={() => onOpenQuickModal('order')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123524] text-white text-xs font-semibold rounded-lg hover:bg-[#1A4731] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              New Order
            </button>
          </div>

          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF8F3] border-b border-[#E5E0D5] text-xs text-[#526058]">
                <tr>
                  <th className="py-3 px-4 font-medium">Customer & Items</th>
                  <th className="py-3 px-4 font-medium">Due Date</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-4 font-medium">Order Status</th>
                  <th className="py-3 px-4 font-medium">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5]">
                {workspace.orders.map((order) => {
                  const isOfflinePending = order.id < 0;
                  return (
                  <tr key={order.id} className="hover:bg-[#FAF8F3]/60">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#18221D]">
                        {order.customerName}
                        {isOfflinePending && (
                          <span className="ml-2 text-[11px] font-medium text-[#B45309]">
                            · Saved offline (pending sync)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#526058]">
                        {order.items?.map((i) => `${i.quantity}x ${i.productName}`).join(', ') || order.notes}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-mono-num text-xs text-[#526058]">{order.dueDate}</td>
                    <td className="py-3.5 px-4 font-mono-num text-right font-semibold text-[#18221D]">
                      ₹{Math.round(order.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={order.status}
                        disabled={busyId === order.id || isOfflinePending}
                        onChange={(e) => handleOrderUpdate(order.id, e.target.value, undefined)}
                        className="px-2.5 py-1.5 text-xs bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg disabled:opacity-60"
                      >
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="ready">Ready</option>
                        <option value="delivered">Delivered</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        value={order.paymentStatus}
                        disabled={busyId === order.id || isOfflinePending}
                        onChange={(e) => handleOrderUpdate(order.id, undefined, e.target.value)}
                        className="px-2.5 py-1.5 text-xs bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg disabled:opacity-60"
                      >
                        <option value="pending">Pending</option>
                        <option value="partial">Partial</option>
                        <option value="paid">Paid</option>
                      </select>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PRODUCTS TAB */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#526058]">Products and services configured for {workspace.business.name}.</p>
            <button
              type="button"
              onClick={() => onOpenQuickModal('product')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {workspace.products.map((prod) => (
              <div key={prod.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-[#526058]">{prod.category} · per {prod.unit}</p>
                    <button
                      type="button"
                      onClick={async () => {
                        setErrorMsg('');
                        try {
                          await api.deleteProduct(workspace.business.id, prod.id);
                          await onRefresh();
                        } catch (err: unknown) {
                          setErrorMsg(err instanceof Error ? err.message : 'Could not remove product.');
                        }
                      }}
                      className="text-[#7A867F] hover:text-[#B91C1C] cursor-pointer"
                      aria-label={`Remove ${prod.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3 className="text-base font-semibold text-[#18221D] mt-1">{prod.name}</h3>
                  <p className="text-xs text-[#526058] mt-1">{prod.description}</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#E5E0D5] flex items-center justify-between text-xs">
                  <span className="font-mono-num font-semibold text-[#123524]">
                    Price: ₹{prod.price}
                  </span>
                  <span className="font-mono-num text-[#1F6E4A]">
                    Margin: ₹{Math.round(prod.price - prod.costPrice)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* INVENTORY TAB */}
      {subTab === 'inventory' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF8F3] border-b border-[#E5E0D5] text-xs text-[#526058]">
                <tr>
                  <th className="py-3 px-4 font-medium">Material / Item</th>
                  <th className="py-3 px-4 font-medium">Current vs Min</th>
                  <th className="py-3 px-4 font-medium">Expiry</th>
                  <th className="py-3 px-4 font-medium text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5]">
                {workspace.inventory.map((inv) => {
                  const isLow = inv.currentStock <= inv.minStock;
                  return (
                    <tr key={inv.id}>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-[#18221D]">{inv.name}</p>
                        <p className="text-xs text-[#526058]">{inv.itemType.replace('_', ' ')} · ₹{inv.unitCost}/{inv.unit}</p>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs">
                        <span className={isLow ? 'text-[#B91C1C] font-semibold' : 'text-[#1F6E4A] font-semibold'}>
                          {inv.currentStock} {inv.unit}
                        </span>
                        <span className="text-[#526058]"> / min {inv.minStock} {inv.unit}</span>
                        {isLow && <span className="ml-2 text-[#B45309] font-sans font-medium">Low stock</span>}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-xs text-[#526058]">
                        {inv.expiryDate || 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(inv.id, -1, 'Used in daily work')}
                          className="px-2.5 py-1 text-xs border border-[#D4CEC1] rounded-md hover:bg-[#F3EFE6] cursor-pointer"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustStock(inv.id, 5, 'Manual restock (+5)')}
                          className="px-2.5 py-1 text-xs bg-[#123524] text-white rounded-md hover:bg-[#1A4731] cursor-pointer"
                        >
                          +5
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddInventory} className="p-5 bg-white border border-[#E5E0D5] rounded-xl grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs text-[#526058] mb-1">Add Stock Item</label>
              <input
                type="text"
                required
                value={newInvName}
                onChange={(e) => setNewInvName(e.target.value)}
                placeholder="e.g. Saffron Strands"
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#526058] mb-1">Stock</label>
              <input type="number" value={newInvStock} onChange={(e) => setNewInvStock(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#526058] mb-1">Min Safe</label>
              <input type="number" value={newInvMin} onChange={(e) => setNewInvMin(e.target.value)} className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs text-[#526058] mb-1">Unit & Cost</label>
              <div className="flex gap-1.5">
                <input type="text" value={newInvUnit} onChange={(e) => setNewInvUnit(e.target.value)} className="w-16 px-2 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
                <input type="number" value={newInvCost} onChange={(e) => setNewInvCost(e.target.value)} className="w-20 px-2 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
              </div>
            </div>
            <button type="submit" className="py-2 px-4 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Add Item
            </button>
          </form>
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {subTab === 'customers' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-[#526058]">Customer purchase totals and pending balances.</p>
            <button
              type="button"
              onClick={() => onOpenQuickModal('customer')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workspace.customers.map((c) => (
              <div key={c.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl">
                <h3 className="text-base font-semibold text-[#18221D]">{c.name}</h3>
                <p className="text-xs text-[#526058] mt-0.5">{c.phone} {c.address ? `· ${c.address}` : ''}</p>
                {c.notes && <p className="text-xs text-[#526058] mt-2">{c.notes}</p>}
                <div className="mt-4 pt-3 border-t border-[#E5E0D5] flex justify-between text-xs font-mono-num">
                  <span>Total Spent: ₹{Math.round(c.totalSpent).toLocaleString('en-IN')}</span>
                  <span className={c.pendingBalance > 0 ? 'text-[#B45309] font-semibold' : 'text-[#1F6E4A]'}>
                    Pending: ₹{Math.round(c.pendingBalance).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUPPLIERS TAB */}
      {subTab === 'suppliers' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workspace.suppliers.map((s) => (
              <div key={s.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl">
                <div className="flex items-center justify-between text-xs text-[#526058] mb-1">
                  <span>{s.category} · {s.location}</span>
                  <span>{s.leadTimeDays}d delivery</span>
                </div>
                <h3 className="text-base font-semibold text-[#18221D]">{s.name}</h3>
                <p className="text-xs text-[#526058] mt-1">{s.productsSupplied.join(', ')}</p>
                <div className="mt-3 pt-3 border-t border-[#E5E0D5] flex justify-between text-xs font-mono-num">
                  <span>Avg Rate: ₹{s.avgUnitPrice}</span>
                  <span className="text-[#1F6E4A]">Reliability: {s.reliabilityScore}%</span>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSupplier} className="p-5 bg-white border border-[#E5E0D5] rounded-xl grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
            <input type="text" required value={supName} onChange={(e) => setSupName(e.target.value)} placeholder="Supplier Name" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <input type="text" value={supPhone} onChange={(e) => setSupPhone(e.target.value)} placeholder="Phone" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <input type="text" value={supLoc} onChange={(e) => setSupLoc(e.target.value)} placeholder="City" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <input type="number" value={supPrice} onChange={(e) => setSupPrice(e.target.value)} placeholder="Avg ₹" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <button type="submit" className="py-2 px-4 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Add Supplier
            </button>
          </form>
        </div>
      )}

      {/* FINANCE TAB */}
      {subTab === 'finance' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex flex-wrap gap-6 text-sm">
              <span>Revenue: <strong className="font-mono-num text-[#123524]">₹{Math.round(workspace.metrics.totalRevenue).toLocaleString('en-IN')}</strong></span>
              <span>Expenses: <strong className="font-mono-num text-[#B45309]">₹{Math.round(workspace.metrics.totalExpenses).toLocaleString('en-IN')}</strong></span>
              <span>Net Surplus: <strong className="font-mono-num text-[#1F6E4A]">₹{Math.round(workspace.metrics.netProfit).toLocaleString('en-IN')}</strong></span>
            </div>
            <button
              type="button"
              onClick={() => onOpenQuickModal('expense')}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Record Expense
            </button>
          </div>

          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#FAF8F3] border-b border-[#E5E0D5] text-xs text-[#526058]">
                <tr>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Description</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5]">
                {workspace.expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="py-3 px-4 font-mono-num text-xs text-[#526058]">{exp.expenseDate}</td>
                    <td className="py-3 px-4 text-xs capitalize text-[#526058]">{exp.category}</td>
                    <td className="py-3 px-4 text-[#18221D]">{exp.description}</td>
                    <td className="py-3 px-4 font-mono-num text-right font-semibold text-[#18221D]">
                      ₹{Math.round(exp.amount).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TEAM TAB */}
      {subTab === 'team' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workspace.employees.map((emp) => (
              <div key={emp.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl">
                <p className="text-xs text-[#526058]">{emp.role}</p>
                <h3 className="text-base font-semibold text-[#18221D] mt-0.5">{emp.name}</h3>
                <p className="text-xs text-[#526058] mt-2">{emp.responsibility}</p>
                {emp.assignedTasks.length > 0 && (
                  <ul className="mt-3 pt-3 border-t border-[#E5E0D5] space-y-1 text-xs text-[#123524]">
                    {emp.assignedTasks.map((task, idx) => (
                      <li key={idx}>• {task}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAddEmployee} className="p-5 bg-white border border-[#E5E0D5] rounded-xl grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <input type="text" required value={empName} onChange={(e) => setEmpName(e.target.value)} placeholder="Person's Name" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <input type="text" value={empRole} onChange={(e) => setEmpRole(e.target.value)} placeholder="Role (e.g. Baker)" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <input type="text" value={empResp} onChange={(e) => setEmpResp(e.target.value)} placeholder="Main Responsibility" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <button type="submit" className="py-2 px-4 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Add Team Member
            </button>
          </form>
        </div>
      )}

      {/* SUSTAINABILITY TAB */}
      {subTab === 'sustainability' && (
        <div className="space-y-5">
          <div className="p-5 bg-[#E6F0EA]/60 border border-[#C7DCD0] rounded-xl flex items-start gap-3">
            <Leaf className="w-5 h-5 text-[#1F6E4A] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[#123524]">Resource & Sustainability Intelligence</h3>
              <p className="text-xs text-[#526058] mt-1">
                Metrics are calculated strictly from what you log—no fabricated environmental claims. Repurposing trims and grouping morning baking batches lowers both waste and energy costs.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workspace.sustainabilityLogs.map((log) => (
              <div key={log.id} className="p-4 bg-white border border-[#E5E0D5] rounded-xl">
                <p className="text-xs text-[#526058] capitalize">{log.metricType.replace('_', ' ')} · {log.loggedDate}</p>
                <p className="font-mono-num text-2xl font-semibold text-[#123524] mt-1">
                  {log.value} {log.unit}
                </p>
                <p className="text-xs text-[#526058] mt-1.5">{log.note}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddSustainability} className="p-5 bg-white border border-[#E5E0D5] rounded-xl grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
            <select value={susType} onChange={(e) => setSusType(e.target.value)} className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm">
              <option value="packaging_waste">Packaging Waste (kg)</option>
              <option value="material_waste">Material Wastage (kg)</option>
              <option value="energy">Energy Usage (kWh)</option>
              <option value="water">Water Usage (L)</option>
            </select>
            <input type="number" step="0.1" value={susValue} onChange={(e) => setSusValue(e.target.value)} className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <input type="text" value={susNote} onChange={(e) => setSusNote(e.target.value)} placeholder="Action or note" className="px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm" />
            <button type="submit" className="py-2 px-4 bg-[#123524] text-white text-xs font-semibold rounded-lg cursor-pointer">
              Log Usage
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

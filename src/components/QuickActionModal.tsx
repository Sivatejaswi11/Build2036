import React, { useEffect, useState } from 'react';
import { WifiOff, X } from 'lucide-react';
import { WorkspaceSummary } from '../types/aabe.ts';
import { api } from '../lib/api.ts';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

interface QuickActionModalProps {
  modalType: 'order' | 'product' | 'expense' | 'customer' | null;
  workspace: WorkspaceSummary;
  onClose: () => void;
  onSuccess: () => Promise<void>;
}

export const QuickActionModal: React.FC<QuickActionModalProps> = ({
  modalType,
  workspace,
  onClose,
  onSuccess,
}) => {
  const isOnline = useOnlineStatus();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Order state
  const [customerName, setCustomerName] = useState(workspace.customers[0]?.name || '');
  const [selectedProdId, setSelectedProdId] = useState<string>(String(workspace.products[0]?.id || ''));
  const [qty, setQty] = useState('2');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'paid' | 'partial'>('pending');
  const [orderNotes, setOrderNotes] = useState('');

  // Product state
  const [prodName, setProdName] = useState('');
  const [prodCat, setProdCat] = useState('Featured');
  const [prodPrice, setProdPrice] = useState('250');
  const [prodCost, setProdCost] = useState('120');
  const [prodUnit, setProdUnit] = useState('unit');

  // Expense state
  const [expCat, setExpCat] = useState('material');
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [expDate, setExpDate] = useState(new Date().toISOString().slice(0, 10));

  // Customer state
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custAddr, setCustAddr] = useState('');
  const [custBalance, setCustBalance] = useState('0');

  useEffect(() => {
    if (!modalType) return;
    setError('');
    setCustomerName(workspace.customers[0]?.name || '');
    setSelectedProdId(String(workspace.products[0]?.id || ''));
    setQty('2');
    setDueDate(new Date().toISOString().slice(0, 10));
    setPaymentStatus('pending');
    setOrderNotes('');
    setProdName('');
    setExpDesc('');
    setExpAmt('');
    setCustName('');
    setCustPhone('');
    setCustAddr('');
    setCustBalance('0');
  }, [modalType, workspace.business.id, workspace.customers, workspace.products]);

  if (!modalType) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (modalType === 'order') {
        const matchedProd = workspace.products.find((p) => String(p.id) === selectedProdId);
        const matchedCust = workspace.customers.find(
          (c) => c.name.toLowerCase() === customerName.trim().toLowerCase()
        );
        await api.createOrder(workspace.business.id, {
          customerId: matchedCust?.id,
          customerName: customerName.trim(),
          dueDate,
          paymentStatus,
          notes: orderNotes,
          items: [
            {
              productId: matchedProd?.id,
              productName: matchedProd?.name || 'Custom Item',
              quantity: Number(qty || 1),
              unitPrice: matchedProd?.price || 200,
            },
          ],
        });
      } else if (modalType === 'product') {
        await api.createProduct(workspace.business.id, {
          name: prodName,
          category: prodCat,
          description: '',
          price: Number(prodPrice),
          costPrice: Number(prodCost),
          unit: prodUnit,
        });
      } else if (modalType === 'expense') {
        await api.createExpense(workspace.business.id, {
          category: expCat,
          description: expDesc,
          amount: Number(expAmt),
          expenseDate: expDate,
        });
      } else if (modalType === 'customer') {
        await api.createCustomer(workspace.business.id, {
          name: custName,
          phone: custPhone,
          address: custAddr,
          pendingBalance: Number(custBalance || 0),
        });
      }
      await onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Could not save entry.');
    } finally {
      setLoading(false);
    }
  };

  const titles = {
    order: 'Add a New Order',
    product: 'Add a Product or Service',
    expense: 'Record an Expense',
    customer: 'Add a Customer',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-md bg-[#FAF8F3] border border-[#D4CEC1] rounded-2xl p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-semibold text-[#123524]">{titles[modalType]}</h2>
          <button type="button" onClick={onClose} className="p-1.5 text-[#526058] hover:text-[#18221D] cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isOnline && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-start gap-2">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            <span>
              You are offline. This entry will be saved safely in IndexedDB and synced automatically when your connection returns.
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {modalType === 'order' && (
            <>
              <div>
                <label className="block text-xs font-medium mb-1">Customer Name</label>
                <input
                  type="text"
                  required
                  list="customer-suggestions"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter or pick a customer"
                  className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm"
                />
                <datalist id="customer-suggestions">
                  {workspace.customers.map((c) => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium mb-1">Product / Service</label>
                  <select
                    value={selectedProdId}
                    onChange={(e) => setSelectedProdId(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm"
                  >
                    {workspace.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (₹{p.price})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Due Date</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Payment Status</label>
                  <select
                    value={paymentStatus}
                    onChange={(e) => setPaymentStatus(e.target.value as any)}
                    className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm"
                  >
                    <option value="pending">Pending</option>
                    <option value="partial">Partial (50%)</option>
                    <option value="paid">Paid in Full</option>
                  </select>
                </div>
              </div>
              <input
                type="text"
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder={workspace.blueprint.customOrderHint}
                className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm"
              />
            </>
          )}

          {modalType === 'product' && (
            <>
              <input type="text" required value={prodName} onChange={(e) => setProdName(e.target.value)} placeholder="Product or Service Name" className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input type="text" value={prodCat} onChange={(e) => setProdCat(e.target.value)} placeholder="Category" className="px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
                <input type="text" value={prodUnit} onChange={(e) => setProdUnit(e.target.value)} placeholder="Unit (kg, box, piece)" className="px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs mb-1">Selling Price (₹)</label>
                  <input type="number" required value={prodPrice} onChange={(e) => setProdPrice(e.target.value)} className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
                </div>
                <div>
                  <label className="block text-xs mb-1">Your Cost (₹)</label>
                  <input type="number" required value={prodCost} onChange={(e) => setProdCost(e.target.value)} className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
                </div>
              </div>
            </>
          )}

          {modalType === 'expense' && (
            <>
              <select value={expCat} onChange={(e) => setExpCat(e.target.value)} className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm">
                <option value="material">Raw Materials</option>
                <option value="packaging">Packaging</option>
                <option value="labour">Wages & Labour</option>
                <option value="delivery">Delivery & Transport</option>
                <option value="utilities">Electricity & Utilities</option>
                <option value="other">Other Expense</option>
              </select>
              <input type="text" required value={expDesc} onChange={(e) => setExpDesc(e.target.value)} placeholder="What was this spent on?" className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              <div className="grid grid-cols-2 gap-3">
                <input type="number" required min="1" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} placeholder="Amount (₹)" className="px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
                <input type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} className="px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              </div>
            </>
          )}

          {modalType === 'customer' && (
            <>
              <input type="text" required value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Customer Name" className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              <input type="text" value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone Number" className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              <input type="text" value={custAddr} onChange={(e) => setCustAddr(e.target.value)} placeholder="Neighborhood / City" className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              <div>
                <label className="block text-xs mb-1">Opening Pending Balance (₹, optional)</label>
                <input type="number" min="0" value={custBalance} onChange={(e) => setCustBalance(e.target.value)} className="w-full px-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm" />
              </div>
            </>
          )}

          {error && <p className="text-xs text-[#B91C1C]">{error}</p>}

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-medium text-[#526058] cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 bg-[#123524] text-white text-xs font-semibold rounded-lg hover:bg-[#1A4731] cursor-pointer disabled:opacity-60"
            >
              {loading ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

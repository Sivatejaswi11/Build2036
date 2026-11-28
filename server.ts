import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { eq, and, desc } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  users,
  businesses,
  businessSettings,
  products,
  inventory,
  inventoryMovements,
  customers,
  orders,
  orderItems,
  employees,
  suppliers,
  expenses,
  transactions,
  agents,
  agentExecutions,
  recommendations,
  approvalRequests,
  auditLogs,
  predictions,
  simulations,
  sustainabilityLogs,
} from './src/db/schema.ts';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  getUserByEmail,
} from './src/db/users.ts';
import {
  authenticateRequest,
  requireAuth,
  requireBusinessAccess,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { AGENT_DEFINITIONS, getBlueprintForCategory } from './src/server/businessConfig.ts';
import { getOrSeedAnnapurnaDemo, resetAnnapurnaDemo } from './src/server/seedAnnapurna.ts';
import { runMultiAgentOrchestrator, type SupportedLanguage } from './src/server/aiOrchestrator.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'aabe-2036' });
});

// ========================
// AUTHENTICATION ROUTES
// ========================
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password, preferredLanguage } = req.body || {};
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (rawPassword.length < 8 || !/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters and include both a letter and a number.',
      });
    }

    const existing = await getUserByEmail(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
    }

    const uid = `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const passwordHash = hashPassword(rawPassword);
    const lang = ['en', 'te', 'hi'].includes(preferredLanguage) ? preferredLanguage : 'en';

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        name: cleanName,
        passwordHash,
        role: 'owner',
        preferredLanguage: lang,
      })
      .returning();

    const token = signSessionToken({
      userId: created.id,
      uid: created.uid,
      email: created.email,
      role: created.role,
    });

    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        name: created.name,
        role: created.role,
        preferredLanguage: created.preferredLanguage,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Could not create your account right now.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!cleanEmail || !rawPassword) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await getUserByEmail(cleanEmail);
    if (!user || !user.passwordHash || !verifyPassword(rawPassword, user.passwordHash)) {
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    const token = signSessionToken({
      userId: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
    });

    const userBusinesses = await db
      .select()
      .from(businesses)
      .where(and(eq(businesses.ownerId, user.id), eq(businesses.isDemo, false)))
      .orderBy(desc(businesses.id));

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name,
        role: user.role,
        preferredLanguage: user.preferredLanguage,
      },
      businesses: userBusinesses,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Sign in failed. Please try again.' });
  }
});

app.post('/api/auth/firebase', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const userBusinesses = await db
      .select()
      .from(businesses)
      .where(and(eq(businesses.ownerId, user.id), eq(businesses.isDemo, false)))
      .orderBy(desc(businesses.id));
    res.json({ user, businesses: userBusinesses });
  } catch (error) {
    console.error('Firebase sync error:', error);
    res.status(500).json({ error: 'Failed to synchronize account.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const userBusinesses = await db
      .select()
      .from(businesses)
      .where(and(eq(businesses.ownerId, user.id), eq(businesses.isDemo, false)))
      .orderBy(desc(businesses.id));
    res.json({ user, businesses: userBusinesses });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

// ========================
// DEMO SANDBOX ROUTES
// ========================
app.post('/api/demo/annapurna', async (_req, res) => {
  try {
    const businessId = await getOrSeedAnnapurnaDemo();
    res.json({ businessId });
  } catch (error) {
    console.error('Demo init error:', error);
    res.status(500).json({ error: 'Could not initialize the Annapurna Foods demo workspace.' });
  }
});

app.post('/api/demo/annapurna/reset', async (_req, res) => {
  try {
    const businessId = await resetAnnapurnaDemo();
    res.json({ businessId });
  } catch (error) {
    console.error('Demo reset error:', error);
    res.status(500).json({ error: 'Could not reset the demo workspace.' });
  }
});

// ========================
// BUSINESS ONBOARDING
// ========================
app.get('/api/businesses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(businesses)
      .where(and(eq(businesses.ownerId, req.authUser!.id), eq(businesses.isDemo, false)))
      .orderBy(desc(businesses.id));
    res.json({ businesses: rows });
  } catch (error) {
    console.error('List businesses error:', error);
    res.status(500).json({ error: 'Could not load your businesses.' });
  }
});

app.post('/api/businesses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      name,
      category,
      secondaryCategories,
      location,
      teamSize,
      primaryOffering,
      primaryChallenge,
      language,
      seedStarterItems,
    } = req.body || {};

    const cleanName = String(name || '').trim();
    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter a business name (at least 2 characters).' });
    }

    const blueprint = getBlueprintForCategory(String(category || 'hybrid'));
    const lang = ['en', 'te', 'hi'].includes(language) ? language : 'en';

    const [createdBiz] = await db
      .insert(businesses)
      .values({
        ownerId: req.authUser!.id,
        name: cleanName,
        category: blueprint.key,
        secondaryCategories: Array.isArray(secondaryCategories) ? secondaryCategories.map(String) : [],
        location: String(location || '').trim(),
        teamSize: String(teamSize || '1-5'),
        primaryOffering: String(primaryOffering || '').trim(),
        primaryChallenge: String(primaryChallenge || '').trim(),
        language: lang,
        currency: 'INR',
        isDemo: false,
      })
      .returning();

    await db.insert(businessSettings).values({
      businessId: createdBiz.id,
      activeModules: blueprint.activeModules,
      recommendedModules: blueprint.recommendedModules,
      onboardingCompleted: true,
      advancedMode: false,
      sustainabilityEnabled: true,
      voiceEnabled: true,
    });

    await db.insert(agents).values(
      AGENT_DEFINITIONS.map((def) => ({
        businessId: createdBiz.id,
        agentKey: def.agentKey,
        name: def.name,
        responsibility: def.responsibility,
        status: 'idle',
      }))
    );

    if (seedStarterItems !== false) {
      await db.insert(products).values(
        blueprint.starterProducts.map((p) => ({
          businessId: createdBiz.id,
          name: p.name,
          category: p.category,
          description: p.description,
          price: p.price,
          costPrice: p.costPrice,
          unit: p.unit,
          isAvailable: true,
        }))
      );

      await db.insert(inventory).values(
        blueprint.starterInventory.map((inv) => {
          let expiryDate: string | null = null;
          if (inv.expiryDays) {
            const d = new Date();
            d.setDate(d.getDate() + inv.expiryDays);
            expiryDate = d.toISOString().slice(0, 10);
          }
          return {
            businessId: createdBiz.id,
            name: inv.name,
            itemType: inv.itemType,
            currentStock: inv.currentStock,
            minStock: inv.minStock,
            unit: inv.unit,
            unitCost: inv.unitCost,
            expiryDate,
          };
        })
      );
    }

    await db.insert(recommendations).values({
      businessId: createdBiz.id,
      agentKey: 'orchestrator',
      title: `${createdBiz.name} workspace configured for ${blueprint.label}`,
      summary: `Activated ${blueprint.activeModules.length} core workflows tailored to your offerings.`,
      whyItMatters: 'You can add your first real order or ask the Business Companion anytime.',
      impactEstimate: 'Ready for daily operations',
      category: 'onboarding',
    });

    await db.insert(auditLogs).values({
      businessId: createdBiz.id,
      userId: req.authUser!.id,
      actorType: 'owner',
      action: 'BUSINESS_CREATED',
      entityType: 'business',
      entityId: createdBiz.id,
      details: { category: blueprint.key, location: createdBiz.location },
    });

    res.status(201).json({ business: createdBiz });
  } catch (error) {
    console.error('Create business error:', error);
    res.status(500).json({ error: 'Could not set up your business workspace.' });
  }
});

// ========================
// WORKSPACE SNAPSHOT & SETTINGS
// ========================
app.get('/api/workspace/:businessId/summary', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;

    const [
      settingsRows,
      productRows,
      inventoryRows,
      movementRows,
      customerRows,
      orderRows,
      orderItemRows,
      employeeRows,
      supplierRows,
      expenseRows,
      transactionRows,
      agentRows,
      executionRows,
      recommendationRows,
      approvalRows,
      auditRows,
      predictionRows,
      simulationRows,
      sustainabilityRows,
    ] = await Promise.all([
      db.select().from(businessSettings).where(eq(businessSettings.businessId, businessId)).limit(1),
      db.select().from(products).where(eq(products.businessId, businessId)).orderBy(desc(products.id)),
      db.select().from(inventory).where(eq(inventory.businessId, businessId)).orderBy(inventory.id),
      db.select().from(inventoryMovements).where(eq(inventoryMovements.businessId, businessId)).orderBy(desc(inventoryMovements.id)).limit(30),
      db.select().from(customers).where(eq(customers.businessId, businessId)).orderBy(desc(customers.id)),
      db.select().from(orders).where(eq(orders.businessId, businessId)).orderBy(desc(orders.id)),
      db.select().from(orderItems),
      db.select().from(employees).where(eq(employees.businessId, businessId)).orderBy(employees.id),
      db.select().from(suppliers).where(eq(suppliers.businessId, businessId)).orderBy(suppliers.id),
      db.select().from(expenses).where(eq(expenses.businessId, businessId)).orderBy(desc(expenses.id)),
      db.select().from(transactions).where(eq(transactions.businessId, businessId)).orderBy(transactions.transactionDate),
      db.select().from(agents).where(eq(agents.businessId, businessId)).orderBy(agents.id),
      db.select().from(agentExecutions).where(eq(agentExecutions.businessId, businessId)).orderBy(desc(agentExecutions.id)).limit(25),
      db.select().from(recommendations).where(eq(recommendations.businessId, businessId)).orderBy(desc(recommendations.id)).limit(12),
      db.select().from(approvalRequests).where(eq(approvalRequests.businessId, businessId)).orderBy(desc(approvalRequests.id)),
      db.select().from(auditLogs).where(eq(auditLogs.businessId, businessId)).orderBy(desc(auditLogs.id)).limit(30),
      db.select().from(predictions).where(eq(predictions.businessId, businessId)).orderBy(desc(predictions.id)).limit(5),
      db.select().from(simulations).where(eq(simulations.businessId, businessId)).orderBy(desc(simulations.id)).limit(10),
      db.select().from(sustainabilityLogs).where(eq(sustainabilityLogs.businessId, businessId)).orderBy(desc(sustainabilityLogs.id)),
    ]);

    const orderIds = new Set(orderRows.map((o) => o.id));
    const ordersWithItems = orderRows.map((o) => ({
      ...o,
      items: orderItemRows.filter((item) => orderIds.has(item.orderId) && item.orderId === o.id),
    }));

    const totalRevenue = transactionRows
      .filter((t) => t.type === 'revenue' || t.type === 'payment_received')
      .reduce((sum, t) => sum + t.amount, 0);
    const totalExpenses = transactionRows
      .filter((t) => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);
    const netProfit = totalRevenue - totalExpenses;
    const pendingPayments = customerRows.reduce((sum, c) => sum + c.pendingBalance, 0);
    const lowStockItems = inventoryRows.filter((i) => i.currentStock <= i.minStock);
    const activeOrders = ordersWithItems.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
    const pendingApprovals = approvalRows.filter((a) => a.status === 'pending');

    // Compute weekly chart series from actual transactions
    const byDate = new Map<string, { date: string; revenue: number; expense: number }>();
    for (const tx of transactionRows) {
      const existing = byDate.get(tx.transactionDate) || { date: tx.transactionDate, revenue: 0, expense: 0 };
      if (tx.type === 'revenue' || tx.type === 'payment_received') existing.revenue += tx.amount;
      if (tx.type === 'expense') existing.expense += tx.amount;
      byDate.set(tx.transactionDate, existing);
    }
    const financialSeries = Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      business: req.business,
      settings: settingsRows[0] || null,
      blueprint: getBlueprintForCategory(req.business!.category),
      metrics: {
        totalRevenue,
        totalExpenses,
        netProfit,
        pendingPayments,
        lowStockCount: lowStockItems.length,
        activeOrdersCount: activeOrders.length,
        pendingApprovalsCount: pendingApprovals.length,
        totalCustomers: customerRows.length,
        totalProducts: productRows.length,
      },
      financialSeries,
      products: productRows,
      inventory: inventoryRows,
      inventoryMovements: movementRows,
      customers: customerRows,
      orders: ordersWithItems,
      employees: employeeRows,
      suppliers: supplierRows,
      expenses: expenseRows,
      transactions: transactionRows,
      agents: agentRows,
      agentExecutions: executionRows,
      recommendations: recommendationRows.filter((r) => !r.isDismissed),
      approvalRequests: approvalRows,
      auditLogs: auditRows,
      predictions: predictionRows,
      simulations: simulationRows,
      sustainabilityLogs: sustainabilityRows,
    });
  } catch (error) {
    console.error('Workspace summary error:', error);
    res.status(500).json({ error: 'Could not load business workspace data.' });
  }
});

app.patch('/api/workspace/:businessId/settings', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { activeModules, advancedMode, language, sustainabilityEnabled } = req.body || {};

    if (language && ['en', 'te', 'hi'].includes(language)) {
      await db.update(businesses).set({ language }).where(eq(businesses.id, businessId));
    }

    const updates: Partial<typeof businessSettings.$inferInsert> = { updatedAt: new Date() };
    if (Array.isArray(activeModules)) updates.activeModules = activeModules.map(String);
    if (typeof advancedMode === 'boolean') updates.advancedMode = advancedMode;
    if (typeof sustainabilityEnabled === 'boolean') updates.sustainabilityEnabled = sustainabilityEnabled;

    const [updated] = await db
      .update(businessSettings)
      .set(updates)
      .where(eq(businessSettings.businessId, businessId))
      .returning();

    res.json({ settings: updated });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Could not update workspace settings.' });
  }
});

// ========================
// ORDERS CRUD + LEDGER INTEGRATION
// ========================
app.post('/api/workspace/:businessId/orders', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { customerId, customerName, dueDate, paymentStatus, notes, items, customSpecs } = req.body || {};

    const cleanCustomerName = String(customerName || '').trim();
    if (!cleanCustomerName) {
      return res.status(400).json({ error: 'Customer name is required.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Please add at least one product or service.' });
    }

    const parsedItems = items.map((it: any) => {
      const qty = Math.max(0.1, Number(it.quantity || 1));
      const price = Math.max(0, Number(it.unitPrice || 0));
      return {
        productId: it.productId ? Number(it.productId) : null,
        productName: String(it.productName || 'Item'),
        quantity: qty,
        unitPrice: price,
        subtotal: Math.round(qty * price * 100) / 100,
      };
    });

    const totalAmount = parsedItems.reduce((sum, i) => sum + i.subtotal, 0);
    const cleanPayStatus = ['paid', 'pending', 'partial'].includes(paymentStatus) ? paymentStatus : 'pending';
    const cleanDue = String(dueDate || new Date().toISOString().slice(0, 10));

    let resolvedCustomerId: number | null = customerId ? Number(customerId) : null;
    if (!resolvedCustomerId) {
      const [newCust] = await db
        .insert(customers)
        .values({
          businessId,
          name: cleanCustomerName,
          totalSpent: cleanPayStatus === 'paid' ? totalAmount : 0,
          pendingBalance: cleanPayStatus === 'pending' ? totalAmount : cleanPayStatus === 'partial' ? totalAmount * 0.5 : 0,
        })
        .returning();
      resolvedCustomerId = newCust.id;
    } else {
      const custRows = await db
        .select()
        .from(customers)
        .where(and(eq(customers.id, resolvedCustomerId), eq(customers.businessId, businessId)))
        .limit(1);
      if (custRows[0]) {
        const addPaid = cleanPayStatus === 'paid' ? totalAmount : cleanPayStatus === 'partial' ? totalAmount * 0.5 : 0;
        const addPending = totalAmount - addPaid;
        await db
          .update(customers)
          .set({
            totalSpent: custRows[0].totalSpent + addPaid,
            pendingBalance: custRows[0].pendingBalance + addPending,
          })
          .where(eq(customers.id, custRows[0].id));
      }
    }

    const [createdOrder] = await db
      .insert(orders)
      .values({
        businessId,
        customerId: resolvedCustomerId,
        customerName: cleanCustomerName,
        status: 'pending',
        paymentStatus: cleanPayStatus,
        totalAmount,
        dueDate: cleanDue,
        deliveryStatus: 'scheduled',
        notes: String(notes || ''),
        customSpecs: customSpecs && typeof customSpecs === 'object' ? customSpecs : {},
      })
      .returning();

    await db.insert(orderItems).values(
      parsedItems.map((it) => ({
        orderId: createdOrder.id,
        ...it,
      }))
    );

    if (cleanPayStatus === 'paid' || cleanPayStatus === 'partial') {
      const paidAmt = cleanPayStatus === 'paid' ? totalAmount : Math.round(totalAmount * 0.5);
      await db.insert(transactions).values({
        businessId,
        type: 'revenue',
        category: 'order_sale',
        amount: paidAmt,
        description: `Order #${createdOrder.id} — ${cleanCustomerName}`,
        referenceType: 'order',
        referenceId: createdOrder.id,
        transactionDate: new Date().toISOString().slice(0, 10),
      });
    }

    // Deduct finished_good inventory if matched
    for (const item of parsedItems) {
      if (item.productId) {
        const matchedInv = await db
          .select()
          .from(inventory)
          .where(and(eq(inventory.businessId, businessId), eq(inventory.productId, item.productId)))
          .limit(1);
        if (matchedInv[0]) {
          const nextStock = Math.max(0, matchedInv[0].currentStock - item.quantity);
          await db
            .update(inventory)
            .set({ currentStock: nextStock, lastUpdated: new Date() })
            .where(eq(inventory.id, matchedInv[0].id));
          await db.insert(inventoryMovements).values({
            businessId,
            inventoryId: matchedInv[0].id,
            changeAmount: -item.quantity,
            reason: `Order #${createdOrder.id} for ${cleanCustomerName}`,
            referenceType: 'order',
            referenceId: createdOrder.id,
          });
        }
      }
    }

    await db.insert(auditLogs).values({
      businessId,
      userId: req.authUser?.id ?? null,
      actorType: 'owner',
      action: 'ORDER_CREATED',
      entityType: 'order',
      entityId: createdOrder.id,
      details: { customerName: cleanCustomerName, totalAmount, paymentStatus: cleanPayStatus },
    });

    res.status(201).json({ order: createdOrder });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ error: 'Could not save order.' });
  }
});

app.patch('/api/workspace/:businessId/orders/:orderId', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const orderId = Number(req.params.orderId);
    const { status, paymentStatus, deliveryStatus } = req.body || {};

    const existingRows = await db
      .select()
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.businessId, businessId)))
      .limit(1);

    const existing = existingRows[0];
    if (!existing) return res.status(404).json({ error: 'Order not found.' });

    const nextStatus = status || existing.status;
    const nextPay = paymentStatus || existing.paymentStatus;
    const nextDelivery = deliveryStatus || (nextStatus === 'delivered' ? 'delivered' : existing.deliveryStatus);

    const [updated] = await db
      .update(orders)
      .set({
        status: nextStatus,
        paymentStatus: nextPay,
        deliveryStatus: nextDelivery,
      })
      .where(eq(orders.id, orderId))
      .returning();

    // If transitioning from unpaid/partial to paid, record transaction and update customer balance
    if (existing.paymentStatus !== 'paid' && nextPay === 'paid') {
      const amountSettled = existing.paymentStatus === 'partial' ? existing.totalAmount * 0.5 : existing.totalAmount;
      await db.insert(transactions).values({
        businessId,
        type: 'payment_received',
        category: 'order_settlement',
        amount: amountSettled,
        description: `Payment settled for Order #${orderId} (${existing.customerName})`,
        referenceType: 'order',
        referenceId: orderId,
        transactionDate: new Date().toISOString().slice(0, 10),
      });

      if (existing.customerId) {
        const custRows = await db.select().from(customers).where(eq(customers.id, existing.customerId)).limit(1);
        if (custRows[0]) {
          await db
            .update(customers)
            .set({
              totalSpent: custRows[0].totalSpent + amountSettled,
              pendingBalance: Math.max(0, custRows[0].pendingBalance - amountSettled),
            })
            .where(eq(customers.id, custRows[0].id));
        }
      }
    }

    await db.insert(auditLogs).values({
      businessId,
      userId: req.authUser?.id ?? null,
      actorType: 'owner',
      action: 'ORDER_UPDATED',
      entityType: 'order',
      entityId: orderId,
      details: { status: nextStatus, paymentStatus: nextPay, deliveryStatus: nextDelivery },
    });

    res.json({ order: updated });
  } catch (error) {
    console.error('Update order error:', error);
    res.status(500).json({ error: 'Could not update order.' });
  }
});

// ========================
// PRODUCTS, INVENTORY, CUSTOMERS, SUPPLIERS, EXPENSES, TEAM, SUSTAINABILITY
// ========================
app.post('/api/workspace/:businessId/products', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { name, category, description, price, costPrice, unit } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Product name is required.' });

    const [created] = await db
      .insert(products)
      .values({
        businessId,
        name: String(name).trim(),
        category: String(category || 'General'),
        description: String(description || ''),
        price: Math.max(0, Number(price || 0)),
        costPrice: Math.max(0, Number(costPrice || 0)),
        unit: String(unit || 'unit'),
        isAvailable: true,
      })
      .returning();

    res.status(201).json({ product: created });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Could not add product.' });
  }
});

app.delete('/api/workspace/:businessId/products/:productId', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const productId = Number(req.params.productId);
    await db.delete(products).where(and(eq(products.id, productId), eq(products.businessId, businessId)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Could not delete product.' });
  }
});

app.post('/api/workspace/:businessId/inventory', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { name, itemType, currentStock, minStock, unit, unitCost, expiryDate } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Item name is required.' });

    const stockNum = Math.max(0, Number(currentStock || 0));
    const [created] = await db
      .insert(inventory)
      .values({
        businessId,
        name: String(name).trim(),
        itemType: String(itemType || 'raw_material'),
        currentStock: stockNum,
        minStock: Math.max(0, Number(minStock || 10)),
        unit: String(unit || 'kg'),
        unitCost: Math.max(0, Number(unitCost || 0)),
        expiryDate: expiryDate ? String(expiryDate) : null,
      })
      .returning();

    await db.insert(inventoryMovements).values({
      businessId,
      inventoryId: created.id,
      changeAmount: stockNum,
      reason: 'Initial stock added',
      referenceType: 'manual',
    });

    res.status(201).json({ item: created });
  } catch (error) {
    console.error('Create inventory error:', error);
    res.status(500).json({ error: 'Could not add inventory item.' });
  }
});

app.patch('/api/workspace/:businessId/inventory/:inventoryId', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const inventoryId = Number(req.params.inventoryId);
    const { delta, reason } = req.body || {};
    const change = Number(delta || 0);

    const rows = await db
      .select()
      .from(inventory)
      .where(and(eq(inventory.id, inventoryId), eq(inventory.businessId, businessId)))
      .limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Inventory item not found.' });

    const nextStock = Math.max(0, rows[0].currentStock + change);
    const [updated] = await db
      .update(inventory)
      .set({ currentStock: nextStock, lastUpdated: new Date() })
      .where(eq(inventory.id, inventoryId))
      .returning();

    await db.insert(inventoryMovements).values({
      businessId,
      inventoryId,
      changeAmount: change,
      reason: String(reason || (change >= 0 ? 'Manual restock' : 'Stock usage')),
      referenceType: 'manual',
    });

    res.json({ item: updated });
  } catch (error) {
    console.error('Adjust inventory error:', error);
    res.status(500).json({ error: 'Could not update stock level.' });
  }
});

app.post('/api/workspace/:businessId/customers', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { name, phone, email, address, notes, pendingBalance } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Customer name is required.' });

    const [created] = await db
      .insert(customers)
      .values({
        businessId,
        name: String(name).trim(),
        phone: String(phone || ''),
        email: String(email || ''),
        address: String(address || ''),
        notes: String(notes || ''),
        totalSpent: 0,
        pendingBalance: Math.max(0, Number(pendingBalance || 0)),
      })
      .returning();

    res.status(201).json({ customer: created });
  } catch (error) {
    console.error('Create customer error:', error);
    res.status(500).json({ error: 'Could not add customer.' });
  }
});

app.post('/api/workspace/:businessId/suppliers', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { name, category, contactPhone, location, avgUnitPrice, leadTimeDays, productsSupplied } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Supplier name is required.' });

    const [created] = await db
      .insert(suppliers)
      .values({
        businessId,
        name: String(name).trim(),
        category: String(category || 'Materials'),
        contactPhone: String(contactPhone || ''),
        location: String(location || ''),
        avgUnitPrice: Math.max(0, Number(avgUnitPrice || 0)),
        leadTimeDays: Math.max(1, Number(leadTimeDays || 2)),
        productsSupplied: Array.isArray(productsSupplied)
          ? productsSupplied.map(String)
          : String(productsSupplied || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
        reliabilityScore: 90,
        isVerifiedDemo: req.business!.isDemo,
      })
      .returning();

    res.status(201).json({ supplier: created });
  } catch (error) {
    console.error('Create supplier error:', error);
    res.status(500).json({ error: 'Could not add supplier.' });
  }
});

app.post('/api/workspace/:businessId/expenses', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { category, description, amount, expenseDate } = req.body || {};
    const numAmount = Number(amount || 0);
    if (!String(description || '').trim() || numAmount <= 0) {
      return res.status(400).json({ error: 'Description and a positive amount are required.' });
    }

    const cleanDate = String(expenseDate || new Date().toISOString().slice(0, 10));
    const [created] = await db
      .insert(expenses)
      .values({
        businessId,
        category: String(category || 'other'),
        description: String(description).trim(),
        amount: numAmount,
        expenseDate: cleanDate,
      })
      .returning();

    await db.insert(transactions).values({
      businessId,
      type: 'expense',
      category: String(category || 'other'),
      amount: numAmount,
      description: String(description).trim(),
      referenceType: 'expense',
      referenceId: created.id,
      transactionDate: cleanDate,
    });

    await db.insert(auditLogs).values({
      businessId,
      userId: req.authUser?.id ?? null,
      actorType: 'owner',
      action: 'EXPENSE_RECORDED',
      entityType: 'expense',
      entityId: created.id,
      details: { category, amount: numAmount },
    });

    res.status(201).json({ expense: created });
  } catch (error) {
    console.error('Create expense error:', error);
    res.status(500).json({ error: 'Could not record expense.' });
  }
});

app.post('/api/workspace/:businessId/employees', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { name, role, phone, responsibility } = req.body || {};
    if (!String(name || '').trim()) return res.status(400).json({ error: 'Team member name is required.' });

    const [created] = await db
      .insert(employees)
      .values({
        businessId,
        name: String(name).trim(),
        role: String(role || 'Team Member'),
        phone: String(phone || ''),
        responsibility: String(responsibility || ''),
        assignedTasks: [],
        status: 'active',
      })
      .returning();

    res.status(201).json({ employee: created });
  } catch (error) {
    console.error('Create employee error:', error);
    res.status(500).json({ error: 'Could not add team member.' });
  }
});

app.post('/api/workspace/:businessId/sustainability', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { metricType, value, unit, note } = req.body || {};
    const numVal = Number(value || 0);
    if (numVal < 0) return res.status(400).json({ error: 'Value cannot be negative.' });

    const [created] = await db
      .insert(sustainabilityLogs)
      .values({
        businessId,
        metricType: String(metricType || 'packaging_waste'),
        value: numVal,
        unit: String(unit || 'kg'),
        note: String(note || ''),
        loggedDate: new Date().toISOString().slice(0, 10),
      })
      .returning();

    res.status(201).json({ log: created });
  } catch (error) {
    console.error('Create sustainability log error:', error);
    res.status(500).json({ error: 'Could not record sustainability log.' });
  }
});

// ========================
// MULTI-AGENT COMPANION & APPROVALS
// ========================
app.post('/api/workspace/:businessId/companion', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const { query, language } = req.body || {};
    const cleanQuery = String(query || '').trim();
    if (!cleanQuery) {
      return res.status(400).json({ error: 'Please ask a question or type an instruction.' });
    }
    const lang: SupportedLanguage = ['en', 'te', 'hi'].includes(language) ? language : 'en';
    const result = await runMultiAgentOrchestrator(businessId, cleanQuery, lang, req.authUser?.id);
    res.json(result);
  } catch (error) {
    console.error('Companion error:', error);
    res.status(500).json({ error: 'The Business Companion could not process your request right now.' });
  }
});

app.post('/api/workspace/:businessId/approvals/:approvalId/decide', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const approvalId = Number(req.params.approvalId);
    const { decision } = req.body || {};
    if (decision !== 'approved' && decision !== 'rejected') {
      return res.status(400).json({ error: 'Decision must be approved or rejected.' });
    }

    const rows = await db
      .select()
      .from(approvalRequests)
      .where(and(eq(approvalRequests.id, approvalId), eq(approvalRequests.businessId, businessId)))
      .limit(1);

    const requestRow = rows[0];
    if (!requestRow) return res.status(404).json({ error: 'Approval request not found.' });
    if (requestRow.status !== 'pending') {
      return res.status(400).json({ error: 'This suggestion has already been decided.' });
    }

    const [updated] = await db
      .update(approvalRequests)
      .set({
        status: decision,
        decidedBy: req.authUser?.id ?? null,
        decidedAt: new Date(),
      })
      .where(eq(approvalRequests.id, approvalId))
      .returning();

    if (decision === 'approved') {
      const payload = requestRow.payload as Record<string, any>;
      if (requestRow.actionType === 'purchase_request' || requestRow.actionType === 'stock_adjustment') {
        const invId = Number(payload.inventoryId || 0);
        const qty = Number(payload.quantity || 0);
        const totalCost = Number(payload.totalCost || 0);

        if (invId > 0 && qty !== 0) {
          const invRows = await db
            .select()
            .from(inventory)
            .where(and(eq(inventory.id, invId), eq(inventory.businessId, businessId)))
            .limit(1);
          if (invRows[0]) {
            await db
              .update(inventory)
              .set({ currentStock: Math.max(0, invRows[0].currentStock + qty), lastUpdated: new Date() })
              .where(eq(inventory.id, invRows[0].id));
            await db.insert(inventoryMovements).values({
              businessId,
              inventoryId: invRows[0].id,
              changeAmount: qty,
              reason: `Approved: ${requestRow.title}`,
              referenceType: 'approval',
              referenceId: approvalId,
            });
          }
        }

        if (totalCost > 0) {
          const today = new Date().toISOString().slice(0, 10);
          await db.insert(expenses).values({
            businessId,
            category: 'material',
            description: requestRow.title,
            amount: totalCost,
            expenseDate: today,
            supplierId: payload.supplierId ? Number(payload.supplierId) : null,
          });
          await db.insert(transactions).values({
            businessId,
            type: 'expense',
            category: 'material',
            amount: totalCost,
            description: requestRow.title,
            referenceType: 'approval',
            referenceId: approvalId,
            transactionDate: today,
          });
        }
      }
    }

    await db.insert(auditLogs).values({
      businessId,
      userId: req.authUser?.id ?? null,
      actorType: 'owner',
      action: decision === 'approved' ? 'APPROVAL_GRANTED' : 'APPROVAL_REJECTED',
      entityType: 'approval_request',
      entityId: approvalId,
      details: { title: requestRow.title, actionType: requestRow.actionType },
    });

    res.json({ approval: updated });
  } catch (error) {
    console.error('Approval decision error:', error);
    res.status(500).json({ error: 'Could not complete your approval decision.' });
  }
});

app.post('/api/workspace/:businessId/recommendations/:recId/dismiss', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const recId = Number(req.params.recId);
    await db
      .update(recommendations)
      .set({ isDismissed: true })
      .where(and(eq(recommendations.id, recId), eq(recommendations.businessId, businessId)));
    res.json({ dismissed: true });
  } catch (error) {
    console.error('Dismiss recommendation error:', error);
    res.status(500).json({ error: 'Could not dismiss insight.' });
  }
});

// ========================
// PREDICTIVE INTELLIGENCE & DIGITAL TWIN
// ========================
app.post('/api/workspace/:businessId/predictions/refresh', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const txRows = await db
      .select()
      .from(transactions)
      .where(eq(transactions.businessId, businessId))
      .orderBy(transactions.transactionDate);

    const byDate = new Map<string, number>();
    for (const tx of txRows) {
      if (tx.type === 'revenue' || tx.type === 'payment_received') {
        byDate.set(tx.transactionDate, (byDate.get(tx.transactionDate) || 0) + tx.amount);
      }
    }

    const sorted = Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-8);

    const historicalData = sorted.map(([date, val], idx) => ({
      label: `Period ${idx + 1} (${date.slice(5)})`,
      value: Math.round(val),
    }));

    const values = historicalData.map((h) => h.value);
    const n = values.length;
    const avg = n > 0 ? values.reduce((a, b) => a + b, 0) / n : 15000;
    let growthPerPeriod = 0;
    if (n >= 2) {
      growthPerPeriod = (values[n - 1] - values[0]) / (n - 1);
    }
    const clampedGrowth = Math.max(-avg * 0.15, Math.min(avg * 0.2, growthPerPeriod));

    const forecastData = [1, 2, 3, 4].map((step) => {
      const base = Math.max(0, Math.round((values[n - 1] || avg) + clampedGrowth * step));
      const band = Math.round(base * (0.06 + step * 0.025));
      return {
        label: `Forecast +${step}`,
        value: base,
        lower: Math.max(0, base - band),
        upper: base + band,
      };
    });

    const [created] = await db
      .insert(predictions)
      .values({
        businessId,
        metricType: 'revenue',
        title: 'Live Revenue & Cash-Flow Projection (Computed Estimate)',
        forecastPeriod: 'Next 4 Periods',
        historicalData,
        forecastData,
        assumptions: [
          n >= 2
            ? `Calculated from ${n} recorded revenue periods in your database.`
            : 'Limited history recorded so far — baseline uses current recorded orders.',
          'Assumes uninterrupted stock availability and normal seasonal demand.',
          'Confidence interval widens across periods +3 and +4.',
        ],
        confidenceNote:
          n >= 5
            ? 'Medium-High statistical confidence from multi-week ledger history.'
            : 'Preliminary estimate — confidence improves as more weekly records are added.',
        riskLevel: clampedGrowth < 0 ? 'elevated' : 'moderate',
      })
      .returning();

    res.json({ prediction: created });
  } catch (error) {
    console.error('Prediction refresh error:', error);
    res.status(500).json({ error: 'Could not generate updated forecast.' });
  }
});

app.post('/api/workspace/:businessId/simulate', requireBusinessAccess, async (req: AuthRequest, res) => {
  try {
    const businessId = req.business!.id;
    const {
      scenarioName,
      productionChangePct = 20,
      supplierCostChangePct = 0,
      priceChangePct = 0,
      demandMultiplierPct = 15,
      newProductMonthlyRev = 0,
    } = req.body || {};

    const [txRows, invRows] = await Promise.all([
      db.select().from(transactions).where(eq(transactions.businessId, businessId)),
      db.select().from(inventory).where(eq(inventory.businessId, businessId)),
    ]);

    const recordedRev = txRows
      .filter((t) => t.type === 'revenue' || t.type === 'payment_received')
      .reduce((s, t) => s + t.amount, 0);
    const recordedExp = txRows
      .filter((t) => t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);

    // Monthly baseline (using recorded values or conservative fallback if new empty business)
    const baselineRevenue = recordedRev > 0 ? Math.round(recordedRev / 2) : 60000;
    const baselineExpenses = recordedExp > 0 ? Math.round(recordedExp / 2) : 36000;
    const baselineProfit = baselineRevenue - baselineExpenses;

    const prodFactor = 1 + Number(productionChangePct) / 100;
    const demandFactor = 1 + Number(demandMultiplierPct) / 100;
    const priceFactor = 1 + Number(priceChangePct) / 100;
    const supplierFactor = 1 + Number(supplierCostChangePct) / 100;
    const extraProductRev = Math.max(0, Number(newProductMonthlyRev || 0));

    // Effective sales volume cannot exceed produced supply or market demand
    const effectiveVolumeFactor = Math.min(prodFactor, demandFactor * (priceFactor > 1.15 ? 0.92 : 1));
    const simulatedRevenue = Math.round(baselineRevenue * effectiveVolumeFactor * priceFactor + extraProductRev);

    // Variable material costs scale with production & supplier cost; fixed costs scale minimally
    const variableRatio = 0.62;
    const fixedCosts = baselineExpenses * (1 - variableRatio);
    const variableCosts = baselineExpenses * variableRatio * prodFactor * supplierFactor + extraProductRev * 0.52;
    const simulatedExpenses = Math.round(fixedCosts + variableCosts);
    const simulatedProfit = simulatedRevenue - simulatedExpenses;
    const profitDiff = simulatedProfit - baselineProfit;

    const lowStockCount = invRows.filter((i) => i.currentStock <= i.minStock).length;
    const risks: string[] = [];
    if (lowStockCount > 0 && Number(productionChangePct) > 0) {
      risks.push(`${lowStockCount} raw material(s) are already near/below minimum stock and must be replenished before scaling production.`);
    }
    if (Number(supplierCostChangePct) > 10) {
      risks.push(`A ${supplierCostChangePct}% supplier price rise compresses gross margin unless partially offset.`);
    }
    if (Number(productionChangePct) > Number(demandMultiplierPct) + 15) {
      risks.push('Increasing output faster than projected demand may create unsold perishable stock.');
    }
    if (risks.length === 0) {
      risks.push('Hypothetical simulation shows balanced capacity and demand alignment.');
    }

    const summary = `Hypothetical Simulation: Changing production by ${productionChangePct >= 0 ? '+' : ''}${productionChangePct}%, price by ${priceChangePct >= 0 ? '+' : ''}${priceChangePct}%, and supplier cost by ${supplierCostChangePct >= 0 ? '+' : ''}${supplierCostChangePct}% yields an estimated monthly net profit of ₹${simulatedProfit.toLocaleString('en-IN')} (${profitDiff >= 0 ? '+' : ''}₹${profitDiff.toLocaleString('en-IN')} vs baseline). Not a guaranteed outcome.`;

    const [saved] = await db
      .insert(simulations)
      .values({
        businessId,
        scenarioName: String(scenarioName || 'Custom Digital Twin Scenario'),
        parameters: {
          productionChangePct: Number(productionChangePct),
          supplierCostChangePct: Number(supplierCostChangePct),
          priceChangePct: Number(priceChangePct),
          demandMultiplierPct: Number(demandMultiplierPct),
          newProductMonthlyRev: extraProductRev,
        },
        baselineMetrics: {
          revenue: baselineRevenue,
          expenses: baselineExpenses,
          profit: baselineProfit,
        },
        simulatedMetrics: {
          revenue: simulatedRevenue,
          expenses: simulatedExpenses,
          profit: simulatedProfit,
          profitDiff,
        },
        risks,
        summary,
      })
      .returning();

    await db.insert(auditLogs).values({
      businessId,
      userId: req.authUser?.id ?? null,
      actorType: 'owner',
      action: 'DIGITAL_TWIN_SIMULATED',
      entityType: 'simulation',
      entityId: saved.id,
      details: { scenarioName: saved.scenarioName, profitDiff },
    });

    res.json({ simulation: saved });
  } catch (error) {
    console.error('Digital Twin simulation error:', error);
    res.status(500).json({ error: 'Could not run Digital Twin simulation.' });
  }
});

// ========================
// VITE / STATIC SERVING
// ========================
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const isHmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: isHmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(path.join(__dirname, 'dist'), {
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AABE 2036 server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

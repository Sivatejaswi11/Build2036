import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  users,
  businesses,
  businessSettings,
  products,
  suppliers,
  inventory,
  inventoryMovements,
  customers,
  orders,
  orderItems,
  employees,
  expenses,
  transactions,
  agents,
  agentExecutions,
  recommendations,
  approvalRequests,
  auditLogs,
  predictions,
  sustainabilityLogs,
} from '../db/schema.ts';
import { AGENT_DEFINITIONS } from './businessConfig.ts';

function isoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export async function getOrSeedAnnapurnaDemo(): Promise<number> {
  const existing = await db
    .select()
    .from(businesses)
    .where(eq(businesses.isDemo, true))
    .limit(1);

  if (existing[0]) {
    return existing[0].id;
  }

  return resetAnnapurnaDemo();
}

export async function resetAnnapurnaDemo(): Promise<number> {
  // Remove previous demo businesses to restore crisp initial state
  const oldDemos = await db.select().from(businesses).where(eq(businesses.isDemo, true));
  for (const demo of oldDemos) {
    await db.delete(businesses).where(eq(businesses.id, demo.id));
  }

  // Ensure demo owner record exists
  const demoUserRows = await db
    .insert(users)
    .values({
      uid: 'demo_annapurna_owner',
      email: 'demo@annapurnafoods.example',
      name: 'Annapurna Devi',
      role: 'owner',
      preferredLanguage: 'en',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { name: 'Annapurna Devi' },
    })
    .returning();
  const demoOwner = demoUserRows[0];

  const [biz] = await db
    .insert(businesses)
    .values({
      ownerId: demoOwner.id,
      name: 'Annapurna Foods',
      category: 'food_bakery',
      secondaryCategories: ['home_based', 'online'],
      location: 'Vijayawada, Andhra Pradesh',
      teamSize: '4-10',
      primaryOffering: 'Artisanal biscuits, festive hampers, saffron milk cakes, and millet cookies',
      primaryChallenge: 'Managing raw material shortages before festival surges and rising packaging costs',
      language: 'en',
      currency: 'INR',
      isDemo: true,
    })
    .returning();

  await db.insert(businessSettings).values({
    businessId: biz.id,
    activeModules: [
      'orders',
      'products',
      'inventory',
      'expiry_tracking',
      'finance',
      'customers',
      'suppliers',
      'team',
      'sustainability',
    ],
    recommendedModules: ['bulk_orders'],
    onboardingCompleted: true,
    advancedMode: false,
    sustainabilityEnabled: true,
    voiceEnabled: true,
  });

  // Products
  const insertedProducts = await db
    .insert(products)
    .values([
      {
        businessId: biz.id,
        name: 'Festive Bakery Gift Hamper',
        category: 'Gift Hampers',
        description: 'Assorted cardamom biscuits, millet cookies, and saffron rusks in an eco kraft box.',
        price: 680,
        costPrice: 365,
        unit: 'hamper',
        isAvailable: true,
        customAttributes: { shelfLife: '21 days', prepTime: '4 hrs' },
      },
      {
        businessId: biz.id,
        name: 'Cardamom Butter Biscuits',
        category: 'Signature Bakes',
        description: 'Hand-rolled Osmania-inspired biscuits with cultured butter and Malabar green cardamom.',
        price: 260,
        costPrice: 128,
        unit: '500g tin',
        isAvailable: true,
        customAttributes: { shelfLife: '30 days', batchYield: '24 tins' },
      },
      {
        businessId: biz.id,
        name: 'Saffron Milk Cake',
        category: 'Fresh Cakes',
        description: 'Slow-baked sponge soaked in saffron-infused reduced milk.',
        price: 480,
        costPrice: 245,
        unit: '1kg tray',
        isAvailable: true,
        customAttributes: { shelfLife: '4 days', storage: 'Chilled' },
      },
      {
        businessId: biz.id,
        name: 'Foxtail Millet Jaggery Cookies',
        category: 'Healthy Range',
        description: 'Refined-sugar-free cookies sweetened with organic palm jaggery.',
        price: 290,
        costPrice: 145,
        unit: '400g pack',
        isAvailable: true,
        customAttributes: { shelfLife: '25 days' },
      },
      {
        businessId: biz.id,
        name: 'Whole-Wheat Crisp Khari',
        category: 'Tea-Time',
        description: 'Flaky layered puff biscuits baked fresh every morning.',
        price: 160,
        costPrice: 78,
        unit: '300g pack',
        isAvailable: true,
        customAttributes: { shelfLife: '18 days' },
      },
    ])
    .returning();

  // Sample Suppliers (explicitly marked as demo sample suppliers)
  const insertedSuppliers = await db
    .insert(suppliers)
    .values([
      {
        businessId: biz.id,
        name: 'Guntur Dairy Cooperative (Sample Supplier)',
        category: 'Dairy & Fats',
        contactPhone: '+91 98480 11220',
        location: 'Guntur, AP',
        productsSupplied: ['Organic Cultured Butter', 'Fresh Cream & Milk'],
        avgUnitPrice: 495,
        leadTimeDays: 1,
        reliabilityScore: 96,
        isVerifiedDemo: true,
        notes: 'Sample cooperative supplier · Next-day refrigerated delivery, lowest bulk rate.',
      },
      {
        businessId: biz.id,
        name: 'Malnad Pure Dairy Traders (Sample Supplier)',
        category: 'Dairy & Fats',
        contactPhone: '+91 94401 33890',
        location: 'Hyderabad, TS',
        productsSupplied: ['Organic Cultured Butter', 'Ghee'],
        avgUnitPrice: 540,
        leadTimeDays: 2,
        reliabilityScore: 92,
        isVerifiedDemo: true,
        notes: 'Sample distributor · 2-day transit time.',
      },
      {
        businessId: biz.id,
        name: 'Sahyadri Spice & Flour Mills (Sample Supplier)',
        category: 'Grains & Spices',
        contactPhone: '+91 97012 77410',
        location: 'Eluru, AP',
        productsSupplied: ['Unbleached Wheat Flour', 'Green Cardamom Pods', 'Palm Jaggery'],
        avgUnitPrice: 68,
        leadTimeDays: 2,
        reliabilityScore: 94,
        isVerifiedDemo: true,
        notes: 'Sample mill supplier · Supports eco-jute sack returns.',
      },
      {
        businessId: biz.id,
        name: 'Prakriti Kraft Packaging (Sample Supplier)',
        category: 'Eco Packaging',
        contactPhone: '+91 91210 55420',
        location: 'Vijayawada, AP',
        productsSupplied: ['Kraft Gift Boxes', 'Compostable Pouches'],
        avgUnitPrice: 32,
        leadTimeDays: 2,
        reliabilityScore: 89,
        isVerifiedDemo: true,
        notes: 'Sample packaging vendor · Price increased 14% this month.',
      },
    ])
    .returning();

  // Inventory (Note: Organic Cultured Butter is CRITICALLY LOW at 4.5 kg vs min 15 kg!)
  const insertedInventory = await db
    .insert(inventory)
    .values([
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[0].id,
        name: 'Organic Cultured Butter',
        itemType: 'raw_material',
        currentStock: 4.5,
        minStock: 15,
        unit: 'kg',
        unitCost: 495,
        expiryDate: isoDateOffset(12),
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[2].id,
        name: 'Green Cardamom Pods',
        itemType: 'raw_material',
        currentStock: 1.4,
        minStock: 4,
        unit: 'kg',
        unitCost: 1450,
        expiryDate: isoDateOffset(150),
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[2].id,
        name: 'Unbleached Wheat Flour',
        itemType: 'raw_material',
        currentStock: 68,
        minStock: 30,
        unit: 'kg',
        unitCost: 52,
        expiryDate: isoDateOffset(45),
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[2].id,
        name: 'Organic Palm Jaggery',
        itemType: 'raw_material',
        currentStock: 26,
        minStock: 12,
        unit: 'kg',
        unitCost: 115,
        expiryDate: isoDateOffset(90),
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[3].id,
        name: 'Kraft Gift Boxes',
        itemType: 'packaging',
        currentStock: 48,
        minStock: 40,
        unit: 'pcs',
        unitCost: 32,
        expiryDate: null,
      },
      {
        businessId: biz.id,
        productId: insertedProducts[1].id,
        name: 'Cardamom Butter Biscuits (Ready Tins)',
        itemType: 'finished_good',
        currentStock: 18,
        minStock: 12,
        unit: 'tins',
        unitCost: 128,
        expiryDate: isoDateOffset(26),
      },
    ])
    .returning();

  await db.insert(inventoryMovements).values([
    {
      businessId: biz.id,
      inventoryId: insertedInventory[0].id,
      changeAmount: -11.5,
      reason: 'Used across 42 tins of Cardamom Butter Biscuits & Festive Hampers',
      referenceType: 'production',
    },
    {
      businessId: biz.id,
      inventoryId: insertedInventory[1].id,
      changeAmount: -2.2,
      reason: 'Weekly cardamom biscuit & saffron cake batching',
      referenceType: 'production',
    },
    {
      businessId: biz.id,
      inventoryId: insertedInventory[2].id,
      changeAmount: 50,
      reason: 'Restocked from Sahyadri Spice & Flour Mills',
      referenceType: 'purchase',
    },
  ]);

  // Customers
  const insertedCustomers = await db
    .insert(customers)
    .values([
      {
        businessId: biz.id,
        name: 'Lakshmi Events & Catering',
        phone: '+91 98491 22014',
        email: 'events@lakshmicatering.example',
        address: 'Benz Circle, Vijayawada',
        notes: 'Regular bulk buyer for wedding & festive gift hampers.',
        totalSpent: 44800,
        pendingBalance: 6800,
      },
      {
        businessId: biz.id,
        name: 'Deccan Coffee House',
        phone: '+91 90004 88123',
        email: 'orders@deccancoffee.example',
        address: 'MG Road, Vijayawada',
        notes: 'Orders biscuits and khari twice a week.',
        totalSpent: 28600,
        pendingBalance: 3200,
      },
      {
        businessId: biz.id,
        name: 'Meera Reddy',
        phone: '+91 99890 45112',
        email: 'meera.r@example.com',
        address: 'Patamata, Vijayawada',
        notes: 'Prefers millet jaggery cookies and low-sugar bakes.',
        totalSpent: 9400,
        pendingBalance: 0,
      },
      {
        businessId: biz.id,
        name: 'Amaravati Corporate Gifting',
        phone: '+91 94902 77811',
        email: 'procurement@amaravaticorp.example',
        address: 'Gannavaram Road, AP',
        notes: 'Seasonal corporate hamper inquiries.',
        totalSpent: 32400,
        pendingBalance: 5440,
      },
    ])
    .returning();

  // Orders (Today + Upcoming + Completed)
  const order1 = await db
    .insert(orders)
    .values({
      businessId: biz.id,
      customerId: insertedCustomers[0].id,
      customerName: insertedCustomers[0].name,
      status: 'pending',
      paymentStatus: 'pending',
      totalAmount: 13600,
      dueDate: isoDateOffset(1),
      deliveryStatus: 'scheduled',
      notes: '20 Festive Bakery Gift Hampers for engagement ceremony',
      customSpecs: { ribbonColor: 'Forest Green', cardMessage: 'Warm Wishes' },
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order1[0].id,
      productId: insertedProducts[0].id,
      productName: 'Festive Bakery Gift Hamper',
      quantity: 20,
      unitPrice: 680,
      subtotal: 13600,
    },
  ]);

  const order2 = await db
    .insert(orders)
    .values({
      businessId: biz.id,
      customerId: insertedCustomers[1].id,
      customerName: insertedCustomers[1].name,
      status: 'in_progress',
      paymentStatus: 'partial',
      totalAmount: 7600,
      dueDate: isoDateOffset(0),
      deliveryStatus: 'scheduled',
      notes: 'Weekly cafe counter refill: 20 biscuit tins + 15 khari packs',
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order2[0].id,
      productId: insertedProducts[1].id,
      productName: 'Cardamom Butter Biscuits',
      quantity: 20,
      unitPrice: 260,
      subtotal: 5200,
    },
    {
      orderId: order2[0].id,
      productId: insertedProducts[4].id,
      productName: 'Whole-Wheat Crisp Khari',
      quantity: 15,
      unitPrice: 160,
      subtotal: 2400,
    },
  ]);

  const order3 = await db
    .insert(orders)
    .values({
      businessId: biz.id,
      customerId: insertedCustomers[2].id,
      customerName: insertedCustomers[2].name,
      status: 'ready',
      paymentStatus: 'paid',
      totalAmount: 2030,
      dueDate: isoDateOffset(0),
      deliveryStatus: 'pickup',
      notes: 'Customer pickup at 5:30 PM today',
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order3[0].id,
      productId: insertedProducts[3].id,
      productName: 'Foxtail Millet Jaggery Cookies',
      quantity: 7,
      unitPrice: 290,
      subtotal: 2030,
    },
  ]);

  const order4 = await db
    .insert(orders)
    .values({
      businessId: biz.id,
      customerId: insertedCustomers[3].id,
      customerName: insertedCustomers[3].name,
      status: 'delivered',
      paymentStatus: 'paid',
      totalAmount: 27200,
      dueDate: isoDateOffset(-3),
      deliveryStatus: 'delivered',
      notes: 'Diwali corporate batch — 40 hampers delivered on time',
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order4[0].id,
      productId: insertedProducts[0].id,
      productName: 'Festive Bakery Gift Hamper',
      quantity: 40,
      unitPrice: 680,
      subtotal: 27200,
    },
  ]);

  // Employees
  await db.insert(employees).values([
    {
      businessId: biz.id,
      name: 'Ramesh Nair',
      role: 'Head Baker',
      phone: '+91 98482 31090',
      responsibility: 'Morning dough prep, oven scheduling, quality checks',
      assignedTasks: ['Bake 20 tins Cardamom Biscuits for Deccan Coffee', 'Check oven temperature calibration'],
      status: 'active',
    },
    {
      businessId: biz.id,
      name: 'Kavitha Devi',
      role: 'Packaging & Hygiene Lead',
      phone: '+91 96521 44019',
      responsibility: 'Gift hamper assembly, batch expiry labeling, eco-box tracking',
      assignedTasks: ['Assemble 20 Festive Hampers for Lakshmi Events', 'Label today millet cookie batch'],
      status: 'active',
    },
    {
      businessId: biz.id,
      name: 'Suresh Kumar',
      role: 'Local Delivery Coordinator',
      phone: '+91 93910 88211',
      responsibility: 'Vijayawada route deliveries and COD payment collection',
      assignedTasks: ['Deliver Deccan Coffee afternoon batch'],
      status: 'active',
    },
  ]);

  // Expenses (Note: packaging expense jumped noticeably this month!)
  await db.insert(expenses).values([
    {
      businessId: biz.id,
      category: 'material',
      description: 'Organic Butter & Cream (Previous Batch)',
      amount: 14850,
      expenseDate: isoDateOffset(-14),
      supplierId: insertedSuppliers[0].id,
    },
    {
      businessId: biz.id,
      category: 'material',
      description: 'Wheat Flour & Jaggery Bulk Sack Delivery',
      amount: 9600,
      expenseDate: isoDateOffset(-9),
      supplierId: insertedSuppliers[2].id,
    },
    {
      businessId: biz.id,
      category: 'packaging',
      description: 'Kraft Gift Boxes & Compostable Pouches (+14% price hike)',
      amount: 8400,
      expenseDate: isoDateOffset(-4),
      supplierId: insertedSuppliers[3].id,
    },
    {
      businessId: biz.id,
      category: 'labour',
      description: 'Weekly Bakery & Packaging Team Wages',
      amount: 16500,
      expenseDate: isoDateOffset(-3),
    },
    {
      businessId: biz.id,
      category: 'delivery',
      description: 'Local Electric Auto Dispatch & Fuel',
      amount: 2450,
      expenseDate: isoDateOffset(-2),
    },
    {
      businessId: biz.id,
      category: 'utilities',
      description: 'Bakery Ovens & Cold Storage Electricity',
      amount: 4200,
      expenseDate: isoDateOffset(-1),
    },
  ]);

  // Historical weekly transactions (8 weeks) for real chart & forecast calculations
  const weeklySeries = [
    { offset: -56, rev: 34200, exp: 21800, desc: 'Week 1 Sales & Baking Ops' },
    { offset: -49, rev: 36800, exp: 22400, desc: 'Week 2 Sales & Baking Ops' },
    { offset: -42, rev: 39100, exp: 23100, desc: 'Week 3 Sales & Baking Ops' },
    { offset: -35, rev: 41500, exp: 24900, desc: 'Week 4 Sales & Baking Ops' },
    { offset: -28, rev: 44800, exp: 25600, desc: 'Week 5 Sales & Baking Ops' },
    { offset: -21, rev: 48200, exp: 27100, desc: 'Week 6 Sales & Baking Ops' },
    { offset: -14, rev: 51900, exp: 28900, desc: 'Week 7 Sales & Baking Ops' },
    { offset: -7, rev: 56400, exp: 31200, desc: 'Week 8 Sales & Packaging Increase' },
  ];

  const txRows: Array<{
    businessId: number;
    type: string;
    category: string;
    amount: number;
    description: string;
    referenceType: string;
    transactionDate: string;
  }> = [];

  for (const w of weeklySeries) {
    txRows.push({
      businessId: biz.id,
      type: 'revenue',
      category: 'sales',
      amount: w.rev,
      description: w.desc,
      referenceType: 'weekly_summary',
      transactionDate: isoDateOffset(w.offset),
    });
    txRows.push({
      businessId: biz.id,
      type: 'expense',
      category: 'operations',
      amount: w.exp,
      description: `Operating costs — ${w.desc}`,
      referenceType: 'weekly_summary',
      transactionDate: isoDateOffset(w.offset),
    });
  }
  await db.insert(transactions).values(txRows);

  // Sustainability Logs
  await db.insert(sustainabilityLogs).values([
    {
      businessId: biz.id,
      metricType: 'packaging_waste',
      value: 3.2,
      unit: 'kg',
      note: 'Switched 85% of biscuit trays to unbleached kraft paper',
      loggedDate: isoDateOffset(-5),
    },
    {
      businessId: biz.id,
      metricType: 'material_waste',
      value: 1.8,
      unit: 'kg',
      note: 'Trimmed biscuit crumbs repurposed into cake bases',
      loggedDate: isoDateOffset(-2),
    },
    {
      businessId: biz.id,
      metricType: 'energy',
      value: 142,
      unit: 'kWh',
      note: 'Consolidated morning oven batches to reduce preheat cycles',
      loggedDate: isoDateOffset(-1),
    },
  ]);

  // Seed all 8 AI Agents
  await db.insert(agents).values(
    AGENT_DEFINITIONS.map((def) => ({
      businessId: biz.id,
      agentKey: def.agentKey,
      name: def.name,
      responsibility: def.responsibility,
      status: def.agentKey === 'orchestrator' || def.agentKey === 'inventory' ? 'waiting_approval' : 'idle',
    }))
  );

  // Seed initial coordinated agent execution trace (The Annapurna Butter Shortage Detection!)
  const initialOrchId = 'orch-annapurna-demo-01';
  await db.insert(agentExecutions).values([
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'inventory',
      taskReceived: 'Audit critical baking ingredients against 7-day order pipeline.',
      dataAnalyzed: ['Organic Cultured Butter: 4.5 kg left (min 15 kg)', 'Green Cardamom Pods: 1.4 kg left (min 4 kg)'],
      findings: 'Organic Cultured Butter will run out in 2 days based on current biscuit & hamper orders.',
      connectionNote: 'Passed shortage quantity (25 kg needed) to Prediction & Supplier Agents.',
      confidence: 0.96,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'prediction',
      taskReceived: 'Estimate next 14 days ingredient demand from pending and seasonal orders.',
      dataAnalyzed: ['8-week revenue growth (+9.2% weekly avg)', '20 Festive Hampers + 20 Biscuit Tins due in 48h'],
      findings: 'Demand for butter biscuits and hampers is trending 18% higher this fortnight; 25 kg butter covers 10 days safely.',
      connectionNote: 'Confirmed 25 kg order size avoids both stockout and cold-storage spoilage.',
      confidence: 0.89,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'supplier',
      taskReceived: 'Compare sample dairy suppliers for 25 kg Organic Cultured Butter.',
      dataAnalyzed: ['Guntur Dairy Cooperative: ₹495/kg, 1-day lead time', 'Malnad Pure Dairy: ₹540/kg, 2-day lead time'],
      findings: 'Guntur Dairy Cooperative saves ₹1,125 vs Malnad Dairy and delivers tomorrow morning.',
      connectionNote: 'Sent ₹12,375 purchase quote to Finance Agent for cash check.',
      confidence: 0.93,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'finance',
      taskReceived: 'Verify available cash margin and check recent expense shifts.',
      dataAnalyzed: ['8-week net surplus: ₹1,28,000', 'Pending customer receivables: ₹15,440', 'Packaging cost up 14%'],
      findings: 'Cash flow comfortably covers ₹12,375 butter restock. Flagged 14% packaging cost rise for owner attention.',
      connectionNote: 'Cleared budget for Decision Orchestrator approval draft.',
      confidence: 0.94,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'orchestrator',
      taskReceived: 'Combine findings into a safe, single owner approval request.',
      dataAnalyzed: ['Inventory alert', 'Prediction demand (25 kg)', 'Supplier quote (₹12,375)', 'Finance clearance'],
      findings: 'Prepared a 25 kg Organic Cultured Butter purchase request with Guntur Dairy Cooperative (Demo). Waiting for owner decision.',
      connectionNote: 'Awaiting explicit owner approval before updating stock or ledger.',
      confidence: 0.95,
      mode: 'rule_based',
      status: 'waiting_approval',
    },
  ]);

  // Proactive Insights ("What We Noticed")
  await db.insert(recommendations).values([
    {
      businessId: biz.id,
      agentKey: 'inventory',
      title: 'Organic Cultured Butter will run out in ~2 days',
      summary: 'Only 4.5 kg remains (below your 15 kg safe level) while 20 hampers and 20 biscuit tins are due.',
      whyItMatters: 'Restocking today protects ₹21,200 in scheduled orders this week.',
      impactEstimate: 'Protects ₹21,200 revenue',
      category: 'stock_alert',
    },
    {
      businessId: biz.id,
      agentKey: 'finance',
      title: 'Your packaging expenses increased by 14% this month',
      summary: 'Kraft gift boxes rose from ₹28 to ₹32 per box at your current vendor.',
      whyItMatters: 'At 150 hampers/month, this trims ₹600 from monthly profit unless bundled.',
      impactEstimate: 'Save ₹600–₹1,400/mo via bulk pack',
      category: 'cost_alert',
    },
    {
      businessId: biz.id,
      agentKey: 'operations',
      title: 'Three customer orders need attention within 24 hours',
      summary: 'Deccan Coffee House (today), Meera Reddy pickup (5:30 PM), and Lakshmi Events (tomorrow).',
      whyItMatters: 'Assigning baking and packing slots early keeps delivery reliability above 95%.',
      impactEstimate: '₹23,230 active order value',
      category: 'operations',
    },
  ]);

  // Pending Approval Request (Step 6-8 of Signature Demo!)
  await db.insert(approvalRequests).values([
    {
      businessId: biz.id,
      agentKey: 'supplier',
      actionType: 'purchase_request',
      title: 'Order 25 kg Organic Cultured Butter from Guntur Dairy Cooperative (Sample)',
      suggestedAction: 'Prepare a demo purchase order for 25 kg Organic Cultured Butter at ₹495/kg (Total: ₹12,375) with next-day delivery.',
      whyItMatters: 'Your butter stock is down to 4.5 kg. Tomorrow’s Lakshmi Events & Deccan Coffee orders require ~9 kg.',
      whatWillChange: 'Adds +25 kg to Cultured Butter stock, logs ₹12,375 in material expenses, and records an inventory movement in this demo.',
      payload: {
        inventoryId: insertedInventory[0].id,
        inventoryName: 'Organic Cultured Butter',
        quantity: 25,
        unitCost: 495,
        totalCost: 12375,
        supplierId: insertedSuppliers[0].id,
        supplierName: 'Guntur Dairy Cooperative (Sample Supplier)',
      },
      status: 'pending',
    },
    {
      businessId: biz.id,
      agentKey: 'customer',
      actionType: 'payment_reminder',
      title: 'Send gentle payment reminder to Lakshmi Events & Catering',
      suggestedAction: 'Draft a polite WhatsApp-style invoice summary for ₹6,800 pending balance from last month’s order.',
      whyItMatters: 'Collecting pending customer dues covers over half of your next butter restock automatically.',
      whatWillChange: 'Prepares a ready-to-send message draft and logs the reminder in your Customer activity history (no external SMS is sent automatically).',
      payload: {
        customerId: insertedCustomers[0].id,
        customerName: 'Lakshmi Events & Catering',
        amountDue: 6800,
        draftMessage: 'Namaste Lakshmi ji, sharing a gentle reminder for ₹6,800 balance on your recent festive hamper batch from Annapurna Foods. Thank you for your continued support!',
      },
      status: 'pending',
    },
  ]);

  // Seed Predictions
  await db.insert(predictions).values([
    {
      businessId: biz.id,
      metricType: 'revenue',
      title: '4-Week Revenue Forecast (Demo Estimate)',
      forecastPeriod: 'Next 4 Weeks',
      historicalData: [
        { label: 'Wk -6', value: 39100 },
        { label: 'Wk -5', value: 41500 },
        { label: 'Wk -4', value: 44800 },
        { label: 'Wk -3', value: 48200 },
        { label: 'Wk -2', value: 51900 },
        { label: 'Wk -1', value: 56400 },
      ],
      forecastData: [
        { label: 'Wk +1', value: 59800, lower: 55200, upper: 64100 },
        { label: 'Wk +2', value: 63400, lower: 57900, upper: 68900 },
        { label: 'Wk +3', value: 67200, lower: 60400, upper: 74000 },
        { label: 'Wk +4', value: 71100, lower: 63000, upper: 79200 },
      ],
      assumptions: [
        'Linear weighted trend from past 8 weeks of recorded sales (+8.2% avg weekly growth).',
        'Assumes raw butter and cardamom stock are replenished before next batch.',
        'Estimated range widens over Weeks 3–4 to reflect festive order variability.',
      ],
      confidenceNote: 'Medium-High confidence (based on 8 weeks of historical sample sales; wider band for weeks 3–4).',
      riskLevel: 'moderate',
    },
  ]);

  await db.insert(auditLogs).values({
    businessId: biz.id,
    userId: demoOwner.id,
    actorType: 'system',
    action: 'DEMO_WORKSPACE_INITIALIZED',
    entityType: 'business',
    entityId: biz.id,
    details: { name: 'Annapurna Foods', scenario: 'Butter Shortage & Digital Twin Demo' },
  });

  return biz.id;
}

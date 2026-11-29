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

  if (existing[0] && existing[0].name === 'Chervish') {
    return existing[0].id;
  }

  return resetAnnapurnaDemo();
}

export async function resetAnnapurnaDemo(): Promise<number> {
  // Remove previous demo businesses to restore crisp Chervish initial state
  const oldDemos = await db.select().from(businesses).where(eq(businesses.isDemo, true));
  for (const demo of oldDemos) {
    await db.delete(businesses).where(eq(businesses.id, demo.id));
  }

  // Ensure demo owner record exists
  const demoUserRows = await db
    .insert(users)
    .values({
      uid: 'demo_chervish_owner',
      email: 'demo@chervish.example',
      name: 'Chervish Founder',
      role: 'owner',
      preferredLanguage: 'en',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { name: 'Chervish Founder' },
    })
    .returning();
  const demoOwner = demoUserRows[0];

  const [biz] = await db
    .insert(businesses)
    .values({
      ownerId: demoOwner.id,
      name: 'Chervish',
      category: 'handicrafts',
      secondaryCategories: ['home_based', 'online'],
      location: 'Hyderabad & Vijayawada, India',
      teamSize: '2-6',
      primaryOffering:
        'Handmade customized gift hampers curated for weddings, birthdays, anniversaries, baby showers, and festive occasions',
      primaryChallenge:
        'Tracking custom occasion notes, rigid box stock, and rush deadlines without last-minute packaging shortages',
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

  // Chervish Handmade Customized Gift Hamper Products
  const insertedProducts = await db
    .insert(products)
    .values([
      {
        businessId: biz.id,
        name: 'Wedding & Engagement Trousseau Hamper',
        category: 'Wedding Hampers',
        description:
          'Rigid keepsake box tied with coral satin ribbon, hand-poured soy candle, brass diya, dry fruits & calligraphed couple card.',
        price: 1850,
        costPrice: 980,
        unit: 'hamper',
        isAvailable: true,
        customAttributes: { occasion: 'Wedding / Engagement', prepTime: '1 day' },
      },
      {
        businessId: biz.id,
        name: 'Birthday Celebration Custom Box',
        category: 'Birthday Hampers',
        description:
          'Personalized rigid gift box with polaroid memory prints, scented wax tablet, gourmet treats & custom name tag.',
        price: 1150,
        costPrice: 590,
        unit: 'hamper',
        isAvailable: true,
        customAttributes: { occasion: 'Birthday', personalization: 'Name & Photo' },
      },
      {
        businessId: biz.id,
        name: 'Anniversary Keepsake Hamper',
        category: 'Anniversary Hampers',
        description:
          'Curated floral keepsake box featuring pressed dried bouquet, custom quote frame, jar candle & artisan delights.',
        price: 1450,
        costPrice: 760,
        unit: 'hamper',
        isAvailable: true,
        customAttributes: { occasion: 'Anniversary', theme: 'Ivory & Rose Gold' },
      },
      {
        businessId: biz.id,
        name: 'Baby Shower Blessing Basket',
        category: 'Milestone Hampers',
        description:
          'Handwoven cane basket with organic cotton wrap, handmade crochet keepsake, pastel ribbons & blessing card.',
        price: 1320,
        costPrice: 690,
        unit: 'basket',
        isAvailable: true,
        customAttributes: { occasion: 'Baby Shower / Naming' },
      },
      {
        businessId: biz.id,
        name: 'Corporate & Festive Appreciation Hamper',
        category: 'Corporate & Festive',
        description:
          'Luxury eco-kraft magnetic box with brass coaster set, herbal infusion jar, artisan cookies & custom occasion sleeve.',
        price: 950,
        costPrice: 490,
        unit: 'hamper',
        isAvailable: true,
        customAttributes: { occasion: 'Corporate / Festive' },
      },
    ])
    .returning();

  // Sample Local Craft & Packaging Suppliers
  const insertedSuppliers = await db
    .insert(suppliers)
    .values([
      {
        businessId: biz.id,
        name: 'Deccan Artisan Box & Print Studio (Sample Supplier)',
        category: 'Gift Boxes & Print',
        contactPhone: '+91 98480 22410',
        location: 'Hyderabad, TS',
        productsSupplied: ['Luxury Rigid Magnetic Gift Boxes', 'Custom Calligraphed Occasion Cards'],
        avgUnitPrice: 115,
        leadTimeDays: 1,
        reliabilityScore: 98,
        isVerifiedDemo: true,
        notes: 'Same-day/next-day dispatch for custom ivory & forest-green rigid boxes.',
      },
      {
        businessId: biz.id,
        name: 'Secunderabad Packaging Wholesalers (Sample Supplier)',
        category: 'Gift Boxes & Print',
        contactPhone: '+91 94401 66780',
        location: 'Secunderabad, TS',
        productsSupplied: ['Luxury Rigid Magnetic Gift Boxes'],
        avgUnitPrice: 135,
        leadTimeDays: 2,
        reliabilityScore: 91,
        isVerifiedDemo: true,
        notes: 'Alternate rigid box vendor · Higher per-box cost and 2-day delivery.',
      },
      {
        businessId: biz.id,
        name: 'Kalamkari Ribbon & Dried Floral Guild (Sample Supplier)',
        category: 'Ribbons & Florals',
        contactPhone: '+91 97012 88320',
        location: 'Vijayawada, AP',
        productsSupplied: ['Pressed Dried Flowers & Satin Ribbons', 'Organic Cane Weaving Baskets'],
        avgUnitPrice: 65,
        leadTimeDays: 1,
        reliabilityScore: 96,
        isVerifiedDemo: true,
        notes: 'Hand-dyed coral, peach, and sage satin ribbons with dried baby-breath florals.',
      },
      {
        businessId: biz.id,
        name: 'Nirmal Brass & Soy Candle Artisans (Sample Supplier)',
        category: 'Handmade Keepsakes',
        contactPhone: '+91 91210 44910',
        location: 'Warangal, TS',
        productsSupplied: ['Hand-Poured Soy Wax Candles', 'Brass Mini Diyas & Coaster Sets'],
        avgUnitPrice: 140,
        leadTimeDays: 2,
        reliabilityScore: 95,
        isVerifiedDemo: true,
        notes: 'Small-batch sandalwood & lavender soy candles + handcrafted brass keepsakes.',
      },
    ])
    .returning();

  // Inventory (Luxury Rigid Magnetic Gift Boxes is CRITICALLY LOW at 12 pcs vs min 30 pcs!)
  const insertedInventory = await db
    .insert(inventory)
    .values([
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[0].id,
        name: 'Luxury Rigid Magnetic Gift Boxes',
        itemType: 'packaging',
        currentStock: 12,
        minStock: 30,
        unit: 'pcs',
        unitCost: 115,
        expiryDate: null,
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[2].id,
        name: 'Pressed Dried Flowers & Satin Ribbons',
        itemType: 'raw_material',
        currentStock: 18,
        minStock: 25,
        unit: 'sets',
        unitCost: 65,
        expiryDate: isoDateOffset(180),
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[3].id,
        name: 'Hand-Poured Soy Wax Candles',
        itemType: 'raw_material',
        currentStock: 42,
        minStock: 18,
        unit: 'pcs',
        unitCost: 140,
        expiryDate: isoDateOffset(240),
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[3].id,
        name: 'Brass Mini Diyas & Coaster Sets',
        itemType: 'raw_material',
        currentStock: 36,
        minStock: 15,
        unit: 'sets',
        unitCost: 155,
        expiryDate: null,
      },
      {
        businessId: biz.id,
        supplierId: insertedSuppliers[0].id,
        name: 'Custom Calligraphed Occasion Cards',
        itemType: 'packaging',
        currentStock: 64,
        minStock: 25,
        unit: 'pcs',
        unitCost: 24,
        expiryDate: null,
      },
      {
        businessId: biz.id,
        productId: insertedProducts[0].id,
        name: 'Wedding Trousseau Hampers (Pre-packed Shells)',
        itemType: 'finished_good',
        currentStock: 6,
        minStock: 4,
        unit: 'hampers',
        unitCost: 980,
        expiryDate: null,
      },
    ])
    .returning();

  await db.insert(inventoryMovements).values([
    {
      businessId: biz.id,
      inventoryId: insertedInventory[0].id,
      changeAmount: -25,
      reason: 'Packed 25 Corporate & Festive Appreciation Hampers for TechNova HR',
      referenceType: 'production',
    },
    {
      businessId: biz.id,
      inventoryId: insertedInventory[1].id,
      changeAmount: -14,
      reason: 'Custom coral ribbon & dried floral styling for milestone orders',
      referenceType: 'production',
    },
    {
      businessId: biz.id,
      inventoryId: insertedInventory[2].id,
      changeAmount: 30,
      reason: 'Restocked sandalwood & rose soy candles from Nirmal Artisans',
      referenceType: 'purchase',
    },
  ]);

  // Customers
  const insertedCustomers = await db
    .insert(customers)
    .values([
      {
        businessId: biz.id,
        name: 'Ananya & Karthik Wedding Events',
        phone: '+91 98491 55210',
        email: 'ananya.karthik@example.com',
        address: 'Jubilee Hills, Hyderabad',
        notes: 'Engagement & wedding return hampers — prefers ivory & coral satin theme.',
        totalSpent: 54000,
        pendingBalance: 9200,
      },
      {
        businessId: biz.id,
        name: 'Meera Birthday Celebrations',
        phone: '+91 90004 33190',
        email: 'meera.celebrations@example.com',
        address: 'Benz Circle, Vijayawada',
        notes: 'Orders customized birthday & return-gift boxes with custom photo polaroids.',
        totalSpent: 24800,
        pendingBalance: 3400,
      },
      {
        businessId: biz.id,
        name: 'Rohan Sharma',
        phone: '+91 99890 11882',
        email: 'rohan.sharma@example.com',
        address: 'Banjara Hills, Hyderabad',
        notes: 'Anniversary surprise hampers with hand-calligraphed notes.',
        totalSpent: 11600,
        pendingBalance: 0,
      },
      {
        businessId: biz.id,
        name: 'TechNova Corporate Gifting',
        phone: '+91 94902 99210',
        email: 'hr@technova.example',
        address: 'HITEC City, Hyderabad',
        notes: 'Quarterly employee milestone & festive gifting partner.',
        totalSpent: 48500,
        pendingBalance: 5400,
      },
    ])
    .returning();

  // Occasion-based Orders
  const order1 = await db
    .insert(orders)
    .values({
      businessId: biz.id,
      customerId: insertedCustomers[0].id,
      customerName: insertedCustomers[0].name,
      status: 'pending',
      paymentStatus: 'partial',
      totalAmount: 37000,
      dueDate: isoDateOffset(1),
      deliveryStatus: 'scheduled',
      notes: '20 Engagement Trousseau Hampers — custom couple monogram tags & coral ribbons',
      customSpecs: { occasion: 'Engagement', ribbon: 'Coral Satin', cardText: 'Ananya & Karthik' },
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order1[0].id,
      productId: insertedProducts[0].id,
      productName: 'Wedding & Engagement Trousseau Hamper',
      quantity: 20,
      unitPrice: 1850,
      subtotal: 37000,
    },
  ]);

  const order2 = await db
    .insert(orders)
    .values({
      businessId: biz.id,
      customerId: insertedCustomers[1].id,
      customerName: insertedCustomers[1].name,
      status: 'in_progress',
      paymentStatus: 'pending',
      totalAmount: 13800,
      dueDate: isoDateOffset(0),
      deliveryStatus: 'scheduled',
      notes: '12 Birthday Celebration Custom Boxes — pastel theme with photo polaroids',
      customSpecs: { occasion: '25th Birthday', theme: 'Pastel Peach & Lavender' },
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order2[0].id,
      productId: insertedProducts[1].id,
      productName: 'Birthday Celebration Custom Box',
      quantity: 12,
      unitPrice: 1150,
      subtotal: 13800,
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
      totalAmount: 5800,
      dueDate: isoDateOffset(0),
      deliveryStatus: 'pickup',
      notes: '4 Anniversary Keepsake Hampers — ready for evening pickup',
      customSpecs: { occasion: 'Anniversary', quoteFrame: 'Always & Forever' },
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order3[0].id,
      productId: insertedProducts[2].id,
      productName: 'Anniversary Keepsake Hamper',
      quantity: 4,
      unitPrice: 1450,
      subtotal: 5800,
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
      totalAmount: 23750,
      dueDate: isoDateOffset(-3),
      deliveryStatus: 'delivered',
      notes: '25 Corporate & Festive Appreciation Hampers delivered on schedule',
    })
    .returning();

  await db.insert(orderItems).values([
    {
      orderId: order4[0].id,
      productId: insertedProducts[4].id,
      productName: 'Corporate & Festive Appreciation Hamper',
      quantity: 25,
      unitPrice: 950,
      subtotal: 23750,
    },
  ]);

  // Team
  await db.insert(employees).values([
    {
      businessId: biz.id,
      name: 'DivyaSri Reddy',
      role: 'Hamper Stylist & Calligraphy Lead',
      phone: '+91 98482 41200',
      responsibility: 'Custom occasion color themes, handwritten calligraphy tags, floral arrangement',
      assignedTasks: ['Style 20 Ananya & Karthik Engagement Hampers', 'Write custom birthday cards'],
      status: 'active',
    },
    {
      businessId: biz.id,
      name: 'Harish Varma',
      role: 'Packaging & Quality Coordinator',
      phone: '+91 96521 77410',
      responsibility: 'Rigid box assembly, bubble-free eco crating, dispatch verification',
      assignedTasks: ['Prepare 12 Birthday Custom Boxes for Meera', 'Audit rigid box inventory'],
      status: 'active',
    },
    {
      businessId: biz.id,
      name: 'Kiran Kumar',
      role: 'Hand-Delivery Specialist',
      phone: '+91 93910 55890',
      responsibility: 'Fragile hamper hand-delivery & venue setup coordination',
      assignedTasks: ['Deliver Meera birthday batch this evening'],
      status: 'active',
    },
  ]);

  // Expenses
  await db.insert(expenses).values([
    {
      businessId: biz.id,
      category: 'packaging',
      description: 'Rigid Magnetic Gift Boxes & Calligraphy Stock',
      amount: 11200,
      expenseDate: isoDateOffset(-12),
       supplierId: insertedSuppliers[0].id,
    },
    {
      businessId: biz.id,
      category: 'material',
      description: 'Soy Wax Candles, Brass Diyas & Dried Florals',
      amount: 14600,
      expenseDate: isoDateOffset(-8),
      supplierId: insertedSuppliers[3].id,
    },
    {
      businessId: biz.id,
      category: 'material',
      description: 'Satin Ribbons & Pressed Floral Sets (+12% seasonal rush fee)',
      amount: 6400,
      expenseDate: isoDateOffset(-4),
      supplierId: insertedSuppliers[2].id,
    },
    {
      businessId: biz.id,
      category: 'labour',
      description: 'Artisan Assembly & Calligraphy Team Stipend',
      amount: 14500,
      expenseDate: isoDateOffset(-3),
    },
    {
      businessId: biz.id,
      category: 'delivery',
      description: 'Dedicated Fragile Hamper Van & Venue Dispatch',
      amount: 2800,
      expenseDate: isoDateOffset(-2),
    },
  ]);

  // Historical 8-week revenue & expense trend
  const weeklySeries = [
    { offset: -56, rev: 28500, exp: 16200, desc: 'Week 1 Birthday & Milestone Hampers' },
    { offset: -49, rev: 32400, exp: 18100, desc: 'Week 2 Custom Occasion Hampers' },
    { offset: -42, rev: 36800, exp: 19800, desc: 'Week 3 Baby Shower & Return Gifts' },
    { offset: -35, rev: 41200, exp: 21900, desc: 'Week 4 Engagement Trousseau Orders' },
    { offset: -28, rev: 46500, exp: 24200, desc: 'Week 5 Wedding Season Pre-bookings' },
    { offset: -21, rev: 51800, exp: 26500, desc: 'Week 6 Corporate & Anniversary Boxes' },
    { offset: -14, rev: 57400, exp: 28900, desc: 'Week 7 Festive Custom Hampers' },
    { offset: -7, rev: 63200, exp: 31400, desc: 'Week 8 Engagement & Birthday Surge' },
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
      description: `Studio costs — ${w.desc}`,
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
      value: 110,
      unit: 'hampers',
      note: 'Replaced plastic shrink-wrap with reusable keepsake boxes & shredded kraft',
      loggedDate: isoDateOffset(-4),
    },
    {
      businessId: biz.id,
      metricType: 'material_waste',
      value: 2.4,
      unit: 'kg',
      note: 'Upcycled satin ribbon offcuts into mini gift tags and favor bows',
      loggedDate: isoDateOffset(-2),
    },
  ]);

  // All 8 AI Agents
  await db.insert(agents).values(
    AGENT_DEFINITIONS.map((def) => ({
      businessId: biz.id,
      agentKey: def.agentKey,
      name: def.name,
      responsibility: def.responsibility,
      status: def.agentKey === 'orchestrator' || def.agentKey === 'inventory' ? 'waiting_approval' : 'idle',
    }))
  );

  // Initial Chervish Multi-Agent Orchestration Trace
  const initialOrchId = 'orch-chervish-demo-01';
  await db.insert(agentExecutions).values([
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'inventory',
      taskReceived: 'Audit custom gift box and ribbon stock against upcoming occasion orders.',
      dataAnalyzed: [
        'Luxury Rigid Magnetic Gift Boxes: 12 pcs left (min 30 pcs)',
        'Pressed Dried Flowers & Satin Ribbons: 18 sets left (min 25 sets)',
      ],
      findings:
        'Only 12 Rigid Magnetic Gift Boxes remain, while 20 Engagement Hampers + 12 Birthday Boxes (32 total) are due within 48 hours.',
      connectionNote: 'Passed 40-box restock requirement to Prediction & Supplier Agents.',
      confidence: 0.97,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'prediction',
      taskReceived: 'Estimate next 14 days hamper packaging demand across weddings & birthdays.',
      dataAnalyzed: ['8-week hamper order growth (+12.1% weekly avg)', '32 custom hampers due in 48h'],
      findings:
        'Wedding & birthday custom orders are trending 22% higher this fortnight; 40 rigid boxes cover all active orders plus buffer.',
      connectionNote: 'Confirmed 40-box order size avoids idle storage clutter.',
      confidence: 0.91,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'supplier',
      taskReceived: 'Compare packaging vendors for 40 Luxury Rigid Magnetic Gift Boxes.',
      dataAnalyzed: [
        'Deccan Artisan Box Studio: ₹115/box, 1-day dispatch',
        'Secunderabad Packaging Wholesalers: ₹135/box, 2-day dispatch',
      ],
      findings:
        'Deccan Artisan Box Studio saves ₹800 on 40 boxes and delivers tomorrow morning in time for engagement hamper styling.',
      connectionNote: 'Sent ₹4,600 purchase quote to Finance Agent for cash check.',
      confidence: 0.95,
      mode: 'rule_based',
      status: 'completed',
    },
    {
      businessId: biz.id,
      orchestrationId: initialOrchId,
      agentKey: 'finance',
      taskReceived: 'Verify available cash surplus and customer receivables.',
      dataAnalyzed: [
        '8-week net surplus: ₹1,70,700',
        'Pending customer balances: ₹18,000',
        'Ribbon & floral rush fee up 12%',
      ],
      findings:
        'Cash margin easily covers ₹4,600 box restock. Collecting ₹9,200 due from Ananya & Karthik Events covers twice the restock bill.',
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
      dataAnalyzed: ['Box shortage alert', 'Demand projection (40 pcs)', 'Vendor quote (₹4,600)', 'Finance check'],
      findings:
        'Prepared a 40 Luxury Rigid Magnetic Gift Boxes order with Deccan Artisan Box Studio. Waiting for Chervish owner sign-off.',
      connectionNote: 'Awaiting explicit owner approval before updating stock or expenses.',
      confidence: 0.96,
      mode: 'rule_based',
      status: 'waiting_approval',
    },
  ]);

  // Proactive Insights
  await db.insert(recommendations).values([
    {
      businessId: biz.id,
      agentKey: 'inventory',
      title: 'Rigid Magnetic Gift Boxes will run short before tomorrow’s engagement batch',
      summary:
        'Only 12 boxes are in studio stock (below your 30-box minimum) while 32 Wedding & Birthday hampers are due in 48 hours.',
      whyItMatters: 'Restocking today protects ₹50,800 in scheduled custom occasion orders.',
      impactEstimate: 'Protects ₹50,800 revenue',
      category: 'stock_alert',
    },
    {
      businessId: biz.id,
      agentKey: 'finance',
      title: 'Satin ribbon & floral sets cost 12% more on rush orders',
      summary: 'Buying small rush batches raised ribbon + dried floral set costs from ₹58 to ₹65.',
      whyItMatters: 'Pre-ordering monthly occasion bundles saves ₹700–₹1,600 per month.',
      impactEstimate: 'Save ₹1,200/mo on bundling',
      category: 'cost_alert',
    },
    {
      businessId: biz.id,
      agentKey: 'operations',
      title: 'Three customized occasion orders need styling & dispatch check today',
      summary:
        'Meera Birthday Boxes (today), Rohan Anniversary Hampers (pickup today), and Ananya Engagement batch (tomorrow).',
      whyItMatters: 'Confirming calligraphy & photo inserts early preserves 100% on-time gifting.',
      impactEstimate: '₹56,600 active occasion value',
      category: 'operations',
    },
  ]);

  // Pending Owner Approvals
  await db.insert(approvalRequests).values([
    {
      businessId: biz.id,
      agentKey: 'supplier',
      actionType: 'purchase_request',
      title: 'Order 40 Luxury Rigid Magnetic Gift Boxes from Deccan Artisan Box Studio (Sample)',
      suggestedAction:
        'Place a restock order for 40 Luxury Rigid Magnetic Gift Boxes at ₹115/box (Total: ₹4,600) with next-day studio delivery.',
      whyItMatters:
        'You have 12 boxes left while 20 Engagement Hampers and 12 Birthday Custom Boxes require 32 boxes within 48 hours.',
      whatWillChange:
        'Adds +40 pcs to Rigid Gift Boxes stock, logs ₹4,600 in packaging expenses, and records an inventory movement.',
      payload: {
        inventoryId: insertedInventory[0].id,
        inventoryName: 'Luxury Rigid Magnetic Gift Boxes',
        quantity: 40,
        unitCost: 115,
        totalCost: 4600,
        supplierId: insertedSuppliers[0].id,
        supplierName: 'Deccan Artisan Box & Print Studio (Sample Supplier)',
      },
      status: 'pending',
    },
    {
      businessId: biz.id,
      agentKey: 'customer',
      actionType: 'payment_reminder',
      title: 'Send gentle payment reminder to Ananya & Karthik Wedding Events',
      suggestedAction:
        'Prepare a polite WhatsApp-style invoice note for ₹9,200 balance on their custom engagement hamper batch.',
      whyItMatters:
        'Collecting ₹9,200 due covers twice the cost of your upcoming 40-box packaging restock.',
      whatWillChange:
        'Prepares a ready-to-send message draft and logs the reminder in your Customer activity history.',
      payload: {
        customerId: insertedCustomers[0].id,
        customerName: 'Ananya & Karthik Wedding Events',
        amountDue: 9200,
        draftMessage:
          'Hi Ananya ji, sharing a gentle note for the ₹9,200 balance on your custom engagement hampers from Chervish. Excited to deliver your keepsake boxes!',
      },
      status: 'pending',
    },
  ]);

  // Forecasts
  await db.insert(predictions).values([
    {
      businessId: biz.id,
      metricType: 'revenue',
      title: '4-Week Occasion Gifting Revenue Forecast (Chervish)',
      forecastPeriod: 'Next 4 Weeks',
      historicalData: [
        { label: 'Wk -6', value: 36800 },
        { label: 'Wk -5', value: 41200 },
        { label: 'Wk -4', value: 46500 },
        { label: 'Wk -3', value: 51800 },
        { label: 'Wk -2', value: 57400 },
        { label: 'Wk -1', value: 63200 },
      ],
      forecastData: [
        { label: 'Wk +1', value: 68400, lower: 63200, upper: 73600 },
        { label: 'Wk +2', value: 73900, lower: 67500, upper: 80300 },
        { label: 'Wk +3', value: 79800, lower: 71900, upper: 87700 },
        { label: 'Wk +4', value: 85600, lower: 76000, upper: 95200 },
      ],
      assumptions: [
        'Weighted trend from past 8 weeks of customized occasion orders (+12.1% weekly growth).',
        'Assumes rigid magnetic boxes and satin ribbon sets are restocked before wedding deliveries.',
        'Range widens in Weeks 3–4 to reflect seasonal corporate & wedding bulk bookings.',
      ],
      confidenceNote: 'Medium-High confidence based on 8 weeks of Chervish custom hamper momentum.',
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
    details: { name: 'Chervish', scenario: 'Custom Occasion Gift Hampers & Box Shortage Demo' },
  });

  return biz.id;
}

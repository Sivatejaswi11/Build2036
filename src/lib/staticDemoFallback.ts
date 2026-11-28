import {
  OrchestratorResponse,
  PredictionRecord,
  SimulationRecord,
  SupportedLanguage,
  WorkspaceSummary,
} from '../types/aabe.ts';

function isoDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export const STATIC_DEMO_BUSINESS_ID = 101;

export function createStaticAnnapurnaSummary(): WorkspaceSummary {
  return {
    business: {
      id: STATIC_DEMO_BUSINESS_ID,
      ownerId: 1,
      name: 'Annapurna Foods & Bakery',
      category: 'food_bakery',
      secondaryCategories: ['retail_grocery'],
      location: 'Vijayawada, Andhra Pradesh',
      teamSize: '6-15',
      primaryOffering: 'Artisan festive hampers, cardamom biscuits, millet cookies & ghee sweets',
      primaryChallenge: 'Avoid raw material shortages during festive order spikes',
      language: 'en',
      currency: 'INR',
      isDemo: true,
    },
    settings: {
      id: 1,
      businessId: STATIC_DEMO_BUSINESS_ID,
      activeModules: [
        'orders',
        'products',
        'inventory',
        'expiry_tracking',
        'finance',
        'customers',
        'suppliers',
        'sustainability',
      ],
      recommendedModules: ['team', 'bulk_orders'],
      onboardingCompleted: true,
      advancedMode: false,
      sustainabilityEnabled: true,
      voiceEnabled: true,
    },
    blueprint: {
      key: 'food_bakery',
      label: 'Food and Bakery',
      activeModules: [
        'orders',
        'products',
        'inventory',
        'expiry_tracking',
        'finance',
        'customers',
        'suppliers',
        'sustainability',
      ],
      recommendedModules: ['team', 'bulk_orders'],
      inventoryNoun: 'Ingredients & Packaging',
      offeringNoun: 'Menu & Baked Goods',
      customOrderHint: 'Batch size, dietary notes, or gift hamper box count',
    },
    metrics: {
      totalRevenue: 148500,
      totalExpenses: 82400,
      netProfit: 66100,
      pendingPayments: 21200,
      lowStockCount: 2,
      activeOrdersCount: 5,
      pendingApprovalsCount: 2,
      totalCustomers: 4,
      totalProducts: 4,
    },
    financialSeries: [
      { date: isoDay(-6), revenue: 18400, expense: 10200 },
      { date: isoDay(-5), revenue: 21200, expense: 11800 },
      { date: isoDay(-4), revenue: 19600, expense: 9800 },
      { date: isoDay(-3), revenue: 24500, expense: 13400 },
      { date: isoDay(-2), revenue: 22100, expense: 12100 },
      { date: isoDay(-1), revenue: 26800, expense: 14200 },
      { date: isoDay(0), revenue: 15900, expense: 10900 },
    ],
    products: [
      {
        id: 1,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Signature Festive Gift Hamper',
        category: 'Hampers',
        description: 'Assorted artisanal cardamom biscuits & roasted cashew cookies in eco kraft boxes',
        price: 650,
        costPrice: 340,
        unit: 'box',
        isAvailable: true,
      },
      {
        id: 2,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Millet Butter Biscuits',
        category: 'Biscuits',
        description: 'Crisp foxtail millet biscuits baked with cultured A2 butter',
        price: 240,
        costPrice: 125,
        unit: 'pack',
        isAvailable: true,
      },
      {
        id: 3,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Pure Ghee Mysore Pak',
        category: 'Sweets',
        description: 'Traditional melt-in-mouth festive sweet prepared in small batches',
        price: 480,
        costPrice: 270,
        unit: 'kg',
        isAvailable: true,
      },
      {
        id: 4,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Cardamom Rusk Jar',
        category: 'Bakery',
        description: 'Reusable glass jar of aromatic elaichi tea rusks',
        price: 190,
        costPrice: 95,
        unit: 'jar',
        isAvailable: true,
      },
    ],
    inventory: [
      {
        id: 1,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 1,
        name: 'Cultured White Butter',
        itemType: 'raw_material',
        currentStock: 8,
        minStock: 20,
        unit: 'kg',
        unitCost: 460,
        expiryDate: isoDay(9),
      },
      {
        id: 2,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 2,
        name: 'Eco Kraft Hamper Boxes',
        itemType: 'packaging',
        currentStock: 35,
        minStock: 60,
        unit: 'pcs',
        unitCost: 34,
        expiryDate: null,
      },
      {
        id: 3,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 1,
        name: 'Organic Cow Ghee',
        itemType: 'raw_material',
        currentStock: 28,
        minStock: 15,
        unit: 'kg',
        unitCost: 620,
        expiryDate: isoDay(45),
      },
      {
        id: 4,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 3,
        name: 'Green Cardamom Pods',
        itemType: 'raw_material',
        currentStock: 6,
        minStock: 4,
        unit: 'kg',
        unitCost: 1450,
        expiryDate: isoDay(90),
      },
    ],
    inventoryMovements: [
      {
        id: 1,
        inventoryId: 1,
        changeAmount: -14,
        reason: 'Festive hamper batch #18 baking',
        referenceType: 'production',
        createdAt: new Date().toISOString(),
      },
    ],
    customers: [
      {
        id: 1,
        name: 'Sri Venkateswara Corporate Gifting',
        phone: '+91 98480 11223',
        email: 'orders@svgifting.in',
        address: 'MG Road, Vijayawada',
        notes: 'Prefers eco kraft hampers with custom ribbon',
        totalSpent: 54000,
        pendingBalance: 13000,
      },
      {
        id: 2,
        name: 'Lakshmi Sweets & Mart',
        phone: '+91 98491 44556',
        email: 'lakshmimart@example.in',
        address: 'Benz Circle, Vijayawada',
        notes: 'Weekly millet biscuit restock every Friday',
        totalSpent: 38200,
        pendingBalance: 8200,
      },
      {
        id: 3,
        name: 'Godavari Heritage Cafe',
        phone: '+91 99890 77889',
        email: 'cafe@godavari.in',
        address: 'Patamata, Vijayawada',
        notes: 'Orders glass rusk jars in bulk',
        totalSpent: 29400,
        pendingBalance: 0,
      },
      {
        id: 4,
        name: 'Ananya Boutique Events',
        phone: '+91 97012 33445',
        email: 'events@ananya.in',
        address: 'Guntur Highway',
        notes: 'Wedding return-gift hampers',
        totalSpent: 26900,
        pendingBalance: 0,
      },
    ],
    orders: [
      {
        id: 1,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 1,
        customerName: 'Sri Venkateswara Corporate Gifting',
        status: 'in_progress',
        paymentStatus: 'partial',
        totalAmount: 26000,
        dueDate: isoDay(2),
        deliveryStatus: 'scheduled',
        notes: '40 Signature Festive Gift Hampers — needs 18 kg butter',
        customSpecs: { ribbon: 'Saffron & Forest' },
        items: [
          {
            id: 1,
            orderId: 1,
            productId: 1,
            productName: 'Signature Festive Gift Hamper',
            quantity: 40,
            unitPrice: 650,
            subtotal: 26000,
          },
        ],
      },
      {
        id: 2,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 2,
        customerName: 'Lakshmi Sweets & Mart',
        status: 'pending',
        paymentStatus: 'pending',
        totalAmount: 12000,
        dueDate: isoDay(3),
        deliveryStatus: 'pending',
        notes: '50 packs Millet Butter Biscuits',
        customSpecs: {},
        items: [
          {
            id: 2,
            orderId: 2,
            productId: 2,
            productName: 'Millet Butter Biscuits',
            quantity: 50,
            unitPrice: 240,
            subtotal: 12000,
          },
        ],
      },
      {
        id: 3,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 3,
        customerName: 'Godavari Heritage Cafe',
        status: 'completed',
        paymentStatus: 'paid',
        totalAmount: 9500,
        dueDate: isoDay(-1),
        deliveryStatus: 'delivered',
        notes: '50 Cardamom Rusk Jars',
        customSpecs: {},
        items: [
          {
            id: 3,
            orderId: 3,
            productId: 4,
            productName: 'Cardamom Rusk Jar',
            quantity: 50,
            unitPrice: 190,
            subtotal: 9500,
          },
        ],
      },
    ],
    employees: [
      {
        id: 1,
        name: 'Ramesh Babu',
        role: 'Head Baker',
        phone: '+91 98481 22110',
        responsibility: 'Oven scheduling & biscuit dough quality',
        assignedTasks: ['Bake 40 festive hamper batches', 'Check butter cold storage'],
        status: 'active',
      },
      {
        id: 2,
        name: 'Padmavathi Devi',
        role: 'Packaging & Quality Lead',
        phone: '+91 98482 33221',
        responsibility: 'Eco hamper assembly & dispatch verification',
        assignedTasks: ['Prepare 40 kraft gift boxes'],
        status: 'active',
      },
    ],
    suppliers: [
      {
        id: 1,
        name: 'Krishna Valley Dairy Cooperative',
        category: 'Dairy & Fats',
        contactPhone: '+91 866 247 8899',
        location: 'Gannavaram, AP',
        productsSupplied: ['Cultured White Butter', 'Organic Cow Ghee'],
        avgUnitPrice: 445,
        leadTimeDays: 1,
        reliabilityScore: 98,
        isVerifiedDemo: true,
        notes: 'Same-day cold-chain delivery to Vijayawada',
      },
      {
        id: 2,
        name: 'Godavari Eco Packaging Guild',
        category: 'Sustainable Packaging',
        contactPhone: '+91 8812 234 567',
        location: 'Rajahmundry, AP',
        productsSupplied: ['Eco Kraft Hamper Boxes', 'Recycled Paper Sleeves'],
        avgUnitPrice: 32,
        leadTimeDays: 2,
        reliabilityScore: 95,
        isVerifiedDemo: true,
        notes: '100% plastic-free festive cartons',
      },
      {
        id: 3,
        name: 'Guntur Spice Farmers Collective',
        category: 'Spices & Dry Fruits',
        contactPhone: '+91 863 221 9900',
        location: 'Guntur, AP',
        productsSupplied: ['Green Cardamom Pods', 'Roasted Cashews'],
        avgUnitPrice: 1420,
        leadTimeDays: 2,
        reliabilityScore: 96,
        isVerifiedDemo: true,
        notes: 'Direct farm-gate pricing',
      },
    ],
    expenses: [
      {
        id: 1,
        category: 'ingredients',
        description: 'Weekly butter & millet flour restock',
        amount: 14200,
        expenseDate: isoDay(-1),
      },
      {
        id: 2,
        category: 'packaging',
        description: 'Eco kraft boxes & natural twine',
        amount: 6400,
        expenseDate: isoDay(-3),
      },
      {
        id: 3,
        category: 'utilities',
        description: 'Solar-assisted bakery oven power',
        amount: 4800,
        expenseDate: isoDay(-5),
      },
    ],
    agents: [
      {
        id: 1,
        agentKey: 'orchestrator',
        name: 'Decision Orchestrator',
        responsibility: 'Coordinates all 8 specialists & waits for owner approval',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 2,
        agentKey: 'inventory',
        name: 'Inventory & Expiry Watch',
        responsibility: 'Detects low ingredients & perishable expiry risks',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 3,
        agentKey: 'finance',
        name: 'Finance & Margin Guard',
        responsibility: 'Monitors profit margins, expenses & customer dues',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 4,
        agentKey: 'orders',
        name: 'Order Flow Coordinator',
        responsibility: 'Links upcoming deliveries with raw material readiness',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 5,
        agentKey: 'suppliers',
        name: 'Supplier Link',
        responsibility: 'Matches best-priced local cooperatives for urgent stock',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 6,
        agentKey: 'prediction',
        name: 'Forecast Engine',
        responsibility: 'Projects 14-day demand from order velocity',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 7,
        agentKey: 'customers',
        name: 'Customer Care',
        responsibility: 'Prepares gentle bilingual payment & order reminders',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 8,
        agentKey: 'sustainability',
        name: 'Eco Ledger',
        responsibility: 'Tracks plastic-free packaging & local sourcing savings',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
    ],
    agentExecutions: [
      {
        id: 1,
        orchestrationId: 'demo-orch-01',
        agentKey: 'inventory',
        taskReceived: 'Verify stock for upcoming 40 festive gift hampers',
        dataAnalyzed: ['Cultured White Butter: 8 kg left (min 20 kg)', '40 Festive Hampers due in 2 days'],
        findings: 'Butter shortfall of 12 kg will stall ₹26,000 corporate order.',
        connectionNote: 'Handed supplier search to Supplier Link & cash check to Finance Guard.',
        confidence: 96,
        mode: 'rule_based',
        status: 'completed',
        createdAt: new Date().toISOString(),
      },
    ],
    recommendations: [
      {
        id: 1,
        agentKey: 'inventory',
        title: 'Reorder 25 kg Cultured White Butter today',
        summary: 'Current 8 kg stock is below minimum 20 kg with 40 hampers due in 48 hours.',
        whyItMatters: 'Protects ₹26,000 Sri Venkateswara Corporate Gifting order.',
        impactEstimate: 'Protects ₹26,000 revenue',
        category: 'inventory',
      },
    ],
    approvalRequests: [
      {
        id: 1,
        agentKey: 'suppliers',
        actionType: 'purchase_request',
        title: 'Approve 25 kg Butter Restock from Krishna Valley Dairy',
        suggestedAction: 'Order 25 kg Cultured White Butter at ₹445/kg (₹11,125 total, 1-day delivery).',
        whyItMatters: 'Avoids baking stoppage on 40 festive hampers due in 2 days.',
        whatWillChange: 'Creates supplier purchase request & adds +25 kg to butter stock upon receipt.',
        payload: { inventoryId: 1, delta: 25, supplierName: 'Krishna Valley Dairy Cooperative' },
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
      {
        id: 2,
        agentKey: 'customers',
        actionType: 'payment_reminder',
        title: 'Send Polite Payment Reminder to Lakshmi Sweets & Mart',
        suggestedAction: 'Send bilingual Telugu/English reminder for ₹8,200 pending balance.',
        whyItMatters: 'Covers 73% of your upcoming butter restock bill from incoming cash.',
        whatWillChange: 'Logs approved customer reminder in audit trail.',
        payload: { customerId: 2, amount: 8200 },
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [
      {
        id: 1,
        actorType: 'system',
        action: 'DEMO_WORKSPACE_READY',
        entityType: 'business',
        details: { name: 'Annapurna Foods & Bakery' },
        createdAt: new Date().toISOString(),
      },
    ],
    predictions: [
      {
        id: 1,
        metricType: 'demand',
        title: '14-Day Festive Hamper Demand Forecast',
        forecastPeriod: 'Next 14 Days',
        historicalData: [
          { label: 'Wk -3', value: 84000 },
          { label: 'Wk -2', value: 102000 },
          { label: 'Wk -1', value: 126000 },
          { label: 'Current', value: 148500 },
        ],
        forecastData: [
          { label: 'Day +3', value: 162000, lower: 149000, upper: 174000 },
          { label: 'Day +7', value: 184000, lower: 168000, upper: 199000 },
          { label: 'Day +14', value: 215000, lower: 195000, upper: 236000 },
        ],
        assumptions: [
          'Corporate festive hamper reorders continue +18% week-on-week',
          'Butter & eco kraft packaging restocked within 24 hours',
        ],
        confidenceNote: 'High confidence (89%) based on 30-day order momentum.',
        riskLevel: 'medium',
      },
    ],
    simulations: [
      {
        id: 1,
        scenarioName: 'Festive Expansion (+20% Production)',
        parameters: {
          productionChangePct: 20,
          supplierCostChangePct: 4,
          priceChangePct: 5,
          demandMultiplierPct: 18,
          newProductMonthlyRev: 18000,
        },
        baselineMetrics: { revenue: 148500, expenses: 82400, profit: 66100 },
        simulatedMetrics: { revenue: 194120, expenses: 102835, profit: 91285, profitDiff: 25185 },
        risks: ['Ensure cold storage capacity for +25 kg butter buffer'],
        summary: 'Scaling festive hamper output by 20% lifts monthly net profit by ₹25,185.',
        createdAt: new Date().toISOString(),
      },
    ],
    sustainabilityLogs: [
      {
        id: 1,
        metricType: 'plastic_free_packaging',
        value: 140,
        unit: 'boxes',
        note: 'Switched festive hampers from plastic trays to Godavari eco kraft boxes',
        loggedDate: isoDay(-2),
      },
      {
        id: 2,
        metricType: 'local_sourcing',
        value: 92,
        unit: '%',
        note: 'Dairy & spices sourced within 65 km of Vijayawada',
        loggedDate: isoDay(-1),
      },
    ],
  };
}

export function runStaticCompanionReply(
  query: string,
  language: SupportedLanguage
): OrchestratorResponse {
  const replies: Record<SupportedLanguage, string> = {
    en: `Based on Annapurna Foods' live ledger: Cultured White Butter is at 8 kg (below your 20 kg safety minimum) while 40 Festive Gift Hampers (₹26,000) are due in 2 days. Approving the 25 kg restock from Krishna Valley Dairy (₹11,125) and sending the ₹8,200 reminder to Lakshmi Sweets protects your margin and keeps delivery on schedule.`,
    te: `అన్నపూర్ణ ఫుడ్స్ లెడ్జర్ ప్రకారం: 40 పండుగ గిఫ్ట్ హ్యాంపర్ ఆర్డర్లు (₹26,000) 2 రోజుల్లో డెలివరీ చేయాల్సి ఉంది, కానీ బటర్ స్టాక్ 8 kg మాత్రమే ఉంది (కనీసం 20 kg అవసరం). కృష్ణా వ్యాలీ డైరీ నుండి 25 kg బటర్ ఆర్డర్ (₹11,125) ఆమోదిస్తే ఆర్డర్లు సమయానికి పూర్తవుతాయి.`,
    hi: `अन्नपूर्णा फूड्स के लाइव रिकॉर्ड के अनुसार: 40 फेस्टिव गिफ्ट हैम्पर ऑर्डर (₹26,000) अगले 2 दिनों में डिलीवर होने हैं, जबकि मक्खन केवल 8 किलो बचा है (न्यूनतम 20 किलो आवश्यक)। कृष्णा वैली डेयरी से 25 किलो मक्खन मंगवाने की मंजूरी देने से आपकी डिलीवरी और मुनाफा सुरक्षित रहेंगे।`,
  };

  return {
    orchestrationId: `static_orch_${Date.now()}`,
    mode: 'rule_based',
    language,
    reply: replies[language] || replies.en,
    nextStepSuggestion: 'Review pending approvals in AI Workforce to confirm the butter restock.',
    orchestratorSummary:
      'Inventory Watch, Supplier Link, Finance Guard, and Order Flow coordinated on festive order readiness.',
    agentSteps: [
      {
        agentKey: 'inventory',
        taskReceived: `Analyzed query: "${query.slice(0, 80)}"`,
        dataAnalyzed: ['Cultured White Butter: 8 kg', 'Eco Kraft Boxes: 35 pcs'],
        findings: 'Butter deficit of 12 kg against upcoming festive batch.',
        connectionNote: 'Passed supplier quote to Finance Guard.',
        confidence: 95,
      },
      {
        agentKey: 'finance',
        taskReceived: 'Validate cash impact of restock',
        dataAnalyzed: ['Net profit: ₹66,100', 'Pending customer dues: ₹21,200'],
        findings: 'Restock cost ₹11,125 is safely covered by collecting ₹8,200 due from Lakshmi Sweets.',
        connectionNote: 'Prepared owner approval request.',
        confidence: 93,
      },
    ],
    proposedActions: [],
  };
}

export function runStaticSimulation(
  summary: WorkspaceSummary,
  payload: {
    scenarioName: string;
    productionChangePct: number;
    supplierCostChangePct: number;
    priceChangePct: number;
    demandMultiplierPct: number;
    newProductMonthlyRev: number;
  }
): SimulationRecord {
  const baselineRevenue = summary.metrics.totalRevenue || 148500;
  const baselineExpenses = summary.metrics.totalExpenses || 82400;
  const baselineProfit = baselineRevenue - baselineExpenses;

  const prodFactor = 1 + payload.productionChangePct / 100;
  const priceFactor = 1 + payload.priceChangePct / 100;
  const demandFactor = 1 + payload.demandMultiplierPct / 100;
  const costFactor = 1 + payload.supplierCostChangePct / 100;

  const effectiveOutput = Math.min(prodFactor, demandFactor * 1.05);
  const simulatedRevenue = Math.round(
    baselineRevenue * effectiveOutput * priceFactor + payload.newProductMonthlyRev
  );
  const simulatedExpenses = Math.round(baselineExpenses * prodFactor * costFactor);
  const simulatedProfit = simulatedRevenue - simulatedExpenses;
  const profitDiff = simulatedProfit - baselineProfit;

  const risks: string[] = [];
  if (payload.productionChangePct > payload.demandMultiplierPct + 10) {
    risks.push('Production exceeds projected demand — watch perishable butter & biscuit shelf life.');
  }
  if (payload.supplierCostChangePct > payload.priceChangePct + 5) {
    risks.push('Supplier costs rising faster than menu prices — consider eco-pack bundle pricing.');
  }
  if (risks.length === 0) {
    risks.push('Balanced capacity & demand; verify dairy cooperative cold-chain lead time.');
  }

  return {
    id: Date.now(),
    scenarioName: payload.scenarioName,
    parameters: {
      productionChangePct: payload.productionChangePct,
      supplierCostChangePct: payload.supplierCostChangePct,
      priceChangePct: payload.priceChangePct,
      demandMultiplierPct: payload.demandMultiplierPct,
      newProductMonthlyRev: payload.newProductMonthlyRev,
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
    summary:
      profitDiff >= 0
        ? `Projected monthly profit rises by ₹${profitDiff.toLocaleString('en-IN')} under "${payload.scenarioName}".`
        : `Projected monthly profit dips by ₹${Math.abs(profitDiff).toLocaleString('en-IN')} — adjust pricing or batch size.`,
    createdAt: new Date().toISOString(),
  };
}

export function buildStaticPrediction(summary: WorkspaceSummary): PredictionRecord {
  const base = summary.metrics.totalRevenue || 148500;
  return {
    id: Date.now(),
    metricType: 'demand',
    title: 'Refreshed 14-Day Revenue & Order Projection',
    forecastPeriod: 'Next 14 Days',
    historicalData: [
      { label: 'Wk -3', value: Math.round(base * 0.62) },
      { label: 'Wk -2', value: Math.round(base * 0.74) },
      { label: 'Wk -1', value: Math.round(base * 0.88) },
      { label: 'Current', value: base },
    ],
    forecastData: [
      { label: 'Day +3', value: Math.round(base * 1.09), lower: Math.round(base * 1.01), upper: Math.round(base * 1.18) },
      { label: 'Day +7', value: Math.round(base * 1.24), lower: Math.round(base * 1.13), upper: Math.round(base * 1.34) },
      { label: 'Day +14', value: Math.round(base * 1.44), lower: Math.round(base * 1.30), upper: Math.round(base * 1.59) },
    ],
    assumptions: ['Includes current festive hamper backlog & repeat cafe orders'],
    confidenceNote: 'Updated from latest workspace ledger snapshot.',
    riskLevel: summary.metrics.lowStockCount > 0 ? 'medium' : 'low',
  };
}

import localforage from 'localforage';
import {
  AuthUser,
  BusinessRecord,
  OrchestratorResponse,
  PredictionRecord,
  SimulationRecord,
  SupportedLanguage,
  WorkspaceSummary,
} from '../types/aabe.ts';
import { setCachedWorkspaceSummary } from './offlineStore.ts';

function isoDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export const STATIC_DEMO_BUSINESS_ID = 101;

const staticAuthStore = localforage.createInstance({
  name: 'aabe-2036-offline',
  storeName: 'static_auth_store',
  driver: [localforage.INDEXEDDB, localforage.LOCALSTORAGE],
});

interface StoredStaticUser extends AuthUser {
  passwordHash: string;
}

const CATEGORY_META: Record<
  string,
  {
    label: string;
    activeModules: string[];
    recommendedModules: string[];
    inventoryNoun: string;
    offeringNoun: string;
    customOrderHint: string;
    starterProduct: { name: string; category: string; price: number; costPrice: number; unit: string; description: string };
    starterStock: { name: string; itemType: string; currentStock: number; minStock: number; unit: string; unitCost: number };
  }
> = {
  handicrafts: {
    label: 'Handicrafts & Artisans',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance', 'sustainability'],
    recommendedModules: ['suppliers', 'team'],
    inventoryNoun: 'Gift Boxes, Ribbons & Keepsakes',
    offeringNoun: 'Handmade Occasion Collections',
    customOrderHint: 'Occasion theme, personalized card note & ribbon colors',
    starterProduct: {
      name: 'Custom Occasion Gift Hamper',
      category: 'Gift Hampers',
      price: 1450,
      costPrice: 750,
      unit: 'hamper',
      description: 'Handcrafted personalized gift hamper curated for special occasions',
    },
    starterStock: {
      name: 'Rigid Magnetic Gift Boxes',
      itemType: 'packaging',
      currentStock: 25,
      minStock: 10,
      unit: 'pcs',
      unitCost: 115,
    },
  },
  food_bakery: {
    label: 'Food and Bakery',
    activeModules: ['orders', 'products', 'inventory', 'expiry_tracking', 'finance', 'customers', 'suppliers', 'sustainability'],
    recommendedModules: ['team', 'bulk_orders'],
    inventoryNoun: 'Ingredients & Packaging',
    offeringNoun: 'Menu & Baked Goods',
    customOrderHint: 'Batch size, dietary notes, or gift box count',
    starterProduct: {
      name: 'Signature Festive Gift Hamper',
      category: 'Hampers',
      price: 650,
      costPrice: 340,
      unit: 'box',
      description: 'Assorted artisanal bakes packed in eco kraft boxes',
    },
    starterStock: {
      name: 'Cultured White Butter',
      itemType: 'raw_material',
      currentStock: 16,
      minStock: 10,
      unit: 'kg',
      unitCost: 480,
    },
  },
  tailoring_fashion: {
    label: 'Tailoring and Fashion',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance'],
    recommendedModules: ['team', 'suppliers'],
    inventoryNoun: 'Fabrics, Trims & Threads',
    offeringNoun: 'Custom Garments & Alterations',
    customOrderHint: 'Measurements, fabric selection & trial date',
    starterProduct: {
      name: 'Custom Fitted Festive Ensemble',
      category: 'Bespoke Tailoring',
      price: 2400,
      costPrice: 1100,
      unit: 'set',
      description: 'Tailored outfit with custom measurements and finishing',
    },
    starterStock: {
      name: 'Handloom Cotton & Silk Yardage',
      itemType: 'raw_material',
      currentStock: 40,
      minStock: 15,
      unit: 'meters',
      unitCost: 220,
    },
  },
  home_based: {
    label: 'Home-Based Business',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance'],
    recommendedModules: ['suppliers', 'sustainability'],
    inventoryNoun: 'Supplies & Packaging',
    offeringNoun: 'Homemade Offerings',
    customOrderHint: 'Personalization note, pickup time or local delivery',
    starterProduct: {
      name: 'Signature Handmade Gift Bundle',
      category: 'Custom Bundles',
      price: 850,
      costPrice: 410,
      unit: 'bundle',
      description: 'Small-batch handcrafted home business specialty',
    },
    starterStock: {
      name: 'Eco Kraft Packaging Boxes',
      itemType: 'packaging',
      currentStock: 36,
      minStock: 15,
      unit: 'pcs',
      unitCost: 45,
    },
  },
  online: {
    label: 'Online / D2C Business',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance', 'suppliers'],
    recommendedModules: ['team', 'sustainability'],
    inventoryNoun: 'Dispatch Stock & Mailers',
    offeringNoun: 'Online Catalogue',
    customOrderHint: 'Gift note, courier pin code & dispatch slot',
    starterProduct: {
      name: 'Curated D2C Gift Box',
      category: 'Online Bundles',
      price: 990,
      costPrice: 480,
      unit: 'box',
      description: 'Cushioned gift box ready for pan-India shipping',
    },
    starterStock: {
      name: 'Corrugated Gift Mailers',
      itemType: 'packaging',
      currentStock: 60,
      minStock: 20,
      unit: 'pcs',
      unitCost: 28,
    },
  },
};

function getCategoryMeta(category: string) {
  return (
    CATEGORY_META[category] || {
      label: category.replace(/_/g, ' '),
      activeModules: ['orders', 'products', 'inventory', 'customers', 'finance', 'suppliers', 'team', 'sustainability'],
      recommendedModules: [],
      inventoryNoun: 'Stock & Materials',
      offeringNoun: 'Products & Services',
      customOrderHint: 'Order customization & delivery notes',
      starterProduct: {
        name: 'Signature Custom Offering',
        category: 'Featured',
        price: 750,
        costPrice: 360,
        unit: 'unit',
        description: 'Core offering tailored for your customers',
      },
      starterStock: {
        name: 'Primary Operational Supplies',
        itemType: 'raw_material',
        currentStock: 30,
        minStock: 10,
        unit: 'units',
        unitCost: 120,
      },
    }
  );
}

async function getStaticUsers(): Promise<StoredStaticUser[]> {
  return (await staticAuthStore.getItem<StoredStaticUser[]>('users')) || [];
}

async function saveStaticUsers(list: StoredStaticUser[]): Promise<void> {
  await staticAuthStore.setItem('users', list);
}

async function getStaticBusinesses(): Promise<BusinessRecord[]> {
  return (await staticAuthStore.getItem<BusinessRecord[]>('businesses')) || [];
}

async function saveStaticBusinesses(list: BusinessRecord[]): Promise<void> {
  await staticAuthStore.setItem('businesses', list);
}

function makeStaticToken(userId: number): string {
  const payload = btoa(JSON.stringify({ userId, exp: Date.now() + 1000 * 60 * 60 * 24 * 30 }));
  return `aabe.static.${payload}`;
}

export function decodeStaticTokenUserId(token: string | null): number | null {
  if (!token) return null;
  if (token.startsWith('aabe.static.')) {
    try {
      const parsed = JSON.parse(atob(token.slice('aabe.static.'.length))) as { userId?: number };
      return parsed.userId ? Number(parsed.userId) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function staticRegister(payload: {
  name: string;
  email: string;
  password: string;
  preferredLanguage: SupportedLanguage;
}): Promise<{ token: string; user: AuthUser }> {
  const cleanName = payload.name.trim();
  const cleanEmail = payload.email.trim().toLowerCase();
  const rawPassword = payload.password || '';

  if (cleanName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (rawPassword.length < 8 || !/[A-Za-z]/.test(rawPassword) || !/[0-9]/.test(rawPassword)) {
    throw new Error('Password must be at least 8 characters and include both a letter and a number.');
  }

  const users = await getStaticUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    throw new Error('An account with this email already exists on this device. Please sign in.');
  }

  const newUser: StoredStaticUser = {
    id: Date.now(),
    uid: `local_${Date.now()}`,
    email: cleanEmail,
    name: cleanName,
    role: 'owner',
    preferredLanguage: payload.preferredLanguage || 'en',
    passwordHash: rawPassword,
  };

  await saveStaticUsers([...users, newUser]);
  const { passwordHash: _omit, ...publicUser } = newUser;
  await staticAuthStore.setItem('active_user_id', publicUser.id);
  return {
    token: makeStaticToken(publicUser.id),
    user: publicUser,
  };
}

export async function staticLogin(payload: {
  email: string;
  password: string;
}): Promise<{ token: string; user: AuthUser; businesses: BusinessRecord[] }> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const users = await getStaticUsers();
  const found = users.find((u) => u.email === cleanEmail);
  if (!found || found.passwordHash !== payload.password) {
    throw new Error('Invalid email or password on this browser workspace. Try creating an account first.');
  }
  const { passwordHash: _omit, ...publicUser } = found;
  await staticAuthStore.setItem('active_user_id', publicUser.id);
  const allBusinesses = await getStaticBusinesses();
  const owned = allBusinesses.filter((b) => b.ownerId === publicUser.id);
  return {
    token: makeStaticToken(publicUser.id),
    user: publicUser,
    businesses: owned,
  };
}

export async function staticSyncFirebaseUser(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
}): Promise<{ user: AuthUser; businesses: BusinessRecord[] }> {
  const cleanEmail = (firebaseUser.email || `${firebaseUser.uid}@firebase.local`).toLowerCase();
  const displayName = firebaseUser.displayName?.trim() || cleanEmail.split('@')[0] || 'Business Owner';

  const users = await getStaticUsers();
  let existing = users.find((u) => u.uid === firebaseUser.uid || u.email === cleanEmail);

  if (!existing) {
    existing = {
      id: Date.now(),
      uid: firebaseUser.uid,
      email: cleanEmail,
      name: displayName,
      role: 'owner',
      preferredLanguage: 'en',
      passwordHash: '',
    };
    await saveStaticUsers([...users, existing]);
  }

  const { passwordHash: _omit, ...publicUser } = existing;
  await staticAuthStore.setItem('active_user_id', publicUser.id);
  const allBusinesses = await getStaticBusinesses();
  const owned = allBusinesses.filter((b) => b.ownerId === publicUser.id);
  return { user: publicUser, businesses: owned };
}

export async function staticGetMe(token: string | null): Promise<{ user: AuthUser; businesses: BusinessRecord[] }> {
  const users = await getStaticUsers();
  const tokenUserId = decodeStaticTokenUserId(token);
  const activeId = tokenUserId || (await staticAuthStore.getItem<number>('active_user_id'));
  const found = users.find((u) => u.id === activeId) || users[0];
  if (!found) {
    throw new Error('No active local account found.');
  }
  const { passwordHash: _omit, ...publicUser } = found;
  const allBusinesses = await getStaticBusinesses();
  const owned = allBusinesses.filter((b) => b.ownerId === publicUser.id);
  return { user: publicUser, businesses: owned };
}

export async function staticCreateBusiness(
  payload: {
    name: string;
    category: string;
    secondaryCategories?: string[];
    location: string;
    teamSize: string;
    primaryOffering: string;
    primaryChallenge: string;
    language: SupportedLanguage;
  },
  token: string | null
): Promise<{ business: BusinessRecord }> {
  const users = await getStaticUsers();
  const tokenUserId = decodeStaticTokenUserId(token);
  const activeId = tokenUserId || (await staticAuthStore.getItem<number>('active_user_id'));
  let owner = users.find((u) => u.id === activeId) || users[0];

  if (!owner) {
    owner = {
      id: Date.now(),
      uid: `local_owner_${Date.now()}`,
      email: 'owner@workspace.local',
      name: 'Business Owner',
      role: 'owner',
      preferredLanguage: payload.language || 'en',
      passwordHash: '',
    };
    await saveStaticUsers([owner]);
    await staticAuthStore.setItem('active_user_id', owner.id);
  }

  const bizId = Date.now();
  const newBiz: BusinessRecord = {
    id: bizId,
    ownerId: owner.id,
    name: payload.name.trim() || 'My Business',
    category: payload.category || 'handicrafts',
    secondaryCategories: payload.secondaryCategories || [],
    location: payload.location.trim() || 'India',
    teamSize: payload.teamSize || '1-5',
    primaryOffering: payload.primaryOffering.trim(),
    primaryChallenge: payload.primaryChallenge.trim(),
    language: payload.language || 'en',
    currency: 'INR',
    isDemo: false,
  };

  const existingBusinesses = await getStaticBusinesses();
  await saveStaticBusinesses([newBiz, ...existingBusinesses]);

  const meta = getCategoryMeta(newBiz.category);
  const summary: WorkspaceSummary = {
    business: newBiz,
    settings: {
      id: bizId,
      businessId: bizId,
      activeModules: meta.activeModules,
      recommendedModules: meta.recommendedModules,
      onboardingCompleted: true,
      advancedMode: false,
      sustainabilityEnabled: true,
      voiceEnabled: true,
    },
    blueprint: {
      key: newBiz.category,
      label: meta.label,
      activeModules: meta.activeModules,
      recommendedModules: meta.recommendedModules,
      inventoryNoun: meta.inventoryNoun,
      offeringNoun: meta.offeringNoun,
      customOrderHint: meta.customOrderHint,
    },
    metrics: {
      totalRevenue: 0,
      totalExpenses: 0,
      netProfit: 0,
      pendingPayments: 0,
      lowStockCount: 0,
      activeOrdersCount: 0,
      pendingApprovalsCount: 0,
      totalCustomers: 0,
      totalProducts: 1,
    },
    financialSeries: [
      { date: isoDay(-2), revenue: 0, expense: 0 },
      { date: isoDay(-1), revenue: 0, expense: 0 },
      { date: isoDay(0), revenue: 0, expense: 0 },
    ],
    products: [
      {
        id: bizId + 1,
        businessId: bizId,
        ...meta.starterProduct,
        isAvailable: true,
      },
    ],
    inventory: [
      {
        id: bizId + 2,
        businessId: bizId,
        productId: null,
        supplierId: null,
        ...meta.starterStock,
        expiryDate: null,
      },
    ],
    inventoryMovements: [],
    customers: [],
    orders: [],
    employees: [],
    suppliers: [],
    expenses: [],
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
        name: 'Inventory Watch',
        responsibility: 'Tracks raw materials, packaging stock & low-stock alerts',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 3,
        agentKey: 'finance',
        name: 'Finance Guard',
        responsibility: 'Monitors profit margins, expenses & customer balances',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 4,
        agentKey: 'operations',
        name: 'Operations Agent',
        responsibility: 'Coordinates custom orders and delivery deadlines',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 5,
        agentKey: 'supplier',
        name: 'Supplier Agent',
        responsibility: 'Compares local vendor rates & delivery speed',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 6,
        agentKey: 'prediction',
        name: 'Prediction Agent',
        responsibility: 'Projects upcoming demand from your recorded orders',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 7,
        agentKey: 'customer',
        name: 'Customer Agent',
        responsibility: 'Prepares gentle bilingual payment & order reminders',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 8,
        agentKey: 'growth',
        name: 'Growth Agent',
        responsibility: 'Spots profitable bundles and expansion opportunities',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
    ],
    agentExecutions: [],
    recommendations: [
      {
        id: bizId + 3,
        agentKey: 'orchestrator',
        title: `Welcome to ${newBiz.name}! Add your first order or supplier`,
        summary: `We pre-configured ${meta.label} tools around "${newBiz.primaryOffering || meta.offeringNoun}".`,
        whyItMatters: 'Recording your first few orders helps your AI specialists forecast stock and cash flow.',
        impactEstimate: 'Ready for daily use',
        category: 'onboarding',
      },
    ],
    approvalRequests: [],
    auditLogs: [
      {
        id: bizId + 4,
        actorType: 'owner',
        action: 'BUSINESS_WORKSPACE_CREATED',
        entityType: 'business',
        details: { name: newBiz.name, category: newBiz.category },
        createdAt: new Date().toISOString(),
      },
    ],
    predictions: [],
    simulations: [],
    sustainabilityLogs: [],
  };

  await setCachedWorkspaceSummary(bizId, summary);
  return { business: newBiz };
}

export function createStaticAnnapurnaSummary(): WorkspaceSummary {
  return {
    business: {
      id: STATIC_DEMO_BUSINESS_ID,
      ownerId: 1,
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
    },
    settings: {
      id: 1,
      businessId: STATIC_DEMO_BUSINESS_ID,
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
    },
    blueprint: {
      key: 'handicrafts',
      label: 'Handicrafts & Artisans',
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
      inventoryNoun: 'Gift Boxes, Ribbons & Keepsakes',
      offeringNoun: 'Handmade Occasion Collections',
      customOrderHint: 'Occasion theme, personalized card note & ribbon colors',
    },
    metrics: {
      totalRevenue: 196500,
      totalExpenses: 98400,
      netProfit: 98100,
      pendingPayments: 18000,
      lowStockCount: 2,
      activeOrdersCount: 3,
      pendingApprovalsCount: 2,
      totalCustomers: 4,
      totalProducts: 5,
    },
    financialSeries: [
      { date: isoDay(-6), revenue: 24500, expense: 12100 },
      { date: isoDay(-5), revenue: 26800, expense: 13400 },
      { date: isoDay(-4), revenue: 29400, expense: 14800 },
      { date: isoDay(-3), revenue: 27900, expense: 13900 },
      { date: isoDay(-2), revenue: 31200, expense: 15600 },
      { date: isoDay(-1), revenue: 34500, expense: 16200 },
      { date: isoDay(0), revenue: 22200, expense: 12400 },
    ],
    products: [
      {
        id: 1,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Wedding & Engagement Trousseau Hamper',
        category: 'Wedding Hampers',
        description:
          'Rigid keepsake box tied with coral satin ribbon, hand-poured soy candle, brass diya, dry fruits & calligraphed couple card.',
        price: 1850,
        costPrice: 980,
        unit: 'hamper',
        isAvailable: true,
      },
      {
        id: 2,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Birthday Celebration Custom Box',
        category: 'Birthday Hampers',
        description:
          'Personalized rigid gift box with polaroid memory prints, scented wax tablet, gourmet treats & custom name tag.',
        price: 1150,
        costPrice: 590,
        unit: 'hamper',
        isAvailable: true,
      },
      {
        id: 3,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Anniversary Keepsake Hamper',
        category: 'Anniversary Hampers',
        description:
          'Curated floral keepsake box featuring pressed dried bouquet, custom quote frame, jar candle & artisan delights.',
        price: 1450,
        costPrice: 760,
        unit: 'hamper',
        isAvailable: true,
      },
      {
        id: 4,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Baby Shower Blessing Basket',
        category: 'Milestone Hampers',
        description:
          'Handwoven cane basket with organic cotton wrap, handmade crochet keepsake, pastel ribbons & blessing card.',
        price: 1320,
        costPrice: 690,
        unit: 'basket',
        isAvailable: true,
      },
      {
        id: 5,
        businessId: STATIC_DEMO_BUSINESS_ID,
        name: 'Corporate & Festive Appreciation Hamper',
        category: 'Corporate & Festive',
        description:
          'Luxury eco-kraft magnetic box with brass coaster set, herbal infusion jar, artisan cookies & custom occasion sleeve.',
        price: 950,
        costPrice: 490,
        unit: 'hamper',
        isAvailable: true,
      },
    ],
    inventory: [
      {
        id: 1,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 1,
        name: 'Luxury Rigid Magnetic Gift Boxes',
        itemType: 'packaging',
        currentStock: 12,
        minStock: 30,
        unit: 'pcs',
        unitCost: 115,
        expiryDate: null,
      },
      {
        id: 2,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 3,
        name: 'Pressed Dried Flowers & Satin Ribbons',
        itemType: 'raw_material',
        currentStock: 18,
        minStock: 25,
        unit: 'sets',
        unitCost: 65,
        expiryDate: isoDay(180),
      },
      {
        id: 3,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 4,
        name: 'Hand-Poured Soy Wax Candles',
        itemType: 'raw_material',
        currentStock: 42,
        minStock: 18,
        unit: 'pcs',
        unitCost: 140,
        expiryDate: isoDay(240),
      },
      {
        id: 4,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 4,
        name: 'Brass Mini Diyas & Coaster Sets',
        itemType: 'raw_material',
        currentStock: 36,
        minStock: 15,
        unit: 'sets',
        unitCost: 155,
        expiryDate: null,
      },
      {
        id: 5,
        businessId: STATIC_DEMO_BUSINESS_ID,
        productId: null,
        supplierId: 1,
        name: 'Custom Calligraphed Occasion Cards',
        itemType: 'packaging',
        currentStock: 64,
        minStock: 25,
        unit: 'pcs',
        unitCost: 24,
        expiryDate: null,
      },
    ],
    inventoryMovements: [
      {
        id: 1,
        inventoryId: 1,
        changeAmount: -25,
        reason: 'Packed 25 Corporate & Festive Appreciation Hampers for TechNova HR',
        referenceType: 'production',
        createdAt: new Date().toISOString(),
      },
    ],
    customers: [
      {
        id: 1,
        name: 'Ananya & Karthik Wedding Events',
        phone: '+91 98491 55210',
        email: 'ananya.karthik@example.com',
        address: 'Jubilee Hills, Hyderabad',
        notes: 'Engagement & wedding return hampers — prefers ivory & coral satin theme.',
        totalSpent: 54000,
        pendingBalance: 9200,
      },
      {
        id: 2,
        name: 'Meera Birthday Celebrations',
        phone: '+91 90004 33190',
        email: 'meera.celebrations@example.com',
        address: 'Benz Circle, Vijayawada',
        notes: 'Orders customized birthday & return-gift boxes with custom photo polaroids.',
        totalSpent: 24800,
        pendingBalance: 3400,
      },
      {
        id: 3,
        name: 'Rohan Sharma',
        phone: '+91 99890 11882',
        email: 'rohan.sharma@example.com',
        address: 'Banjara Hills, Hyderabad',
        notes: 'Anniversary surprise hampers with hand-calligraphed notes.',
        totalSpent: 11600,
        pendingBalance: 0,
      },
      {
        id: 4,
        name: 'TechNova Corporate Gifting',
        phone: '+91 94902 99210',
        email: 'hr@technova.example',
        address: 'HITEC City, Hyderabad',
        notes: 'Quarterly employee milestone & festive gifting partner.',
        totalSpent: 48500,
        pendingBalance: 5400,
      },
    ],
    orders: [
      {
        id: 1,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 1,
        customerName: 'Ananya & Karthik Wedding Events',
        status: 'pending',
        paymentStatus: 'partial',
        totalAmount: 37000,
        dueDate: isoDay(1),
        deliveryStatus: 'scheduled',
        notes: '20 Engagement Trousseau Hampers — custom couple monogram tags & coral ribbons',
        customSpecs: { occasion: 'Engagement', ribbon: 'Coral Satin', cardText: 'Ananya & Karthik' },
        items: [
          {
            id: 1,
            orderId: 1,
            productId: 1,
            productName: 'Wedding & Engagement Trousseau Hamper',
            quantity: 20,
            unitPrice: 1850,
            subtotal: 37000,
          },
        ],
      },
      {
        id: 2,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 2,
        customerName: 'Meera Birthday Celebrations',
        status: 'in_progress',
        paymentStatus: 'pending',
        totalAmount: 13800,
        dueDate: isoDay(0),
        deliveryStatus: 'scheduled',
        notes: '12 Birthday Celebration Custom Boxes — pastel theme with photo polaroids',
        customSpecs: { occasion: '25th Birthday', theme: 'Pastel Peach & Lavender' },
        items: [
          {
            id: 2,
            orderId: 2,
            productId: 2,
            productName: 'Birthday Celebration Custom Box',
            quantity: 12,
            unitPrice: 1150,
            subtotal: 13800,
          },
        ],
      },
      {
        id: 3,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 3,
        customerName: 'Rohan Sharma',
        status: 'ready',
        paymentStatus: 'paid',
        totalAmount: 5800,
        dueDate: isoDay(0),
        deliveryStatus: 'pickup',
        notes: '4 Anniversary Keepsake Hampers — ready for evening pickup',
        customSpecs: { occasion: 'Anniversary', quoteFrame: 'Always & Forever' },
        items: [
          {
            id: 3,
            orderId: 3,
            productId: 3,
            productName: 'Anniversary Keepsake Hamper',
            quantity: 4,
            unitPrice: 1450,
            subtotal: 5800,
          },
        ],
      },
      {
        id: 4,
        businessId: STATIC_DEMO_BUSINESS_ID,
        customerId: 4,
        customerName: 'TechNova Corporate Gifting',
        status: 'delivered',
        paymentStatus: 'paid',
        totalAmount: 23750,
        dueDate: isoDay(-3),
        deliveryStatus: 'delivered',
        notes: '25 Corporate & Festive Appreciation Hampers delivered on schedule',
        customSpecs: {},
        items: [
          {
            id: 4,
            orderId: 4,
            productId: 5,
            productName: 'Corporate & Festive Appreciation Hamper',
            quantity: 25,
            unitPrice: 950,
            subtotal: 23750,
          },
        ],
      },
    ],
    employees: [
      {
        id: 1,
        name: 'DivyaSri Reddy',
        role: 'Hamper Stylist & Calligraphy Lead',
        phone: '+91 98482 41200',
        responsibility: 'Custom occasion color themes, handwritten calligraphy tags, floral arrangement',
        assignedTasks: ['Style 20 Ananya & Karthik Engagement Hampers', 'Write custom birthday cards'],
        status: 'active',
      },
      {
        id: 2,
        name: 'Harish Varma',
        role: 'Packaging & Quality Coordinator',
        phone: '+91 96521 77410',
        responsibility: 'Rigid box assembly, bubble-free eco crating, dispatch verification',
        assignedTasks: ['Prepare 12 Birthday Custom Boxes for Meera', 'Audit rigid box inventory'],
        status: 'active',
      },
    ],
    suppliers: [
      {
        id: 1,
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
        id: 2,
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
        id: 3,
        name: 'Kalamkari Ribbon & Dried Floral Guild (Sample Supplier)',
        category: 'Ribbons & Florals',
        contactPhone: '+91 97012 88320',
        location: 'Vijayawada, AP',
        productsSupplied: ['Pressed Dried Flowers & Satin Ribbons', 'Organic Cane Weaving Baskets'],
        avgUnitPrice: 65,
        leadTimeDays: 1,
        reliabilityScore: 96,
        isVerifiedDemo: true,
        notes: 'Hand-dyed coral, peach, and sage satin ribbons with dried florals.',
      },
      {
        id: 4,
        name: 'Nirmal Brass & Soy Candle Artisans (Sample Supplier)',
        category: 'Handmade Keepsakes',
        contactPhone: '+91 91210 44910',
        location: 'Warangal, TS',
        productsSupplied: ['Hand-Poured Soy Wax Candles', 'Brass Mini Diyas & Coaster Sets'],
        avgUnitPrice: 140,
        leadTimeDays: 2,
        reliabilityScore: 95,
        isVerifiedDemo: true,
        notes: 'Small-batch sandalwood & lavender soy candles + brass keepsakes.',
      },
    ],
    expenses: [
      {
        id: 1,
        category: 'packaging',
        description: 'Rigid Magnetic Gift Boxes & Calligraphy Stock',
        amount: 11200,
        expenseDate: isoDay(-12),
      },
      {
        id: 2,
        category: 'material',
        description: 'Soy Wax Candles, Brass Diyas & Dried Florals',
        amount: 14600,
        expenseDate: isoDay(-8),
      },
      {
        id: 3,
        category: 'material',
        description: 'Satin Ribbons & Pressed Floral Sets (+12% rush fee)',
        amount: 6400,
        expenseDate: isoDay(-4),
      },
    ],
    agents: [
      {
        id: 1,
        agentKey: 'orchestrator',
        name: 'Decision Orchestrator',
        responsibility: 'Coordinates all 8 specialists & waits for owner approval',
        status: 'waiting_approval',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 2,
        agentKey: 'inventory',
        name: 'Inventory Agent',
        responsibility: 'Monitors rigid boxes, ribbons, candles & threshold alerts',
        status: 'waiting_approval',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 3,
        agentKey: 'finance',
        name: 'Finance Agent',
        responsibility: 'Monitors profit margins, expenses & customer balances',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 4,
        agentKey: 'operations',
        name: 'Operations Agent',
        responsibility: 'Links custom occasion deadlines with hamper assembly capacity',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 5,
        agentKey: 'supplier',
        name: 'Supplier Agent',
        responsibility: 'Matches reliable local box & ribbon guilds for urgent restock',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 6,
        agentKey: 'prediction',
        name: 'Prediction Agent',
        responsibility: 'Projects 14-day wedding & birthday hamper demand',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 7,
        agentKey: 'customer',
        name: 'Customer Agent',
        responsibility: 'Prepares polite bilingual payment & occasion follow-ups',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
      {
        id: 8,
        agentKey: 'growth',
        name: 'Growth Agent',
        responsibility: 'Spots high-margin festive & corporate bundle opportunities',
        status: 'active',
        lastRunAt: new Date().toISOString(),
      },
    ],
    agentExecutions: [
      {
        id: 1,
        orchestrationId: 'orch-chervish-demo-01',
        agentKey: 'inventory',
        taskReceived: 'Audit custom gift box and ribbon stock against upcoming occasion orders.',
        dataAnalyzed: [
          'Luxury Rigid Magnetic Gift Boxes: 12 pcs left (min 30 pcs)',
          'Pressed Dried Flowers & Satin Ribbons: 18 sets left (min 25 sets)',
        ],
        findings:
          'Only 12 Rigid Magnetic Gift Boxes remain while 20 Engagement Hampers + 12 Birthday Boxes (32 total) are due in 48 hours.',
        connectionNote: 'Passed 40-box restock requirement to Prediction & Supplier Agents.',
        confidence: 97,
        mode: 'rule_based',
        status: 'completed',
        createdAt: new Date().toISOString(),
      },
    ],
    recommendations: [
      {
        id: 1,
        agentKey: 'inventory',
        title: 'Rigid Magnetic Gift Boxes will run short before tomorrow’s engagement batch',
        summary:
          'Only 12 boxes remain in studio stock (below your 30-box minimum) while 32 Wedding & Birthday hampers are due in 48 hours.',
        whyItMatters: 'Restocking today protects ₹50,800 in scheduled custom occasion orders.',
        impactEstimate: 'Protects ₹50,800 revenue',
        category: 'stock_alert',
      },
      {
        id: 2,
        agentKey: 'finance',
        title: 'Satin ribbon & floral sets cost 12% more on rush orders',
        summary: 'Buying small rush batches raised ribbon + dried floral set costs from ₹58 to ₹65.',
        whyItMatters: 'Pre-ordering monthly occasion bundles saves ₹700–₹1,600 per month.',
        impactEstimate: 'Save ₹1,200/mo on bundling',
        category: 'cost_alert',
      },
    ],
    approvalRequests: [
      {
        id: 1,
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
          inventoryId: 1,
          delta: 40,
          quantity: 40,
          totalCost: 4600,
          supplierName: 'Deccan Artisan Box & Print Studio (Sample Supplier)',
        },
        status: 'pending',
        createdAt: new Date().toISOString(),
      },
      {
        id: 2,
        agentKey: 'customer',
        actionType: 'payment_reminder',
        title: 'Send gentle payment reminder to Ananya & Karthik Wedding Events',
        suggestedAction:
          'Prepare a polite WhatsApp-style invoice note for ₹9,200 balance on their custom engagement hamper batch.',
        whyItMatters:
          'Collecting ₹9,200 due covers twice the cost of your upcoming 40-box packaging restock.',
        whatWillChange:
          'Prepares a ready-to-send message draft and logs the reminder in your Customer activity history.',
        payload: { customerId: 1, amount: 9200 },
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
        details: { name: 'Chervish' },
        createdAt: new Date().toISOString(),
      },
    ],
    predictions: [
      {
        id: 1,
        metricType: 'demand',
        title: '4-Week Occasion Gifting Revenue Forecast (Chervish)',
        forecastPeriod: 'Next 4 Weeks',
        historicalData: [
          { label: 'Wk -3', value: 46500 },
          { label: 'Wk -2', value: 51800 },
          { label: 'Wk -1', value: 57400 },
          { label: 'Current', value: 63200 },
        ],
        forecastData: [
          { label: 'Wk +1', value: 68400, lower: 63200, upper: 73600 },
          { label: 'Wk +2', value: 73900, lower: 67500, upper: 80300 },
          { label: 'Wk +3', value: 79800, lower: 71900, upper: 87700 },
        ],
        assumptions: [
          'Wedding, birthday & milestone hamper orders continue +12% week-on-week',
          'Rigid magnetic gift boxes & satin ribbon sets restocked within 24 hours',
        ],
        confidenceNote: 'High confidence (91%) based on 8 weeks of Chervish custom hamper orders.',
        riskLevel: 'medium',
      },
    ],
    simulations: [
      {
        id: 1,
        scenarioName: 'Chervish Occasion Season (+20% Capacity)',
        parameters: {
          productionChangePct: 20,
          supplierCostChangePct: 3,
          priceChangePct: 5,
          demandMultiplierPct: 22,
          newProductMonthlyRev: 22000,
        },
        baselineMetrics: { revenue: 196500, expenses: 98400, profit: 98100 },
        simulatedMetrics: { revenue: 269590, expenses: 121622, profit: 147968, profitDiff: 49868 },
        risks: ['Ensure studio shelf space for +40 rigid magnetic boxes before weekend dispatches'],
        summary: 'Scaling Chervish hamper capacity by 20% lifts monthly net profit by ₹49,868.',
        createdAt: new Date().toISOString(),
      },
    ],
    sustainabilityLogs: [
      {
        id: 1,
        metricType: 'packaging_waste',
        value: 110,
        unit: 'hampers',
        note: 'Replaced plastic wrap with reusable rigid keepsake boxes & shredded kraft',
        loggedDate: isoDay(-2),
      },
      {
        id: 2,
        metricType: 'material_waste',
        value: 2.4,
        unit: 'kg',
        note: 'Upcycled satin ribbon offcuts into mini favor bows',
        loggedDate: isoDay(-1),
      },
    ],
  };
}

export function runStaticCompanionReply(
  query: string,
  language: SupportedLanguage,
  summary?: WorkspaceSummary | null
): OrchestratorResponse {
  if (summary && summary.business.id !== STATIC_DEMO_BUSINESS_ID) {
    const bizName = summary.business.name;
    const lowStockNames = summary.inventory
      .filter((i) => i.currentStock <= i.minStock)
      .map((i) => `${i.name} (${i.currentStock} ${i.unit})`);
    const activeOrders = summary.orders.length;
    const revenue = summary.metrics.totalRevenue || 0;
    const profit = summary.metrics.netProfit || 0;

    const customReplies: Record<SupportedLanguage, string> = {
      en: `${bizName} workspace summary: You have ${activeOrders} recorded orders, ₹${revenue.toLocaleString('en-IN')} revenue, and ₹${profit.toLocaleString('en-IN')} net profit. ${
        lowStockNames.length > 0
          ? `Low stock alert on: ${lowStockNames.join(', ')}.`
          : `All ${summary.inventory.length} tracked stock items are healthy.`
      } Record new orders or expenses in Daily Work to get sharper forecasts.`,
      te: `${bizName} వ్యాపార వివరాలు: ప్రస్తుతం ${activeOrders} ఆర్డర్లు, ₹${revenue.toLocaleString('en-IN')} ఆదాయం మరియు ₹${profit.toLocaleString('en-IN')} నికర లాభం నమోదయ్యాయి. ${
        lowStockNames.length > 0
          ? `తక్కువ స్టాక్ హెచ్చరిక: ${lowStockNames.join(', ')}.`
          : `మీ స్టాక్ మొత్తం ఆరోగ్యంగా ఉంది.`
      }`,
      hi: `${bizName} वर्कस्पेस सारांश: आपके ${activeOrders} ऑर्डर, ₹${revenue.toLocaleString('en-IN')} आय और ₹${profit.toLocaleString('en-IN')} शुद्ध लाभ दर्ज हैं। ${
        lowStockNames.length > 0
          ? `कम स्टॉक चेतावनी: ${lowStockNames.join(', ')}।`
          : `आपका सारा स्टॉक अभी संतुलित है।`
      }`,
    };

    return {
      orchestrationId: `static_orch_${Date.now()}`,
      mode: 'rule_based',
      language,
      reply: customReplies[language] || customReplies.en,
      nextStepSuggestion: `Add orders, products, or stock items inside ${bizName} to unlock deeper predictions.`,
      orchestratorSummary: `Inventory, Finance, and Operations agents reviewed live ${bizName} records.`,
      agentSteps: [
        {
          agentKey: 'inventory',
          taskReceived: `Checked ${bizName} query: "${query.slice(0, 80)}"`,
          dataAnalyzed: summary.inventory.slice(0, 3).map((i) => `${i.name}: ${i.currentStock} ${i.unit}`),
          findings:
            lowStockNames.length > 0
              ? `Low stock detected for ${lowStockNames.join(', ')}.`
              : 'No urgent stock shortages right now.',
          connectionNote: 'Synced with Finance Guard.',
          confidence: 92,
        },
        {
          agentKey: 'finance',
          taskReceived: `Reviewed ${bizName} revenue & net profit`,
          dataAnalyzed: [`Revenue: ₹${revenue.toLocaleString('en-IN')}`, `Net profit: ₹${profit.toLocaleString('en-IN')}`],
          findings: `Active orders: ${activeOrders}; Pending customer dues: ₹${(summary.metrics.pendingPayments || 0).toLocaleString('en-IN')}.`,
          connectionNote: 'Updated owner summary.',
          confidence: 91,
        },
      ],
      proposedActions: [],
    };
  }

  const replies: Record<SupportedLanguage, string> = {
    en: `Based on Chervish's live studio records: Luxury Rigid Magnetic Gift Boxes are down to 12 pcs (below your 30-box minimum) while 20 Engagement Trousseau Hampers (₹37,000) and 12 Birthday Custom Boxes (₹13,800) are due within 48 hours. Approving the 40-box restock from Deccan Artisan Box Studio (₹4,600) and reminding Ananya & Karthik Events for ₹9,200 keeps every custom occasion delivery on schedule.`,
    te: `చెర్విష్ (Chervish) స్టూడియో వివరాల ప్రకారం: 20 ఎంగేజ్‌మెంట్ హ్యాంపర్లు (₹37,000) మరియు 12 బర్త్‌డే కస్టమ్ బాక్స్‌లు (₹13,800) 48 గంటల్లో డెలివరీ చేయాల్సి ఉంది, కానీ రిజిడ్ గిఫ్ట్ బాక్స్‌లు కేవలం 12 మాత్రమే ఉన్నాయి (కనీసం 30 అవసరం). డెక్కన్ ఆర్టిసన్ బాక్స్ స్టూడియో నుండి 40 బాక్స్‌ల ఆర్డర్ (₹4,600) ఆమోదిస్తే అన్ని ఆర్డర్లు సమయానికి పూర్తవుతాయి.`,
    hi: `चर्विश (Chervish) के लाइव स्टूडियो रिकॉर्ड के अनुसार: 20 एंगेजमेंट हैम्पर (₹37,000) और 12 बर्थडे कस्टम बॉक्स (₹13,800) अगले 48 घंटों में डिलीवर होने हैं, जबकि आपके पास केवल 12 रिजिड गिफ्ट बॉक्स बचे हैं (न्यूनतम 30 आवश्यक)। डेक्कन आर्टिसन बॉक्स स्टूडियो से 40 बॉक्स का ऑर्डर (₹4,600) मंज़ूर करने से हर कस्टमाइज़्ड ऑर्डर समय पर डिलीवर होगा।`,
  };

  return {
    orchestrationId: `static_orch_${Date.now()}`,
    mode: 'rule_based',
    language,
    reply: replies[language] || replies.en,
    nextStepSuggestion: 'Review pending approvals in AI Workforce to confirm the 40 rigid gift boxes restock.',
    orchestratorSummary:
      'Inventory Agent, Supplier Agent, Finance Agent, and Operations Agent coordinated on Chervish custom hamper readiness.',
    agentSteps: [
      {
        agentKey: 'inventory',
        taskReceived: `Analyzed query: "${query.slice(0, 80)}"`,
        dataAnalyzed: ['Luxury Rigid Magnetic Gift Boxes: 12 pcs', 'Pressed Dried Flowers & Ribbons: 18 sets'],
        findings: 'Need 32 rigid boxes for Engagement & Birthday orders due in 48 hours.',
        connectionNote: 'Passed vendor quote to Finance Agent.',
        confidence: 96,
      },
      {
        agentKey: 'finance',
        taskReceived: 'Validate cash impact of box restock',
        dataAnalyzed: ['Net profit: ₹98,100', 'Pending customer balances: ₹18,000'],
        findings: 'Restock cost ₹4,600 is easily covered; ₹9,200 due from Ananya & Karthik Events.',
        connectionNote: 'Prepared owner approval request.',
        confidence: 94,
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
  const baselineRevenue = summary.metrics.totalRevenue || 196500;
  const baselineExpenses = summary.metrics.totalExpenses || 98400;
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
    risks.push('Assembly capacity exceeds projected occasion bookings — avoid overstocking seasonal ribbons.');
  }
  if (payload.supplierCostChangePct > payload.priceChangePct + 5) {
    risks.push('Packaging & keepsake costs rising faster than hamper prices — introduce custom bundle tiers.');
  }
  if (risks.length === 0) {
    risks.push('Balanced studio output & occasion demand; confirm rigid box stock buffer ahead of weekends.');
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
  const base = summary.metrics.totalRevenue || 196500;
  return {
    id: Date.now(),
    metricType: 'demand',
    title: 'Refreshed 14-Day Occasion & Hamper Demand Projection',
    forecastPeriod: 'Next 14 Days',
    historicalData: [
      { label: 'Wk -3', value: Math.round(base * 0.62) },
      { label: 'Wk -2', value: Math.round(base * 0.74) },
      { label: 'Wk -1', value: Math.round(base * 0.88) },
      { label: 'Current', value: base },
    ],
    forecastData: [
      { label: 'Day +3', value: Math.round(base * 1.11), lower: Math.round(base * 1.02), upper: Math.round(base * 1.2) },
      { label: 'Day +7', value: Math.round(base * 1.26), lower: Math.round(base * 1.14), upper: Math.round(base * 1.38) },
      { label: 'Day +14', value: Math.round(base * 1.46), lower: Math.round(base * 1.31), upper: Math.round(base * 1.62) },
    ],
    assumptions: ['Includes upcoming engagement, birthday & custom corporate hamper orders'],
    confidenceNote: 'Updated from latest studio ledger snapshot.',
    riskLevel: summary.metrics.lowStockCount > 0 ? 'medium' : 'low',
  };
}

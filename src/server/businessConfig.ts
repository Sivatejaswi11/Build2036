export type BusinessCategoryKey =
  | 'food_bakery'
  | 'tailoring_fashion'
  | 'retail_grocery'
  | 'agriculture'
  | 'manufacturing'
  | 'handicrafts'
  | 'services'
  | 'home_based'
  | 'online'
  | 'hybrid';

export interface CategoryModuleBlueprint {
  key: BusinessCategoryKey;
  label: string;
  activeModules: string[];
  recommendedModules: string[];
  inventoryNoun: string;
  offeringNoun: string;
  customOrderHint: string;
  starterProducts: Array<{
    name: string;
    category: string;
    price: number;
    costPrice: number;
    unit: string;
    description: string;
  }>;
  starterInventory: Array<{
    name: string;
    itemType: 'raw_material' | 'finished_good' | 'packaging';
    currentStock: number;
    minStock: number;
    unit: string;
    unitCost: number;
    expiryDays?: number;
  }>;
}

export const CATEGORY_BLUEPRINTS: Record<BusinessCategoryKey, CategoryModuleBlueprint> = {
  food_bakery: {
    key: 'food_bakery',
    label: 'Food and Bakery',
    activeModules: ['orders', 'products', 'inventory', 'expiry_tracking', 'finance', 'customers', 'suppliers', 'sustainability'],
    recommendedModules: ['team', 'bulk_orders'],
    inventoryNoun: 'Ingredients & Packaging',
    offeringNoun: 'Menu & Baked Goods',
    customOrderHint: 'Batch size, dietary notes, or gift hamper box count',
    starterProducts: [
      { name: 'Signature Festive Gift Hamper', category: 'Hampers', price: 650, costPrice: 340, unit: 'box', description: 'Assorted artisanal bakes packed in eco kraft boxes' },
      { name: 'Cardamom Butter Biscuits', category: 'Biscuits', price: 240, costPrice: 115, unit: '500g pack', description: 'Slow-baked with cultured butter and green cardamom' },
    ],
    starterInventory: [
      { name: 'Cultured Butter', itemType: 'raw_material', currentStock: 12, minStock: 10, unit: 'kg', unitCost: 520, expiryDays: 14 },
      { name: 'Unbleached Wheat Flour', itemType: 'raw_material', currentStock: 45, minStock: 20, unit: 'kg', unitCost: 52, expiryDays: 60 },
      { name: 'Kraft Gift Boxes', itemType: 'packaging', currentStock: 60, minStock: 25, unit: 'pcs', unitCost: 28 },
    ],
  },
  tailoring_fashion: {
    key: 'tailoring_fashion',
    label: 'Tailoring and Fashion',
    activeModules: ['orders', 'measurements', 'products', 'inventory', 'finance', 'customers', 'team'],
    recommendedModules: ['suppliers', 'sustainability'],
    inventoryNoun: 'Fabrics, Threads & Trims',
    offeringNoun: 'Garments & Stitching Services',
    customOrderHint: 'Chest, waist, length measurements, fabric choice & trial date',
    starterProducts: [
      { name: 'Custom Handloom Kurta Stitching', category: 'Bespoke Tailoring', price: 950, costPrice: 320, unit: 'garment', description: 'Tailored to customer measurements with lining' },
      { name: 'Bridal Blouse & Embroidery', category: 'Occasion Wear', price: 2400, costPrice: 850, unit: 'garment', description: 'Custom fitting with hand-finished detailing' },
    ],
    starterInventory: [
      { name: 'Handloom Cotton Fabric', itemType: 'raw_material', currentStock: 40, minStock: 15, unit: 'meters', unitCost: 210 },
      { name: 'Silk Lining Material', itemType: 'raw_material', currentStock: 22, minStock: 10, unit: 'meters', unitCost: 140 },
    ],
  },
  retail_grocery: {
    key: 'retail_grocery',
    label: 'Retail and Grocery',
    activeModules: ['orders', 'products', 'inventory', 'suppliers', 'finance', 'customers', 'expiry_tracking'],
    recommendedModules: ['team', 'sustainability'],
    inventoryNoun: 'Shelf Stock & Staples',
    offeringNoun: 'Store Catalogue',
    customOrderHint: 'Home delivery slot or monthly kirana basket list',
    starterProducts: [
      { name: 'Cold-Pressed Groundnut Oil (1L)', category: 'Oils', price: 290, costPrice: 230, unit: 'bottle', description: 'Wood-pressed locally sourced groundnut oil' },
      { name: 'Sona Masoori Rice (10kg)', category: 'Staples', price: 620, costPrice: 510, unit: 'bag', description: 'Aged everyday cooking rice' },
    ],
    starterInventory: [
      { name: 'Sona Masoori Rice Bags', itemType: 'finished_good', currentStock: 30, minStock: 12, unit: 'bags', unitCost: 510, expiryDays: 180 },
      { name: 'Groundnut Oil Bottles', itemType: 'finished_good', currentStock: 24, minStock: 10, unit: 'bottles', unitCost: 230, expiryDays: 120 },
    ],
  },
  agriculture: {
    key: 'agriculture',
    label: 'Agriculture',
    activeModules: ['products', 'inventory', 'orders', 'finance', 'suppliers', 'sustainability'],
    recommendedModules: ['customers', 'team'],
    inventoryNoun: 'Seeds, Bio-Inputs & Harvest Stock',
    offeringNoun: 'Crops & Farm Produce',
    customOrderHint: 'Plot/crop batch, harvest grade & mandi delivery schedule',
    starterProducts: [
      { name: 'Organic Turmeric Harvest (Grade A)', category: 'Spices', price: 185, costPrice: 95, unit: 'kg', description: 'Sun-dried high-curcumin farm produce' },
      { name: 'Fresh Millets Pack', category: 'Grains', price: 110, costPrice: 55, unit: 'kg', description: 'Rain-fed foxtail and pearl millets' },
    ],
    starterInventory: [
      { name: 'Organic Compost & Bio-Input', itemType: 'raw_material', currentStock: 180, minStock: 60, unit: 'kg', unitCost: 18 },
      { name: 'Jute Harvest Sacks', itemType: 'packaging', currentStock: 85, minStock: 30, unit: 'sacks', unitCost: 34 },
    ],
  },
  manufacturing: {
    key: 'manufacturing',
    label: 'Manufacturing',
    activeModules: ['orders', 'products', 'inventory', 'suppliers', 'finance', 'team', 'sustainability'],
    recommendedModules: ['customers'],
    inventoryNoun: 'Raw Materials & Finished Units',
    offeringNoun: 'Manufactured Goods',
    customOrderHint: 'Batch number, quality check standard & dispatch date',
    starterProducts: [
      { name: 'Pressed Areca Leaf Plates (Pack of 100)', category: 'Eco Tableware', price: 420, costPrice: 230, unit: 'pack', description: 'Biodegradable heat-pressed plates' },
    ],
    starterInventory: [
      { name: 'Natural Fallen Areca Sheaths', itemType: 'raw_material', currentStock: 400, minStock: 150, unit: 'sheets', unitCost: 4 },
      { name: 'Shrink-Free Paper Wraps', itemType: 'packaging', currentStock: 90, minStock: 40, unit: 'rolls', unitCost: 65 },
    ],
  },
  handicrafts: {
    key: 'handicrafts',
    label: 'Handicrafts',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance', 'sustainability'],
    recommendedModules: ['suppliers', 'team'],
    inventoryNoun: 'Craft Materials & Art Pieces',
    offeringNoun: 'Handmade Collections',
    customOrderHint: 'Artisan finish, custom color/engraving & safe crating',
    starterProducts: [
      { name: 'Hand-Painted Terracotta Lamp Set', category: 'Home Decor', price: 780, costPrice: 310, unit: 'set', description: 'Kiln-fired clay crafted by local artisans' },
    ],
    starterInventory: [
      { name: 'Refined Natural River Clay', itemType: 'raw_material', currentStock: 95, minStock: 35, unit: 'kg', unitCost: 32 },
      { name: 'Natural Mineral Pigments', itemType: 'raw_material', currentStock: 14, minStock: 5, unit: 'kg', unitCost: 260 },
    ],
  },
  services: {
    key: 'services',
    label: 'Services',
    activeModules: ['orders', 'products', 'customers', 'team', 'finance'],
    recommendedModules: ['inventory', 'suppliers'],
    inventoryNoun: 'Service Consumables & Tools',
    offeringNoun: 'Services & Bookings',
    customOrderHint: 'Appointment date, service technician & location',
    starterProducts: [
      { name: 'Standard Home Appliance Service Visit', category: 'Maintenance', price: 499, costPrice: 180, unit: 'visit', description: 'Complete inspection and cleaning visit' },
    ],
    starterInventory: [
      { name: 'Standard Spare Seal & Filter Kit', itemType: 'raw_material', currentStock: 18, minStock: 6, unit: 'kits', unitCost: 145 },
    ],
  },
  home_based: {
    key: 'home_based',
    label: 'Home-Based Business',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance'],
    recommendedModules: ['suppliers', 'sustainability'],
    inventoryNoun: 'Supplies & Packaging',
    offeringNoun: 'Homemade Offerings',
    customOrderHint: 'Pickup time or neighborhood delivery note',
    starterProducts: [
      { name: 'Homemade Mango Avakaya Pickle (500g)', category: 'Pickles & Preserves', price: 320, costPrice: 145, unit: 'jar', description: 'Traditional sun-cured small batch pickle' },
    ],
    starterInventory: [
      { name: 'Glass Mason Jars (500g)', itemType: 'packaging', currentStock: 42, minStock: 15, unit: 'jars', unitCost: 35 },
    ],
  },
  online: {
    key: 'online',
    label: 'Online Business',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance', 'suppliers'],
    recommendedModules: ['team', 'sustainability'],
    inventoryNoun: 'Dispatch Stock & Mailers',
    offeringNoun: 'Online Catalogue',
    customOrderHint: 'Courier tracking ID & shipping pin code',
    starterProducts: [
      { name: 'Curated Wellness Tea Box', category: 'D2C Bundles', price: 540, costPrice: 220, unit: 'box', description: 'Packed ready for pan-India courier dispatch' },
    ],
    starterInventory: [
      { name: 'Corrugated Shipping Boxes', itemType: 'packaging', currentStock: 75, minStock: 25, unit: 'boxes', unitCost: 22 },
    ],
  },
  hybrid: {
    key: 'hybrid',
    label: 'Custom and Hybrid Business',
    activeModules: ['orders', 'products', 'inventory', 'customers', 'finance', 'suppliers', 'team', 'sustainability'],
    recommendedModules: [],
    inventoryNoun: 'Stock & Materials',
    offeringNoun: 'Products & Services',
    customOrderHint: 'Order specifications, delivery mode & team notes',
    starterProducts: [
      { name: 'Custom Combo Package', category: 'Featured', price: 500, costPrice: 250, unit: 'unit', description: 'Flexible product + service offering' },
    ],
    starterInventory: [
      { name: 'Primary Operational Supplies', itemType: 'raw_material', currentStock: 25, minStock: 10, unit: 'units', unitCost: 120 },
    ],
  },
};

export const AGENT_DEFINITIONS = [
  {
    agentKey: 'finance',
    name: 'Finance Agent',
    responsibility: 'Tracks revenue, expenses, cash balance, profit margins, and budget headroom.',
  },
  {
    agentKey: 'inventory',
    name: 'Inventory Agent',
    responsibility: 'Monitors raw materials, finished stock, minimum thresholds, and expiry dates.',
  },
  {
    agentKey: 'operations',
    name: 'Operations Agent',
    responsibility: 'Coordinates daily orders, delivery deadlines, production readiness, and staff tasks.',
  },
  {
    agentKey: 'customer',
    name: 'Customer Agent',
    responsibility: 'Identifies loyal buyers, overdue receivables, and personalized follow-up drafts.',
  },
  {
    agentKey: 'supplier',
    name: 'Supplier Agent',
    responsibility: 'Compares vendor prices, delivery lead times, reliability, and prepares purchase requests.',
  },
  {
    agentKey: 'prediction',
    name: 'Prediction Agent',
    responsibility: 'Forecasts upcoming demand, stock depletion dates, and seasonal cash flow shifts.',
  },
  {
    agentKey: 'growth',
    name: 'Growth Agent',
    responsibility: 'Spots high-margin bundles, bulk buying savings, and new regional opportunities.',
  },
  {
    agentKey: 'orchestrator',
    name: 'Decision Orchestrator',
    responsibility: 'Routes tasks across agents, resolves trade-offs, and prepares clear owner approvals.',
  },
] as const;

export function getBlueprintForCategory(category: string): CategoryModuleBlueprint {
  const key = (category in CATEGORY_BLUEPRINTS ? category : 'hybrid') as BusinessCategoryKey;
  return CATEGORY_BLUEPRINTS[key];
}

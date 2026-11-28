import {
  pgTable,
  serial,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash'),
  role: text('role').notNull().default('owner'),
  preferredLanguage: text('preferred_language').notNull().default('en'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businesses = pgTable('businesses', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  secondaryCategories: jsonb('secondary_categories').$type<string[]>().default([]).notNull(),
  location: text('location').notNull().default(''),
  teamSize: text('team_size').notNull().default('1-5'),
  primaryOffering: text('primary_offering').notNull().default(''),
  primaryChallenge: text('primary_challenge').notNull().default(''),
  language: text('language').notNull().default('en'),
  currency: text('currency').notNull().default('INR'),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const businessSettings = pgTable('business_settings', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  activeModules: jsonb('active_modules').$type<string[]>().default([]).notNull(),
  recommendedModules: jsonb('recommended_modules').$type<string[]>().default([]).notNull(),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  advancedMode: boolean('advanced_mode').notNull().default(false),
  sustainabilityEnabled: boolean('sustainability_enabled').notNull().default(true),
  voiceEnabled: boolean('voice_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('General'),
  description: text('description').notNull().default(''),
  price: doublePrecision('price').notNull().default(0),
  costPrice: doublePrecision('cost_price').notNull().default(0),
  unit: text('unit').notNull().default('unit'),
  isAvailable: boolean('is_available').notNull().default(true),
  customAttributes: jsonb('custom_attributes').$type<Record<string, string>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const suppliers = pgTable('suppliers', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  category: text('category').notNull().default('Ingredients & Materials'),
  contactPhone: text('contact_phone').notNull().default(''),
  location: text('location').notNull().default(''),
  productsSupplied: jsonb('products_supplied').$type<string[]>().default([]).notNull(),
  avgUnitPrice: doublePrecision('avg_unit_price').notNull().default(0),
  leadTimeDays: integer('lead_time_days').notNull().default(2),
  reliabilityScore: integer('reliability_score').notNull().default(90),
  isVerifiedDemo: boolean('is_verified_demo').notNull().default(false),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const inventory = pgTable('inventory', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  supplierId: integer('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  itemType: text('item_type').notNull().default('raw_material'),
  currentStock: doublePrecision('current_stock').notNull().default(0),
  minStock: doublePrecision('min_stock').notNull().default(10),
  unit: text('unit').notNull().default('kg'),
  unitCost: doublePrecision('unit_cost').notNull().default(0),
  expiryDate: text('expiry_date'),
  lastUpdated: timestamp('last_updated').defaultNow().notNull(),
});

export const inventoryMovements = pgTable('inventory_movements', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  inventoryId: integer('inventory_id')
    .references(() => inventory.id, { onDelete: 'cascade' })
    .notNull(),
  changeAmount: doublePrecision('change_amount').notNull(),
  reason: text('reason').notNull(),
  referenceType: text('reference_type').notNull().default('manual'),
  referenceId: integer('reference_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const customers = pgTable('customers', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  address: text('address').notNull().default(''),
  notes: text('notes').notNull().default(''),
  totalSpent: doublePrecision('total_spent').notNull().default(0),
  pendingBalance: doublePrecision('pending_balance').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  customerId: integer('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  status: text('status').notNull().default('pending'),
  paymentStatus: text('payment_status').notNull().default('pending'),
  totalAmount: doublePrecision('total_amount').notNull().default(0),
  dueDate: text('due_date').notNull(),
  deliveryStatus: text('delivery_status').notNull().default('scheduled'),
  notes: text('notes').notNull().default(''),
  customSpecs: jsonb('custom_specs').$type<Record<string, string>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  quantity: doublePrecision('quantity').notNull().default(1),
  unitPrice: doublePrecision('unit_price').notNull().default(0),
  subtotal: doublePrecision('subtotal').notNull().default(0),
});

export const employees = pgTable('employees', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  phone: text('phone').notNull().default(''),
  responsibility: text('responsibility').notNull().default(''),
  assignedTasks: jsonb('assigned_tasks').$type<string[]>().default([]).notNull(),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull().default('material'),
  description: text('description').notNull(),
  amount: doublePrecision('amount').notNull().default(0),
  expenseDate: text('expense_date').notNull(),
  supplierId: integer('supplier_id').references(() => suppliers.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(),
  category: text('category').notNull(),
  amount: doublePrecision('amount').notNull().default(0),
  description: text('description').notNull(),
  referenceType: text('reference_type').notNull().default('manual'),
  referenceId: integer('reference_id'),
  transactionDate: text('transaction_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const agents = pgTable('agents', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  agentKey: text('agent_key').notNull(),
  name: text('name').notNull(),
  responsibility: text('responsibility').notNull(),
  status: text('status').notNull().default('idle'),
  lastRunAt: timestamp('last_run_at').defaultNow().notNull(),
});

export const agentExecutions = pgTable('agent_executions', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  orchestrationId: text('orchestration_id').notNull(),
  agentKey: text('agent_key').notNull(),
  taskReceived: text('task_received').notNull(),
  dataAnalyzed: jsonb('data_analyzed').$type<string[]>().default([]).notNull(),
  findings: text('findings').notNull(),
  connectionNote: text('connection_note').notNull().default(''),
  confidence: doublePrecision('confidence').notNull().default(0.85),
  mode: text('mode').notNull().default('gemini'),
  status: text('status').notNull().default('completed'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const recommendations = pgTable('recommendations', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  agentKey: text('agent_key').notNull(),
  title: text('title').notNull(),
  summary: text('summary').notNull(),
  whyItMatters: text('why_it_matters').notNull(),
  impactEstimate: text('impact_estimate').notNull().default(''),
  category: text('category').notNull().default('insight'),
  isDismissed: boolean('is_dismissed').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const approvalRequests = pgTable('approval_requests', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  agentKey: text('agent_key').notNull(),
  actionType: text('action_type').notNull(),
  title: text('title').notNull(),
  suggestedAction: text('suggested_action').notNull(),
  whyItMatters: text('why_it_matters').notNull(),
  whatWillChange: text('what_will_change').notNull(),
  payload: jsonb('payload').$type<Record<string, unknown>>().default({}).notNull(),
  status: text('status').notNull().default('pending'),
  decidedBy: integer('decided_by').references(() => users.id, { onDelete: 'set null' }),
  decidedAt: timestamp('decided_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  actorType: text('actor_type').notNull().default('owner'),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: integer('entity_id'),
  details: jsonb('details').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const predictions = pgTable('predictions', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  metricType: text('metric_type').notNull(),
  title: text('title').notNull(),
  forecastPeriod: text('forecast_period').notNull(),
  historicalData: jsonb('historical_data').$type<Array<{ label: string; value: number }>>().default([]).notNull(),
  forecastData: jsonb('forecast_data').$type<Array<{ label: string; value: number; lower: number; upper: number }>>().default([]).notNull(),
  assumptions: jsonb('assumptions').$type<string[]>().default([]).notNull(),
  confidenceNote: text('confidence_note').notNull().default(''),
  riskLevel: text('risk_level').notNull().default('moderate'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const simulations = pgTable('simulations', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  scenarioName: text('scenario_name').notNull(),
  parameters: jsonb('parameters').$type<Record<string, number | string>>().default({}).notNull(),
  baselineMetrics: jsonb('baseline_metrics').$type<Record<string, number>>().default({}).notNull(),
  simulatedMetrics: jsonb('simulated_metrics').$type<Record<string, number>>().default({}).notNull(),
  risks: jsonb('risks').$type<string[]>().default([]).notNull(),
  summary: text('summary').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sustainabilityLogs = pgTable('sustainability_logs', {
  id: serial('id').primaryKey(),
  businessId: integer('business_id')
    .references(() => businesses.id, { onDelete: 'cascade' })
    .notNull(),
  metricType: text('metric_type').notNull(),
  value: doublePrecision('value').notNull().default(0),
  unit: text('unit').notNull().default('kg'),
  note: text('note').notNull().default(''),
  loggedDate: text('logged_date').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

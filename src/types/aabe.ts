export type SupportedLanguage = 'en' | 'te' | 'hi';

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: string;
  preferredLanguage: SupportedLanguage;
}

export interface BusinessRecord {
  id: number;
  ownerId: number;
  name: string;
  category: string;
  secondaryCategories: string[];
  location: string;
  teamSize: string;
  primaryOffering: string;
  primaryChallenge: string;
  language: SupportedLanguage;
  currency: string;
  isDemo: boolean;
}

export interface BusinessSettingsRecord {
  id: number;
  businessId: number;
  activeModules: string[];
  recommendedModules: string[];
  onboardingCompleted: boolean;
  advancedMode: boolean;
  sustainabilityEnabled: boolean;
  voiceEnabled: boolean;
}

export interface BusinessBlueprint {
  key: string;
  label: string;
  activeModules: string[];
  recommendedModules: string[];
  inventoryNoun: string;
  offeringNoun: string;
  customOrderHint: string;
}

export interface OrderItemRecord {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface OrderRecord {
  id: number;
  businessId: number;
  customerId: number | null;
  customerName: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  dueDate: string;
  deliveryStatus: string;
  notes: string;
  customSpecs: Record<string, string>;
  items: OrderItemRecord[];
}

export interface ProductRecord {
  id: number;
  businessId: number;
  name: string;
  category: string;
  description: string;
  price: number;
  costPrice: number;
  unit: string;
  isAvailable: boolean;
}

export interface InventoryRecord {
  id: number;
  businessId: number;
  productId: number | null;
  supplierId: number | null;
  name: string;
  itemType: string;
  currentStock: number;
  minStock: number;
  unit: string;
  unitCost: number;
  expiryDate: string | null;
}

export interface InventoryMovementRecord {
  id: number;
  inventoryId: number;
  changeAmount: number;
  reason: string;
  referenceType: string;
  createdAt: string;
}

export interface CustomerRecord {
  id: number;
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  totalSpent: number;
  pendingBalance: number;
}

export interface SupplierRecord {
  id: number;
  name: string;
  category: string;
  contactPhone: string;
  location: string;
  productsSupplied: string[];
  avgUnitPrice: number;
  leadTimeDays: number;
  reliabilityScore: number;
  isVerifiedDemo: boolean;
  notes: string;
}

export interface EmployeeRecord {
  id: number;
  name: string;
  role: string;
  phone: string;
  responsibility: string;
  assignedTasks: string[];
  status: string;
}

export interface ExpenseRecord {
  id: number;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
}

export interface AgentRecord {
  id: number;
  agentKey: string;
  name: string;
  responsibility: string;
  status: string;
  lastRunAt: string;
}

export interface AgentExecutionRecord {
  id: number;
  orchestrationId: string;
  agentKey: string;
  taskReceived: string;
  dataAnalyzed: string[];
  findings: string;
  connectionNote: string;
  confidence: number;
  mode: string;
  status: string;
  createdAt: string;
}

export interface RecommendationRecord {
  id: number;
  agentKey: string;
  title: string;
  summary: string;
  whyItMatters: string;
  impactEstimate: string;
  category: string;
}

export interface ApprovalRequestRecord {
  id: number;
  agentKey: string;
  actionType: string;
  title: string;
  suggestedAction: string;
  whyItMatters: string;
  whatWillChange: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AuditLogRecord {
  id: number;
  actorType: string;
  action: string;
  entityType: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface PredictionRecord {
  id: number;
  metricType: string;
  title: string;
  forecastPeriod: string;
  historicalData: Array<{ label: string; value: number }>;
  forecastData: Array<{ label: string; value: number; lower: number; upper: number }>;
  assumptions: string[];
  confidenceNote: string;
  riskLevel: string;
}

export interface SimulationRecord {
  id: number;
  scenarioName: string;
  parameters: Record<string, number>;
  baselineMetrics: { revenue: number; expenses: number; profit: number };
  simulatedMetrics: { revenue: number; expenses: number; profit: number; profitDiff: number };
  risks: string[];
  summary: string;
  createdAt: string;
}

export interface SustainabilityLogRecord {
  id: number;
  metricType: string;
  value: number;
  unit: string;
  note: string;
  loggedDate: string;
}

export interface WorkspaceSummary {
  business: BusinessRecord;
  settings: BusinessSettingsRecord;
  blueprint: BusinessBlueprint;
  metrics: {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    pendingPayments: number;
    lowStockCount: number;
    activeOrdersCount: number;
    pendingApprovalsCount: number;
    totalCustomers: number;
    totalProducts: number;
  };
  financialSeries: Array<{ date: string; revenue: number; expense: number }>;
  products: ProductRecord[];
  inventory: InventoryRecord[];
  inventoryMovements: InventoryMovementRecord[];
  customers: CustomerRecord[];
  orders: OrderRecord[];
  employees: EmployeeRecord[];
  suppliers: SupplierRecord[];
  expenses: ExpenseRecord[];
  agents: AgentRecord[];
  agentExecutions: AgentExecutionRecord[];
  recommendations: RecommendationRecord[];
  approvalRequests: ApprovalRequestRecord[];
  auditLogs: AuditLogRecord[];
  predictions: PredictionRecord[];
  simulations: SimulationRecord[];
  sustainabilityLogs: SustainabilityLogRecord[];
}

export interface OrchestratorResponse {
  orchestrationId: string;
  mode: 'gemini' | 'rule_based';
  language: SupportedLanguage;
  reply: string;
  nextStepSuggestion: string;
  orchestratorSummary: string;
  agentSteps: Array<{
    agentKey: string;
    taskReceived: string;
    dataAnalyzed: string[];
    findings: string;
    connectionNote: string;
    confidence: number;
  }>;
  proposedActions: Array<{
    actionType: string;
    title: string;
    suggestedAction: string;
    whyItMatters: string;
    whatWillChange: string;
  }>;
}

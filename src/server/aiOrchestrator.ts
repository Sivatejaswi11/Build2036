import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { eq, desc } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  businesses,
  orders,
  inventory,
  products,
  customers,
  suppliers,
  expenses,
  transactions,
  employees,
  approvalRequests,
  agentExecutions,
  recommendations,
  auditLogs,
} from '../db/schema.ts';

export type SupportedLanguage = 'en' | 'te' | 'hi';

export interface AgentStepResult {
  agentKey: string;
  taskReceived: string;
  dataAnalyzed: string[];
  findings: string;
  connectionNote: string;
  confidence: number;
}

export interface ProposedApprovalAction {
  actionType: 'purchase_request' | 'payment_reminder' | 'stock_adjustment' | 'customer_message' | 'task_assignment';
  title: string;
  suggestedAction: string;
  whyItMatters: string;
  whatWillChange: string;
  payload: Record<string, unknown>;
}

export interface OrchestratorResponse {
  orchestrationId: string;
  mode: 'gemini' | 'rule_based';
  language: SupportedLanguage;
  reply: string;
  nextStepSuggestion: string;
  orchestratorSummary: string;
  agentSteps: AgentStepResult[];
  proposedActions: ProposedApprovalAction[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function gatherBusinessContext(businessId: number) {
  const [bizRows, orderRows, invRows, prodRows, custRows, supRows, expRows, txRows, empRows, pendingApprovals] =
    await Promise.all([
      db.select().from(businesses).where(eq(businesses.id, businessId)).limit(1),
      db.select().from(orders).where(eq(orders.businessId, businessId)).orderBy(desc(orders.id)).limit(15),
      db.select().from(inventory).where(eq(inventory.businessId, businessId)),
      db.select().from(products).where(eq(products.businessId, businessId)),
      db.select().from(customers).where(eq(customers.businessId, businessId)),
      db.select().from(suppliers).where(eq(suppliers.businessId, businessId)),
      db.select().from(expenses).where(eq(expenses.businessId, businessId)).orderBy(desc(expenses.id)).limit(15),
      db.select().from(transactions).where(eq(transactions.businessId, businessId)).orderBy(desc(transactions.id)).limit(20),
      db.select().from(employees).where(eq(employees.businessId, businessId)),
      db.select().from(approvalRequests).where(eq(approvalRequests.businessId, businessId)).orderBy(desc(approvalRequests.id)).limit(10),
    ]);

  const biz = bizRows[0];
  const totalRevenue = txRows.filter((t) => t.type === 'revenue' || t.type === 'payment_received').reduce((s, t) => s + t.amount, 0);
  const totalExpenses = txRows.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const pendingReceivables = custRows.reduce((s, c) => s + c.pendingBalance, 0);
  const lowStockItems = invRows.filter((i) => i.currentStock <= i.minStock);
  const activeOrders = orderRows.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');

  return {
    business: biz,
    metrics: {
      totalRevenue,
      totalExpenses,
      netSurplus: totalRevenue - totalExpenses,
      pendingReceivables,
      lowStockCount: lowStockItems.length,
      activeOrderCount: activeOrders.length,
    },
    lowStockItems,
    activeOrders,
    products: prodRows,
    customers: custRows,
    suppliers: supRows,
    recentExpenses: expRows,
    employees: empRows,
    pendingApprovals: pendingApprovals.filter((a) => a.status === 'pending'),
  };
}

function buildDeterministicOrchestration(
  query: string,
  language: SupportedLanguage,
  ctx: Awaited<ReturnType<typeof gatherBusinessContext>>,
  orchestrationId: string
): OrchestratorResponse {
  const q = query.toLowerCase();
  const bizName = ctx.business?.name || 'Your Business';
  const lowNames = ctx.lowStockItems.map((i) => `${i.name} (${i.currentStock} ${i.unit})`).join(', ');
  const activeValue = ctx.activeOrders.reduce((s, o) => s + o.totalAmount, 0);
  const topProduct = [...ctx.products].sort((a, b) => (b.price - b.costPrice) - (a.price - a.costPrice))[0];
  const bestSupplier = [...ctx.suppliers].sort((a, b) => a.avgUnitPrice - b.avgUnitPrice)[0];

  const isStockQuery = /stock|butter|box|boxes|ribbon|candle|inventory|restock|thakkuva|సరుకు|स्टॉक|कम|material/.test(q);
  const isFinanceQuery = /earn|profit|money|expense|cost|budget|afford|లాభం|ఖర్చు|लाभ|खर्च|पैसा|कमाई/.test(q);
  const isOrderQuery = /order|hamper|hampers|wedding|birthday|occasion|deliver|pending|tomorrow|kal|ఆర్డర్|ऑर्डर|डिलीवरी/.test(q);

  const steps: AgentStepResult[] = [
    {
      agentKey: 'inventory',
      taskReceived: 'Check live stock levels against minimum safety thresholds.',
      dataAnalyzed: ctx.lowStockItems.length
        ? ctx.lowStockItems.map((i) => `${i.name}: ${i.currentStock}/${i.minStock} ${i.unit}`)
        : ['All tracked stock items are above minimum thresholds'],
      findings: ctx.lowStockItems.length
        ? `${ctx.lowStockItems.length} item(s) need attention: ${lowNames}.`
        : 'Stock levels are currently healthy across tracked materials.',
      connectionNote: 'Shared stock readiness with Operations and Supplier Agents.',
      confidence: 0.94,
    },
    {
      agentKey: 'operations',
      taskReceived: 'Review active orders and upcoming delivery deadlines.',
      dataAnalyzed: [`${ctx.activeOrders.length} active orders totaling ₹${Math.round(activeValue).toLocaleString('en-IN')}`],
      findings: ctx.activeOrders.length
        ? `${ctx.activeOrders.length} active orders are in queue (${ctx.activeOrders.slice(0, 2).map((o) => o.customerName).join(', ')}).`
        : 'No pending orders are at risk right now.',
      connectionNote: 'Linked active order demand with Finance and Inventory checks.',
      confidence: 0.92,
    },
    {
      agentKey: 'finance',
      taskReceived: 'Calculate recorded revenue, expenses, and pending customer payments.',
      dataAnalyzed: [
        `Recorded revenue: ₹${Math.round(ctx.metrics.totalRevenue).toLocaleString('en-IN')}`,
        `Recorded expenses: ₹${Math.round(ctx.metrics.totalExpenses).toLocaleString('en-IN')}`,
        `Pending dues: ₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')}`,
      ],
      findings: `Net recorded surplus stands at ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')} with ₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')} waiting from customers.`,
      connectionNote: 'Provided safe spending margin to Decision Orchestrator.',
      confidence: 0.95,
    },
  ];

  if (isStockQuery || ctx.lowStockItems.length > 0) {
    steps.push({
      agentKey: 'supplier',
      taskReceived: 'Identify fastest and most cost-effective supplier option.',
      dataAnalyzed: bestSupplier
        ? [`${bestSupplier.name} · ₹${bestSupplier.avgUnitPrice} avg · ${bestSupplier.leadTimeDays}d lead time`]
        : ['No suppliers saved yet'],
      findings: bestSupplier
        ? `${bestSupplier.name} offers the best turnaround (${bestSupplier.leadTimeDays} day lead time).`
        : 'Add a supplier record to compare restock quotes automatically.',
      connectionNote: 'Prepared supplier option for owner approval.',
      confidence: 0.88,
    });
  } else if (topProduct) {
    steps.push({
      agentKey: 'growth',
      taskReceived: 'Evaluate highest-margin product opportunity.',
      dataAnalyzed: [`${topProduct.name}: Margin ₹${Math.round(topProduct.price - topProduct.costPrice)} per ${topProduct.unit}`],
      findings: `${topProduct.name} brings the strongest unit profit (₹${Math.round(topProduct.price - topProduct.costPrice)}/${topProduct.unit}).`,
      connectionNote: 'Recommended prioritizing high-margin items in upcoming bundles.',
      confidence: 0.87,
    });
  }

  let reply = '';
  let nextStep = '';

  if (language === 'te') {
    if (isStockQuery && ctx.lowStockItems.length > 0) {
      reply = `${bizName}లో ప్రస్తుతం ${lowNames} నిల్వ తక్కువగా ఉంది. ${ctx.activeOrders.length} యాక్టివ్ ఆర్డర్లు (₹${Math.round(activeValue).toLocaleString('en-IN')}) ఉన్నాయి కాబట్టి వెంటనే రీస్టాక్ చేయడం మంచిది.`;
      nextStep = 'కింద ఉన్న అప్రూవల్ విభాగంలో సప్లయర్ రీస్టాక్ అభ్యర్థనను ఆమోదించండి.';
    } else if (isFinanceQuery) {
      reply = `${bizName}లో ఇప్పటివరకు నమోదైన ఆదాయం ₹${Math.round(ctx.metrics.totalRevenue).toLocaleString('en-IN')}, ఖర్చులు ₹${Math.round(ctx.metrics.totalExpenses).toLocaleString('en-IN')}, నికర మిగులు ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')} గా ఉంది. కస్టమర్ల నుండి రావాల్సిన బకాయి ₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')}.`;
      nextStep = 'బాకీ ఉన్న కస్టమర్లకు సున్నితమైన రిమైండర్ పంపండి లేదా డిజిటల్ ట్విన్‌లో పెరుగుదలను పరీక్షించండి.';
    } else if (isOrderQuery) {
      reply = `ప్రస్తుతం ${ctx.activeOrders.length} ఆర్డర్లు సిద్ధం అవుతున్నాయి (మొత్తం విలువ ₹${Math.round(activeValue).toLocaleString('en-IN')}). ${ctx.lowStockItems.length > 0 ? `${lowNames} తక్కువగా ఉన్నందున రీస్టాక్ గమనించండి.` : 'స్టాక్ స్థితి బాగానే ఉంది.'}`;
      nextStep = 'డైలీ వర్క్‌లోని ఆర్డర్స్ ట్యాబ్‌లో స్థితిని అప్‌డేట్ చేయండి.';
    } else {
      reply = `${bizName} ఈరోజు మంచి స్థితిలో ఉంది: ${ctx.activeOrders.length} యాక్టివ్ ఆర్డర్లు, ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')} నికర మిగులు, మరియు ${ctx.lowStockItems.length} తక్కువ స్టాక్ హెచ్చరికలు ఉన్నాయి.`;
      nextStep = ctx.lowStockItems.length > 0 ? 'తక్కువగా ఉన్న సరుకు రీస్టాక్ ప్రతిపాదనను సమీక్షించండి.' : 'వ్యాపార వృద్ధి కోసం డిజిటల్ ట్విన్‌ని ప్రయత్నించండి.';
    }
  } else if (language === 'hi') {
    if (isStockQuery && ctx.lowStockItems.length > 0) {
      reply = `${bizName} में अभी ${lowNames} का स्टॉक कम है। आपके पास ${ctx.activeOrders.length} सक्रिय ऑर्डर (₹${Math.round(activeValue).toLocaleString('en-IN')}) हैं, इसलिए समय पर रीस्टॉक करना ज़रूरी है।`;
      nextStep = 'नीचे दिए गए अनुमोदन कार्ड में सप्लायर ऑर्डर की समीक्षा करें।';
    } else if (isFinanceQuery) {
      reply = `${bizName} की दर्ज आय ₹${Math.round(ctx.metrics.totalRevenue).toLocaleString('en-IN')}, खर्च ₹${Math.round(ctx.metrics.totalExpenses).toLocaleString('en-IN')} और शुद्ध बचत ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')} है। ग्राहकों से ₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')} बकाया हैं।`;
      nextStep = 'बकाया भुगतान का रिमाइंडर भेजें या डिजिटल ट्विन में उत्पादन बढ़ाकर लाभ जांचें।';
    } else if (isOrderQuery) {
      reply = `अभी ${ctx.activeOrders.length} ऑर्डर (कुल ₹${Math.round(activeValue).toLocaleString('en-IN')}) तैयार हो रहे हैं। ${ctx.lowStockItems.length > 0 ? `ध्यान दें: ${lowNames} कम है।` : 'सभी सामग्री पर्याप्त हैं।'}`;
      nextStep = 'दैनिक कार्य के ऑर्डर अनुभाग में डिलीवरी स्थिति अपडेट करें।';
    } else {
      reply = `${bizName} का आज का सारांश: ${ctx.activeOrders.length} सक्रिय ऑर्डर, ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')} दर्ज बचत, और ${ctx.lowStockItems.length} कम स्टॉक अलर्ट।`;
      nextStep = ctx.lowStockItems.length > 0 ? 'कम स्टॉक रीस्टॉक अनुरोध की समीक्षा करें।' : 'अगले हफ्ते की योजना बनाने के लिए डिजिटल ट्विन खोलें।';
    }
  } else {
    if (isStockQuery && ctx.lowStockItems.length > 0) {
      reply = `Right now, ${lowNames} ${ctx.lowStockItems.length === 1 ? 'is' : 'are'} running low at ${bizName}. With ${ctx.activeOrders.length} active orders worth ₹${Math.round(activeValue).toLocaleString('en-IN')}, restocking promptly keeps every delivery on schedule.`;
      nextStep = 'Review the prepared supplier restock proposal in your Approval queue.';
    } else if (isFinanceQuery) {
      reply = `Based on your recorded ledger, ${bizName} has ₹${Math.round(ctx.metrics.totalRevenue).toLocaleString('en-IN')} in revenue and ₹${Math.round(ctx.metrics.totalExpenses).toLocaleString('en-IN')} in expenses, leaving a net surplus of ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')}. You also have ₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')} in pending customer payments.`;
      nextStep = topProduct
        ? `Focus on ${topProduct.name} (your highest unit margin at ₹${Math.round(topProduct.price - topProduct.costPrice)}/${topProduct.unit}) or collect pending dues.`
        : 'Review pending customer balances in your Operations tab.';
    } else if (isOrderQuery) {
      reply = `You currently have ${ctx.activeOrders.length} active orders totaling ₹${Math.round(activeValue).toLocaleString('en-IN')}. ${ctx.lowStockItems.length > 0 ? `Keep an eye on ${lowNames}, which is running below safe levels.` : 'All tracked ingredients and materials are sufficient.'}`;
      nextStep = 'Open Daily Work → Orders to update preparation or delivery status.';
    } else {
      reply = `${bizName} has ${ctx.activeOrders.length} active orders (₹${Math.round(activeValue).toLocaleString('en-IN')}), a recorded net surplus of ₹${Math.round(ctx.metrics.netSurplus).toLocaleString('en-IN')}, and ${ctx.lowStockItems.length} low-stock alert${ctx.lowStockItems.length === 1 ? '' : 's'}.`;
      nextStep = ctx.pendingApprovals.length > 0
        ? `You have ${ctx.pendingApprovals.length} agent suggestion waiting for your approval.`
        : 'Try asking about profit margins, pending orders, or open the Digital Twin to test growth ideas.';
    }
  }

  return {
    orchestrationId,
    mode: 'rule_based',
    language,
    reply,
    nextStepSuggestion: nextStep,
    orchestratorSummary: `Rule-based multi-agent analysis coordinated ${steps.length} agents using live database figures.`,
    agentSteps: steps,
    proposedActions: [],
  };
}

export async function runMultiAgentOrchestrator(
  businessId: number,
  userQuery: string,
  language: SupportedLanguage = 'en',
  userId?: number
): Promise<OrchestratorResponse> {
  const orchestrationId = `orch-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const ctx = await gatherBusinessContext(businessId);

  const ai = getGeminiClient();
  let result: OrchestratorResponse;

  if (ai) {
    try {
      const langLabel =
        language === 'te'
          ? 'Telugu (simple, warm, everyday spoken Telugu script)'
          : language === 'hi'
            ? 'Hindi (simple, warm, everyday spoken Devanagari Hindi)'
            : 'English (simple, warm, plain non-technical language)';

      const compactContext = {
        businessName: ctx.business?.name,
        category: ctx.business?.category,
        location: ctx.business?.location,
        isDemo: ctx.business?.isDemo,
        metrics: ctx.metrics,
        lowStockItems: ctx.lowStockItems.map((i) => ({
          id: i.id,
          name: i.name,
          currentStock: i.currentStock,
          minStock: i.minStock,
          unit: i.unit,
          unitCost: i.unitCost,
        })),
        activeOrders: ctx.activeOrders.map((o) => ({
          id: o.id,
          customer: o.customerName,
          status: o.status,
          totalAmount: o.totalAmount,
          dueDate: o.dueDate,
          notes: o.notes,
        })),
        products: ctx.products.map((p) => ({
          id: p.id,
          name: p.name,
          price: p.price,
          costPrice: p.costPrice,
          unit: p.unit,
        })),
        suppliers: ctx.suppliers.map((s) => ({
          id: s.id,
          name: s.name,
          avgUnitPrice: s.avgUnitPrice,
          leadTimeDays: s.leadTimeDays,
          productsSupplied: s.productsSupplied,
        })),
        customersWithDues: ctx.customers
          .filter((c) => c.pendingBalance > 0)
          .map((c) => ({ id: c.id, name: c.name, pendingBalance: c.pendingBalance })),
        recentExpenses: ctx.recentExpenses.slice(0, 6).map((e) => ({
          category: e.category,
          description: e.description,
          amount: e.amount,
          date: e.expenseDate,
        })),
        teamSize: ctx.employees.length,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Business Owner Question: "${userQuery}"\n\nLive Business Database Snapshot:\n${JSON.stringify(compactContext, null, 2)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction: `You are the Decision Orchestrator of AABE 2036, an intelligent business partner for an MSME entrepreneur.
CRITICAL RULES:
1. Respond to the owner in ${langLabel}. Even if the user asks in mixed Telugu-English (Tenglish) or Hindi-English (Hinglish), understand it naturally and answer warmly in ${langLabel}.
2. Keep the reply simple, warm, and free of technical or ERP jargon. Use exact INR (₹) numbers from the database snapshot—never invent numbers.
3. Select 2 to 4 relevant specialist agents from: finance, inventory, operations, customer, supplier, prediction, growth, orchestrator.
4. Show how their findings connect to form one coherent recommendation.
5. Only propose an approval action if the user asked to take an action (like restocking, reminding a customer, adjusting stock, or assigning a task) OR if there is an urgent actionable gap not already queued. Never claim an external payment or SMS was already sent.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING, description: 'Clear conversational answer for the business owner in the target language.' },
              nextStepSuggestion: { type: Type.STRING, description: 'One practical next step in the target language.' },
              orchestratorSummary: { type: Type.STRING, description: 'Brief explanation of how the agents combined their insights.' },
              agentSteps: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    agentKey: { type: Type.STRING },
                    taskReceived: { type: Type.STRING },
                    dataAnalyzed: { type: Type.ARRAY, items: { type: Type.STRING } },
                    findings: { type: Type.STRING },
                    connectionNote: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                  },
                },
              },
              proposedActions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    actionType: { type: Type.STRING },
                    title: { type: Type.STRING },
                    suggestedAction: { type: Type.STRING },
                    whyItMatters: { type: Type.STRING },
                    whatWillChange: { type: Type.STRING },
                    itemName: { type: Type.STRING },
                    quantity: { type: Type.NUMBER },
                    estimatedCost: { type: Type.NUMBER },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);

      const safeSteps: AgentStepResult[] = Array.isArray(parsed.agentSteps) && parsed.agentSteps.length > 0
        ? parsed.agentSteps.map((s: any) => ({
            agentKey: String(s.agentKey || 'orchestrator'),
            taskReceived: String(s.taskReceived || 'Analyze business question'),
            dataAnalyzed: Array.isArray(s.dataAnalyzed) ? s.dataAnalyzed.map(String) : [],
            findings: String(s.findings || ''),
            connectionNote: String(s.connectionNote || ''),
            confidence: typeof s.confidence === 'number' ? Math.min(1, Math.max(0.5, s.confidence)) : 0.88,
          }))
        : buildDeterministicOrchestration(userQuery, language, ctx, orchestrationId).agentSteps;

      const safeProposals: ProposedApprovalAction[] = Array.isArray(parsed.proposedActions)
        ? parsed.proposedActions
            .filter((p: any) => p && p.title && p.suggestedAction)
            .slice(0, 2)
            .map((p: any) => {
              const invMatch = ctx.lowStockItems.find((i) =>
                String(p.itemName || p.title).toLowerCase().includes(i.name.toLowerCase())
              );
              const matchedSup = ctx.suppliers[0];
              return {
                actionType: (['purchase_request', 'payment_reminder', 'stock_adjustment', 'customer_message', 'task_assignment'].includes(
                  p.actionType
                )
                  ? p.actionType
                  : 'purchase_request') as ProposedApprovalAction['actionType'],
                title: String(p.title),
                suggestedAction: String(p.suggestedAction),
                whyItMatters: String(p.whyItMatters || 'Keeps your operations running smoothly.'),
                whatWillChange: String(p.whatWillChange || 'Updates business records upon your approval.'),
                payload: {
                  inventoryId: invMatch?.id,
                  inventoryName: p.itemName || invMatch?.name,
                  quantity: Number(p.quantity || 10),
                  totalCost: Number(p.estimatedCost || 0),
                  supplierId: matchedSup?.id,
                  supplierName: matchedSup?.name,
                },
              };
            })
        : [];

      result = {
        orchestrationId,
        mode: 'gemini',
        language,
        reply: String(parsed.reply || ''),
        nextStepSuggestion: String(parsed.nextStepSuggestion || ''),
        orchestratorSummary: String(parsed.orchestratorSummary || 'Coordinated specialist agents with Gemini intelligence.'),
        agentSteps: safeSteps,
        proposedActions: safeProposals,
      };
    } catch (error) {
      console.warn('Gemini orchestration unavailable, falling back to deterministic rule engine:', error);
      result = buildDeterministicOrchestration(userQuery, language, ctx, orchestrationId);
    }
  } else {
    result = buildDeterministicOrchestration(userQuery, language, ctx, orchestrationId);
  }

  // Persist agent execution history and any new approval requests to PostgreSQL
  if (result.agentSteps.length > 0) {
    await db.insert(agentExecutions).values(
      result.agentSteps.map((step) => ({
        businessId,
        orchestrationId: result.orchestrationId,
        agentKey: step.agentKey,
        taskReceived: step.taskReceived,
        dataAnalyzed: step.dataAnalyzed,
        findings: step.findings,
        connectionNote: step.connectionNote,
        confidence: step.confidence,
        mode: result.mode,
        status: 'completed',
      }))
    );
  }

  for (const proposal of result.proposedActions) {
    await db.insert(approvalRequests).values({
      businessId,
      agentKey: 'orchestrator',
      actionType: proposal.actionType,
      title: proposal.title,
      suggestedAction: proposal.suggestedAction,
      whyItMatters: proposal.whyItMatters,
      whatWillChange: proposal.whatWillChange,
      payload: proposal.payload,
      status: 'pending',
    });
  }

  await db.insert(auditLogs).values({
    businessId,
    userId: userId ?? null,
    actorType: 'agent',
    action: 'COMPANION_ORCHESTRATION',
    entityType: 'orchestration',
    details: {
      orchestrationId: result.orchestrationId,
      mode: result.mode,
      query: userQuery,
      agentsCount: result.agentSteps.length,
    },
  });

  return result;
}

export async function runProactiveInsightScan(businessId: number): Promise<void> {
  const ctx = await gatherBusinessContext(businessId);
  const newInsights: Array<{
    businessId: number;
    agentKey: string;
    title: string;
    summary: string;
    whyItMatters: string;
    impactEstimate: string;
    category: string;
  }> = [];

  if (ctx.lowStockItems.length > 0) {
    const item = ctx.lowStockItems[0];
    newInsights.push({
      businessId,
      agentKey: 'inventory',
      title: `${item.name} is running low (${item.currentStock} ${item.unit} left)`,
      summary: `Stock dropped below your minimum safe threshold of ${item.minStock} ${item.unit}.`,
      whyItMatters: 'Restocking ahead of time prevents paused orders and rush vendor charges.',
      impactEstimate: `Reorder ${Math.max(10, Math.round(item.minStock * 1.5))} ${item.unit}`,
      category: 'stock_alert',
    });
  }

  if (ctx.metrics.pendingReceivables > 0) {
    newInsights.push({
      businessId,
      agentKey: 'customer',
      title: `₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')} waiting in customer dues`,
      summary: `${ctx.customers.filter((c) => c.pendingBalance > 0).length} customer accounts have open balances.`,
      whyItMatters: 'Collecting dues boosts available cash flow without borrowing.',
      impactEstimate: `Recover ₹${Math.round(ctx.metrics.pendingReceivables).toLocaleString('en-IN')}`,
      category: 'finance',
    });
  }

  if (newInsights.length > 0) {
    await db.insert(recommendations).values(newInsights);
  }
}

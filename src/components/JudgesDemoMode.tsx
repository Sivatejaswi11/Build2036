import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Layers, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { api } from '../lib/api.ts';

interface JudgesDemoModeProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: 'today' | 'operations' | 'workforce' | 'future' | 'growth') => void;
  onResetDemo: () => Promise<void>;
}

const DEMO_STEPS = [
  {
    step: 1,
    agent: 'Inventory Agent',
    title: 'Detects critical rigid gift box shortage',
    desc: 'Luxury Rigid Magnetic Gift Boxes dropped to 12 pcs (below the 30-box safe minimum) while 20 Engagement Hampers and 12 Birthday Custom Boxes are due.',
  },
  {
    step: 2,
    agent: 'Prediction Agent',
    title: 'Analyses upcoming 14-day occasion demand',
    desc: 'Based on 8 weeks of Chervish occasion growth (+12.1% weekly avg), recommends 40 rigid boxes to cover upcoming weddings and birthdays smoothly.',
  },
  {
    step: 3,
    agent: 'Supplier Agent',
    title: 'Compares available packaging studios',
    desc: 'Deccan Artisan Box Studio (₹115/box, 1-day dispatch) saves ₹800 over Secunderabad Packaging (₹135/box, 2-day dispatch).',
  },
  {
    step: 4,
    agent: 'Finance Agent',
    title: 'Checks available cash margin',
    desc: 'Confirms recorded surplus covers ₹4,600 box restock easily and highlights ₹9,200 pending from Ananya & Karthik Wedding Events.',
  },
  {
    step: 5,
    agent: 'Decision Orchestrator',
    title: 'Combines findings into one clear brief',
    desc: 'Eliminates conflicting suggestions and ensures no supplier purchase runs automatically without owner sign-off.',
  },
  {
    step: 6,
    agent: 'Autonomous Workflow',
    title: 'Prepares a safe packaging purchase request',
    desc: 'Drafts the ₹4,600 Deccan Artisan Box Studio purchase request in plain language with "Why this matters" and "What will change".',
  },
  {
    step: 7,
    agent: 'Owner Control',
    title: 'Owner reviews and approves or declines',
    desc: 'Click Approve below to authorize the 40-box Chervish restock live inside your workspace.',
  },
  {
    step: 8,
    agent: 'Workspace Sync',
    title: 'Approved action updates stock & ledger',
    desc: 'Rigid Gift Box stock increases by +40 pcs, movement is logged, ₹4,600 packaging expense is recorded, and an audit entry is written.',
  },
  {
    step: 9,
    agent: 'Business Digital Twin',
    title: 'Simulate +20% occasion season expansion',
    desc: 'Run a live what-if simulation on Chervish to verify profit impact before scaling wedding & birthday hamper capacity.',
  },
  {
    step: 10,
    agent: 'Impact Summary',
    title: 'Final verified business outcome',
    desc: 'Custom wedding & birthday deliveries protected, packaging cost optimized, and expansion risk tested in under two minutes.',
  },
];

export const JudgesDemoMode: React.FC<JudgesDemoModeProps> = ({
  workspace,
  onRefresh,
  onNavigateTab,
  onResetDemo,
}) => {
  const [activeStep, setActiveStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [actionLog, setActionLog] = useState('');
  const [selectedArchLayer, setSelectedArchLayer] = useState('orchestrator');

  const boxItem = workspace.inventory.find((i) => i.name.toLowerCase().includes('box'));
  const pendingBoxApproval = workspace.approvalRequests.find(
    (a) => a.status === 'pending' && a.actionType === 'purchase_request'
  );
  const approvedBoxApproval = workspace.approvalRequests.find(
    (a) => a.status === 'approved' && a.actionType === 'purchase_request'
  );
  const latestSim = workspace.simulations[0];

  const handleApproveDemoBoxes = async () => {
    if (!pendingBoxApproval) return;
    setBusy(true);
    try {
      await api.decideApproval(workspace.business.id, pendingBoxApproval.id, 'approved');
      await onRefresh();
      setActionLog('Approved! Rigid Gift Boxes increased by +40 pcs and ₹4,600 packaging expense logged.');
      setActiveStep(8);
    } catch (err: unknown) {
      setActionLog(err instanceof Error ? err.message : 'Could not complete approval.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunDemoSimulation = async () => {
    setBusy(true);
    try {
      await api.runSimulation(workspace.business.id, {
        scenarioName: 'Chervish Occasion Season +20% Expansion',
        productionChangePct: 20,
        supplierCostChangePct: 0,
        priceChangePct: 0,
        demandMultiplierPct: 25,
        newProductMonthlyRev: 0,
      });
      await onRefresh();
      setActionLog('Digital Twin simulated +20% occasion capacity using live Chervish hamper records.');
      setActiveStep(10);
    } catch (err: unknown) {
      setActionLog(err instanceof Error ? err.message : 'Could not run Digital Twin simulation.');
    } finally {
      setBusy(false);
    }
  };

  const ARCH_LAYERS: Record<string, { title: string; detail: string }> = {
    interface: {
      title: '1. Multilingual Human Layer (EN / తెలుగు / हिन्दी)',
      detail: 'Voice speech-to-text, mixed-language queries, conversational onboarding, and "Help Me Understand" explanations with zero ERP jargon.',
    },
    orchestrator: {
      title: '2. Decision Orchestrator (@google/genai + Rule Fallback)',
      detail: 'Routes natural-language intent across specialist agents, resolves conflicting advice, and enforces owner approval gates.',
    },
    agents: {
      title: '3. Eight Coordinated Specialist Agents',
      detail: 'Finance, Inventory, Operations, Customer, Supplier, Prediction, Growth, and Sustainability intelligence sharing one consistent PostgreSQL state.',
    },
    engine: {
      title: '4. Universal Adaptive Business Engine (PostgreSQL + Drizzle)',
      detail: '21 relational tables supporting 10 MSME categories dynamically—updating orders, inventory, customers, transactions, and audit logs atomically.',
    },
  };

  return (
    <div className="space-y-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-[#E5E0D5]">
        <div>
          <p className="text-xs font-semibold text-[#C94433] mb-1">
            Build 2036 Frontier · Applied AI & MSME Digitization
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#123524]">
            THE RISE OF <span className="text-[#E85D4A]">NEW INDIA</span>
          </h1>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#123524] mt-1">
            Judges Presentation &amp; Chervish Live Demo
          </h2>
          <p className="text-sm text-[#526058] mt-1">
            Explore the complete 10-step autonomous workflow on Chervish&apos;s handmade occasion hamper studio, or inspect the system architecture.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-white border border-[#D4CEC1] rounded-lg hover:bg-[#F3EFE6] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Chervish Demo
        </button>
      </div>

      {/* SIGNATURE 10-STEP LIVE DEMO */}
      <section className="bg-white border border-[#D4CEC1] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              Signature Scenario: Chervish (Handmade Customized Gift Hampers)
            </h2>
            <p className="text-sm text-[#526058]">
              Live studio state — Rigid Gift Boxes:{' '}
              <strong className="font-mono-num text-[#123524]">
                {boxItem ? `${boxItem.currentStock} ${boxItem.unit}` : 'N/A'}
              </strong>
              {' · '}
              Pending Approvals:{' '}
              <strong className="font-mono-num">{workspace.metrics.pendingApprovalsCount}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveStep((s) => Math.max(1, s - 1))}
              className="px-3 py-1.5 text-xs border border-[#D4CEC1] rounded-lg cursor-pointer"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setActiveStep((s) => Math.min(10, s + 1))}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#123524] text-white rounded-lg cursor-pointer"
            >
              Next Step
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 10-Step Progress Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {DEMO_STEPS.map((s) => (
            <button
              key={s.step}
              type="button"
              onClick={() => setActiveStep(s.step)}
              className={`p-3 text-left rounded-xl border transition-colors cursor-pointer ${
                activeStep === s.step
                  ? 'bg-[#E85D4A] text-white border-[#E85D4A]'
                  : s.step < activeStep
                    ? 'bg-[#E6F0EA] text-[#123524] border-[#C7DCD0]'
                    : 'bg-[#FAF8F3] text-[#526058] border-[#E5E0D5]'
              }`}
            >
              <p className="font-mono-num text-[11px] opacity-80">Step {s.step}</p>
              <p className="text-xs font-semibold mt-0.5 truncate">{s.agent}</p>
            </button>
          ))}
        </div>

        {/* Active Step Detail & Live Interactive Triggers */}
        {(() => {
          const current = DEMO_STEPS[activeStep - 1];
          return (
            <div className="p-6 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#C94433]">
                  Step {current.step} of 10 · {current.agent}
                </span>
                {approvedBoxApproval && current.step >= 7 && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6E4A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Box Restock Approved in Workspace
                  </span>
                )}
              </div>
              <h3 className="font-display text-xl font-semibold text-[#123524]">{current.title}</h3>
              <p className="text-sm text-[#18221D] leading-relaxed">{current.desc}</p>

              <div className="flex flex-wrap gap-3 pt-2">
                {pendingBoxApproval && activeStep <= 8 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleApproveDemoBoxes}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#123524] text-white text-xs font-semibold rounded-lg hover:bg-[#1A4731] cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {busy ? 'Applying...' : 'Approve 40 Rigid Gift Boxes Purchase Request (Live Action)'}
                  </button>
                )}

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleRunDemoSimulation}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFF1EE] border border-[#F4C4BC] text-[#C94433] text-xs font-semibold rounded-lg hover:bg-[#FFE3DD] cursor-pointer"
                >
                  <Play className="w-4 h-4 text-[#E85D4A]" />
                  Run +20% Digital Twin Simulation
                </button>

                <button
                  type="button"
                  onClick={() => onNavigateTab('future')}
                  className="px-4 py-2.5 text-xs font-medium text-[#526058] hover:text-[#123524] underline cursor-pointer"
                >
                  Open Full Digital Twin View
                </button>
              </div>

              {actionLog && (
                <p className="text-xs font-medium text-[#1F6E4A] pt-1">{actionLog}</p>
              )}

              {latestSim && activeStep >= 9 && (
                <div className="mt-3 p-4 bg-white border border-[#C7DCD0] rounded-xl text-xs space-y-1">
                  <p className="font-semibold text-[#123524]">Live Impact Summary ({latestSim.scenarioName})</p>
                  <p className="text-[#18221D]">{latestSim.summary}</p>
                </div>
              )}
            </div>
          );
        })()}
      </section>

      {/* INTERACTIVE ARCHITECTURE DIAGRAM */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#123524]" />
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              Interactive System Architecture
            </h2>
          </div>
          <p className="text-sm text-[#526058]">
            Click any architectural layer to inspect how AABE 2036 keeps complexity inside the system and out of the owner's way.
          </p>
          <div className="space-y-2.5">
            {Object.entries(ARCH_LAYERS).map(([key, info]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedArchLayer(key)}
                className={`w-full p-4 text-left rounded-xl border transition-colors cursor-pointer ${
                  selectedArchLayer === key
                    ? 'bg-[#123524] text-white border-[#123524]'
                    : 'bg-white text-[#18221D] border-[#E5E0D5] hover:border-[#123524]'
                }`}
              >
                <p className="text-sm font-semibold">{info.title}</p>
                {selectedArchLayer === key && (
                  <p className="text-xs text-[#D5E1DA] mt-2 leading-relaxed">{info.detail}</p>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Comparison Table: Traditional Software vs AABE 2036 */}
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            Traditional ERP vs AABE 2036
          </h2>
          <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF8F3] border-b border-[#E5E0D5] text-[#526058]">
                <tr>
                  <th className="py-3 px-4 font-semibold">Dimension</th>
                  <th className="py-3 px-4 font-semibold">Traditional Software</th>
                  <th className="py-3 px-4 font-semibold text-[#123524]">AABE 2036</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D5]">
                <tr>
                  <td className="py-3 px-4 font-medium">First-Time Setup</td>
                  <td className="py-3 px-4 text-[#526058]">Complex forms & empty tables</td>
                  <td className="py-3 px-4 text-[#123524] font-medium">1-question-at-a-time auto-config</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium">Language Support</td>
                  <td className="py-3 px-4 text-[#526058]">English-first, rigid menus</td>
                  <td className="py-3 px-4 text-[#123524] font-medium">EN, తెలుగు, हिन्दी + mixed voice</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium">AI Approach</td>
                  <td className="py-3 px-4 text-[#526058]">Generic single chatbot</td>
                  <td className="py-3 px-4 text-[#123524] font-medium">8 coordinated agents + DB context</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium">Decision Control</td>
                  <td className="py-3 px-4 text-[#526058]">Manual spreadsheets or risky bots</td>
                  <td className="py-3 px-4 text-[#123524] font-medium">Plain-language Approve / Decline</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium">Growth Planning</td>
                  <td className="py-3 px-4 text-[#526058]">Backward-looking reports only</td>
                  <td className="py-3 px-4 text-[#123524] font-medium">Forecasts + Digital Twin simulator</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* MSME Impact & 2036 Roadmap */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E0D5]">
        <div className="p-6 bg-white border border-[#E5E0D5] rounded-xl space-y-2">
          <h3 className="font-display text-xl font-semibold text-[#123524]">Expected MSME Impact</h3>
          <p className="text-sm text-[#526058] leading-relaxed">
            Empowers 63+ million Indian micro and small enterprises—including home entrepreneurs, farmers, tailors, and local bakers—to eliminate stockouts, recover pending receivables, and protect thin profit margins without hiring technical staff.
          </p>
        </div>
        <div className="p-6 bg-white border border-[#E5E0D5] rounded-xl space-y-2">
          <h3 className="font-display text-xl font-semibold text-[#123524]">2036 Horizon Roadmap</h3>
          <p className="text-sm text-[#526058] leading-relaxed">
            Built to expand seamlessly across 12+ regional Indian languages, ONDC digital commerce catalogs, UPI-verified settlement reconciliation, and verified hyperlocal cooperative purchasing networks.
          </p>
        </div>
      </section>
    </div>
  );
};

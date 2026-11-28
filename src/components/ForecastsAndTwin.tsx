import React, { useState } from 'react';
import { AlertCircle, RefreshCw, Sliders, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SimulationRecord, SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { t } from '../i18n/translations.ts';
import { api } from '../lib/api.ts';
import { EcosystemScene3D } from './EcosystemScene3D.tsx';

interface ForecastsAndTwinProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
  onRefresh: () => Promise<void>;
}

export const ForecastsAndTwin: React.FC<ForecastsAndTwinProps> = ({
  workspace,
  language,
  onRefresh,
}) => {
  const [refreshingPred, setRefreshingPred] = useState(false);
  const [scenarioName, setScenarioName] = useState('Festive Production Expansion (+20%)');
  const [productionPct, setProductionPct] = useState(20);
  const [supplierCostPct, setSupplierCostPct] = useState(5);
  const [pricePct, setPricePct] = useState(0);
  const [demandPct, setDemandPct] = useState(25);
  const [newProductRev, setNewProductRev] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [actionError, setActionError] = useState('');
  const [activeSim, setActiveSim] = useState<SimulationRecord | null>(workspace.simulations[0] || null);

  const latestPred = workspace.predictions[0];

  const chartSeries = latestPred
    ? [
        ...latestPred.historicalData.map((h) => ({
          label: h.label,
          actual: h.value,
          forecast: null as number | null,
          range: null as [number, number] | null,
        })),
        ...latestPred.forecastData.map((f) => ({
          label: f.label,
          actual: null as number | null,
          forecast: f.value,
          range: [f.lower, f.upper] as [number, number],
        })),
      ]
    : [];

  const handleRefreshForecast = async () => {
    setRefreshingPred(true);
    setActionError('');
    try {
      await api.refreshPredictions(workspace.business.id);
      await onRefresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Could not refresh forecast.');
    } finally {
      setRefreshingPred(false);
    }
  };

  const applyPreset = (preset: {
    name: string;
    prod: number;
    sup: number;
    price: number;
    dem: number;
    newRev: number;
  }) => {
    setScenarioName(preset.name);
    setProductionPct(preset.prod);
    setSupplierCostPct(preset.sup);
    setPricePct(preset.price);
    setDemandPct(preset.dem);
    setNewProductRev(preset.newRev);
  };

  const handleRunSimulation = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSimulating(true);
    setActionError('');
    try {
      const res = await api.runSimulation(workspace.business.id, {
        scenarioName,
        productionChangePct: productionPct,
        supplierCostChangePct: supplierCostPct,
        priceChangePct: pricePct,
        demandMultiplierPct: demandPct,
        newProductMonthlyRev: newProductRev,
      });
      setActiveSim(res.simulation);
      await onRefresh();
    } catch (err: unknown) {
      setActionError(err instanceof Error ? err.message : 'Could not run simulation.');
    } finally {
      setSimulating(false);
    }
  };

  const simChartData = activeSim
    ? [
        {
          name: 'Revenue',
          Baseline: activeSim.baselineMetrics.revenue,
          Simulated: activeSim.simulatedMetrics.revenue,
        },
        {
          name: 'Expenses',
          Baseline: activeSim.baselineMetrics.expenses,
          Simulated: activeSim.simulatedMetrics.expenses,
        },
        {
          name: 'Net Profit',
          Baseline: activeSim.baselineMetrics.profit,
          Simulated: activeSim.simulatedMetrics.profit,
        },
      ]
    : [];

  return (
    <div className="space-y-10">
      <div className="pb-5 border-b border-[#E5E0D5]">
        <h1 className="font-display text-3xl font-semibold text-[#123524]">
          Predictive Intelligence & Business Digital Twin
        </h1>
        <p className="text-sm text-[#526058]">
          See where your records are heading—and test "what-if" decisions safely before spending real money.
        </p>
      </div>

      {actionError && (
        <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] rounded-xl text-xs text-[#B91C1C]">
          {actionError}
        </div>
      )}

      {/* PREDICTIVE BUSINESS INTELLIGENCE */}
      <section className="bg-white border border-[#E5E0D5] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#526058] mb-1">
              <TrendingUp className="w-4 h-4 text-[#123524]" />
              <span>Actual Historicals vs Forecast Estimate</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              {latestPred ? latestPred.title : 'Revenue & Demand Forecast'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleRefreshForecast}
            disabled={refreshingPred}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg hover:bg-[#F3EFE6] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshingPred ? 'animate-spin' : ''}`} />
            {refreshingPred ? 'Computing...' : 'Recompute from Live Records'}
          </button>
        </div>

        {chartSeries.length > 0 ? (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#526058' }} />
                <YAxis tick={{ fontSize: 11, fill: '#526058' }} />
                <Tooltip
                  formatter={(v: any) => (Array.isArray(v) ? `₹${v[0]} – ₹${v[1]}` : `₹${Number(v).toLocaleString('en-IN')}`)}
                  contentStyle={{ backgroundColor: '#FAF8F3', borderColor: '#D4CEC1', borderRadius: '8px', fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="range" name="Confidence Range" stroke="none" fill="#E85D4A" fillOpacity={0.14} />
                <Line type="monotone" dataKey="actual" name="Actual Recorded" stroke="#123524" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="forecast" name="Estimated Forecast" stroke="#E85D4A" strokeDasharray="5 5" strokeWidth={2.5} dot={{ r: 4 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="py-8 text-center text-sm text-[#526058]">
            Click "Recompute from Live Records" to generate a transparent projection from your transactions.
          </div>
        )}

        {latestPred && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E0D5] text-xs text-[#526058]">
            <div>
              <p className="font-semibold text-[#123524] mb-1.5">Model Assumptions</p>
              <ul className="space-y-1">
                {latestPred.assumptions.map((a, i) => (
                  <li key={i}>• {a}</li>
                ))}
              </ul>
            </div>
            <div>
              <p className="font-semibold text-[#123524] mb-1.5">Confidence & Risk Note</p>
              <p>{latestPred.confidenceNote}</p>
              <p className="mt-1.5 capitalize">Operational risk level: <strong>{latestPred.riskLevel}</strong></p>
            </div>
          </div>
        )}
      </section>

      {/* BUSINESS DIGITAL TWIN */}
      <section className="bg-white border border-[#D4CEC1] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#C94433] mb-1">
              <Sliders className="w-4 h-4 text-[#E85D4A]" />
              <span>Interactive 3D Simulation Sandbox</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              3D Business Digital Twin
            </h2>
            <p className="text-sm text-[#526058] mt-1">
              Adjust the sliders below to see your business model respond in 3D motion and test profit, cost, and stock risk before making real changes.
            </p>
          </div>
        </div>

        <EcosystemScene3D
          variant="twin"
          telemetry={{
            productionPct,
            demandPct,
            supplierCostPct,
            pricePct,
            profitPositive: (activeSim?.simulatedMetrics.profitDiff ?? 0) >= 0,
          }}
          heightClass="h-[340px]"
        />

        <div className="p-3.5 bg-[#FFF1EE] border border-[#F4C4BC] rounded-xl flex items-center gap-2.5 text-xs text-[#7F281E]">
          <AlertCircle className="w-4 h-4 text-[#E85D4A] shrink-0" />
          <span>{t(language, 'simulationWarning')}</span>
        </div>

        {/* Preset Scenario Buttons */}
        <div className="flex flex-wrap gap-2">
          {[
            { name: 'Increase production by 20%', prod: 20, sup: 0, price: 0, dem: 25, newRev: 0 },
            { name: 'Supplier prices rise 15%', prod: 0, sup: 15, price: 0, dem: 0, newRev: 0 },
            { name: 'Reduce product price 10% for volume', prod: 30, sup: 0, price: -10, dem: 35, newRev: 0 },
            { name: 'Demand doubles next month', prod: 85, sup: 5, price: 0, dem: 100, newRev: 0 },
            { name: 'Introduce new festive hamper line', prod: 15, sup: 5, price: 0, dem: 20, newRev: 25000 },
          ].map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => applyPreset(preset)}
              className="px-3 py-1.5 text-xs bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg hover:border-[#123524] hover:bg-[#F3EFE6] cursor-pointer"
            >
              {preset.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sliders */}
          <form onSubmit={handleRunSimulation} className="lg:col-span-5 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#526058] mb-1">Scenario Name</label>
              <input
                type="text"
                value={scenarioName}
                onChange={(e) => setScenarioName(e.target.value)}
                className="w-full px-3 py-2 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Production Volume Change</span>
                <span className="font-mono-num font-semibold text-[#123524]">{productionPct >= 0 ? '+' : ''}{productionPct}%</span>
              </div>
              <input type="range" min={-40} max={120} step={5} value={productionPct} onChange={(e) => setProductionPct(Number(e.target.value))} className="w-full accent-[#123524]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Supplier Raw Material Price Change</span>
                <span className="font-mono-num font-semibold text-[#B45309]">{supplierCostPct >= 0 ? '+' : ''}{supplierCostPct}%</span>
              </div>
              <input type="range" min={-20} max={50} step={5} value={supplierCostPct} onChange={(e) => setSupplierCostPct(Number(e.target.value))} className="w-full accent-[#123524]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Selling Price Adjustment</span>
                <span className="font-mono-num font-semibold text-[#123524]">{pricePct >= 0 ? '+' : ''}{pricePct}%</span>
              </div>
              <input type="range" min={-25} max={30} step={5} value={pricePct} onChange={(e) => setPricePct(Number(e.target.value))} className="w-full accent-[#123524]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>Expected Market Demand Change</span>
                <span className="font-mono-num font-semibold text-[#1F6E4A]">{demandPct >= 0 ? '+' : ''}{demandPct}%</span>
              </div>
              <input type="range" min={-30} max={120} step={5} value={demandPct} onChange={(e) => setDemandPct(Number(e.target.value))} className="w-full accent-[#123524]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span>New Product Line Monthly Revenue</span>
                <span className="font-mono-num font-semibold text-[#123524]">₹{newProductRev.toLocaleString('en-IN')}</span>
              </div>
              <input type="range" min={0} max={60000} step={5000} value={newProductRev} onChange={(e) => setNewProductRev(Number(e.target.value))} className="w-full accent-[#123524]" />
            </div>

            <button
              type="submit"
              disabled={simulating}
              className="w-full py-3 px-4 bg-[#E85D4A] text-white text-sm font-semibold rounded-xl hover:bg-[#D44835] transition-colors cursor-pointer disabled:opacity-60"
            >
              {simulating ? 'Simulating Digital Twin...' : 'Run Hypothetical Simulation'}
            </button>
          </form>

          {/* Visual Comparison Output */}
          <div className="lg:col-span-7 space-y-5">
            {activeSim ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl">
                    <p className="text-xs text-[#526058]">Current Monthly Profit</p>
                    <p className="font-mono-num text-xl font-semibold text-[#18221D] mt-1">
                      ₹{activeSim.baselineMetrics.profit.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-4 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl">
                    <p className="text-xs text-[#526058]">Simulated Profit</p>
                    <p className="font-mono-num text-xl font-semibold text-[#123524] mt-1">
                      ₹{activeSim.simulatedMetrics.profit.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="p-4 bg-[#E6F0EA]/60 border border-[#C7DCD0] rounded-xl">
                    <p className="text-xs text-[#123524]">Projected Difference</p>
                    <p className={`font-mono-num text-xl font-semibold mt-1 ${activeSim.simulatedMetrics.profitDiff >= 0 ? 'text-[#1F6E4A]' : 'text-[#B91C1C]'}`}>
                      {activeSim.simulatedMetrics.profitDiff >= 0 ? '+' : ''}₹{activeSim.simulatedMetrics.profitDiff.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={simChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                      <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#526058' }} />
                      <YAxis tick={{ fontSize: 11, fill: '#526058' }} />
                      <Tooltip formatter={(v: any) => `₹${Number(v).toLocaleString('en-IN')}`} />
                      <Bar dataKey="Baseline" fill="#C7C0B3" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Simulated" fill="#E85D4A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="p-4 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl space-y-2 text-xs">
                  <p className="font-semibold text-[#123524]">Simulation Summary & Risk Check (Hypothetical)</p>
                  <p className="text-[#18221D] leading-relaxed">{activeSim.summary}</p>
                  <ul className="space-y-1 text-[#B45309] pt-1">
                    {activeSim.risks.map((r, i) => (
                      <li key={i}>• {r}</li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <div className="h-full flex items-center justify-center p-8 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl text-sm text-[#526058] text-center">
                Choose a preset or adjust the sliders on the left, then click "Run Hypothetical Simulation" to inspect profit impact and resource risks.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

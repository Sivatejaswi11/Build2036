import React from 'react';
import { Award, Building2, Handshake, Info, TrendingUp } from 'lucide-react';
import { SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { BusinessNetworkMap } from './BusinessNetworkMap.tsx';

interface GrowthAndNetworkProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
}

const SAMPLE_REGIONAL_OPPORTUNITIES = [
  {
    title: 'Vijayawada & Guntur MSME Collective Kraft Packaging Pool',
    type: 'Bulk Purchasing Opportunity (Sample)',
    estimatedSaving: '12%–16% lower box cost',
    detail: 'Pool monthly corrugated & kraft box orders with 6 neighboring bakeries to offset recent packaging price hikes.',
    status: 'Unverified sample opportunity · No external inquiry sent',
  },
  {
    title: 'Godavari Organic Dairy & Millet Farmers Cluster',
    type: 'Regional Supply Partnership (Sample)',
    estimatedSaving: '₹35–₹45/kg butter & millet savings',
    detail: 'Direct farm-gate procurement channel for cultured dairy and rain-fed foxtail millet.',
    status: 'Unverified sample opportunity · Ready for owner review',
  },
  {
    title: 'Regional Corporate Diwali & Sankranti Gifting Catalog',
    type: 'B2B Demand Opportunity (Sample)',
    estimatedSaving: '₹40,000+ seasonal order potential',
    detail: 'Curated local artisan food + terracotta lamp gift hampers combining multiple local MSMEs.',
    status: 'Unverified sample opportunity · Draft concept',
  },
];

export const GrowthAndNetwork: React.FC<GrowthAndNetworkProps> = ({ workspace, language }) => {
  const bestMarginProducts = [...workspace.products]
    .map((p) => ({
      ...p,
      margin: p.price - p.costPrice,
      marginPct: p.price > 0 ? Math.round(((p.price - p.costPrice) / p.price) * 100) : 0,
    }))
    .sort((a, b) => b.margin - a.margin);

  const sortedSuppliers = [...workspace.suppliers].sort((a, b) => a.avgUnitPrice - b.avgUnitPrice);

  return (
    <div className="space-y-10">
      <div className="pb-5 border-b border-[#E5E0D5]">
        <h1 className="font-display text-3xl font-semibold text-[#123524]">
          Business Growth & Partner Network
        </h1>
        <p className="text-sm text-[#526058]">
          Margin insights from your real products alongside clearly labeled sample supplier comparisons and regional opportunities.
        </p>
      </div>

      {/* Interactive Google Maps Partner & Delivery Network */}
      <BusinessNetworkMap workspace={workspace} language={language} />

      {/* Product Profitability Ranking */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-[#123524]" />
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            Which Products Bring You the Most Profit
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {bestMarginProducts.slice(0, 3).map((prod, idx) => (
            <div key={prod.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl">
              <p className="text-xs text-[#526058] mb-1">
                #{idx + 1} Highest Margin · {prod.category}
              </p>
              <h3 className="text-base font-semibold text-[#18221D]">{prod.name}</h3>
              <div className="mt-4 pt-3 border-t border-[#E5E0D5] flex justify-between text-xs font-mono-num">
                <span>Profit: ₹{Math.round(prod.margin)}/{prod.unit}</span>
                <span className="text-[#1F6E4A] font-semibold">{prod.marginPct}% margin</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Supplier Comparison Matrix */}
      <section className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#123524]" />
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              Supplier Comparison
            </h2>
          </div>
          <span className="text-xs text-[#526058]">
            Demo entries are sample suppliers · No live external API orders are placed
          </span>
        </div>

        <div className="bg-white border border-[#E5E0D5] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F3] border-b border-[#E5E0D5] text-xs text-[#526058]">
              <tr>
                <th className="py-3 px-4 font-medium">Supplier</th>
                <th className="py-3 px-4 font-medium">Supplies</th>
                <th className="py-3 px-4 font-medium text-right">Avg Unit Price</th>
                <th className="py-3 px-4 font-medium text-right">Lead Time</th>
                <th className="py-3 px-4 font-medium text-right">Reliability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D5]">
              {sortedSuppliers.map((sup) => (
                <tr key={sup.id}>
                  <td className="py-3.5 px-4">
                    <p className="font-semibold text-[#18221D]">{sup.name}</p>
                    <p className="text-xs text-[#526058]">{sup.location}</p>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[#526058]">{sup.productsSupplied.join(', ')}</td>
                  <td className="py-3.5 px-4 font-mono-num text-right font-semibold">₹{sup.avgUnitPrice}</td>
                  <td className="py-3.5 px-4 font-mono-num text-right text-xs">{sup.leadTimeDays} day(s)</td>
                  <td className="py-3.5 px-4 font-mono-num text-right text-xs text-[#1F6E4A]">{sup.reliabilityScore}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Regional & Bulk Purchasing Opportunities */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Handshake className="w-5 h-5 text-[#123524]" />
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            Regional & Bulk Purchasing Opportunities
          </h2>
        </div>

        <div className="p-3.5 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl flex items-center gap-2.5 text-xs text-[#526058]">
          <Info className="w-4 h-4 text-[#B8862D] shrink-0" />
          <span>
            These are seeded sample partnership ideas for demonstration. AABE 2036 never contacts external parties without your explicit action.
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SAMPLE_REGIONAL_OPPORTUNITIES.map((opp) => (
            <div key={opp.title} className="p-5 bg-white border border-[#E5E0D5] rounded-xl flex flex-col justify-between space-y-4">
              <div>
                <p className="text-xs text-[#B8862D] font-medium mb-1">{opp.type}</p>
                <h3 className="text-base font-semibold text-[#123524]">{opp.title}</h3>
                <p className="text-sm text-[#526058] mt-2 leading-relaxed">{opp.detail}</p>
              </div>
              <div className="pt-3 border-t border-[#E5E0D5] text-xs space-y-1">
                <p className="font-semibold text-[#1F6E4A] inline-flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" />
                  {opp.estimatedSaving}
                </p>
                <p className="text-[#7A867F]">{opp.status}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

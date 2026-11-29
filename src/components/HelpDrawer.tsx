import React, { useState } from 'react';
import { HelpCircle, Search, X, Compass } from 'lucide-react';
import { SupportedLanguage } from '../types/aabe.ts';
import { HELP_FAQS, t } from '../i18n/translations.ts';

interface HelpDrawerProps {
  isOpen: boolean;
  language: SupportedLanguage;
  activeTabContext?: string;
  onClose: () => void;
}

const CONTEXT_GUIDE: Record<string, { title: string; simpleMeaning: string }> = {
  today: {
    title: 'Your Today Screen',
    simpleMeaning:
      'Think of this as your morning notebook. It shows only what needs attention today, lets you ask questions in your language, and hides heavy charts unless you want them.',
  },
  operations: {
    title: 'Daily Work (Orders, Stock & Money)',
    simpleMeaning:
      'Every order you add updates your customer balance and ready stock automatically. You can turn extra modules on or off anytime as your business grows.',
  },
  workforce: {
    title: 'AI Workforce & Approvals',
    simpleMeaning:
      'Your 8 specialist assistants check stock, costs, and schedules together. Whenever money or stock would change, they wait for your Approve click first.',
  },
  future: {
    title: 'Forecasts & Business Digital Twin',
    simpleMeaning:
      'Forecasts estimate next month from your past sales. The Digital Twin lets you move sliders to test "What if I make 20% more?" safely before spending money.',
  },
  growth: {
    title: 'Growth & Sample Supplier Network',
    simpleMeaning:
      'Compare sample supplier rates and explore regional bulk-buying ideas. Unverified sample partners are clearly labeled so you stay informed.',
  },
  judges: {
    title: 'Live Demo & Judges Walkthrough',
    simpleMeaning:
      'Follow the 10-step Chervish story to watch AABE 2036 detect a rigid gift box shortage before wedding & birthday hampers stall, draft a restock request, and simulate expansion.',
  },
};

export const HelpDrawer: React.FC<HelpDrawerProps> = ({ isOpen, language, activeTabContext = 'today', onClose }) => {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const faqs = HELP_FAQS[language] || HELP_FAQS.en;
  const filteredFaqs = faqs.filter(
    (item) =>
      item.q.toLowerCase().includes(search.toLowerCase()) ||
      item.a.toLowerCase().includes(search.toLowerCase())
  );

  const contextInfo = CONTEXT_GUIDE[activeTabContext] || CONTEXT_GUIDE.today;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
      <div className="w-full max-w-md bg-[#FAF8F3] h-full border-l border-[#D4CEC1] flex flex-col">
        <div className="px-6 py-5 border-b border-[#E5E0D5] flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="w-5 h-5 text-[#123524]" />
            <h2 className="font-display text-xl font-semibold text-[#123524]">
              {t(language, 'helpMeUnderstand')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help drawer"
            className="p-2 text-[#526058] hover:text-[#18221D] rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Contextual Guide */}
          <div className="p-4 bg-[#E6F0EA]/60 border border-[#C7DCD0] rounded-xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#123524] mb-1.5">
              <Compass className="w-4 h-4" />
              <span>Where you are right now: {contextInfo.title}</span>
            </div>
            <p className="text-sm text-[#18221D] leading-relaxed">{contextInfo.simpleMeaning}</p>
          </div>

          {/* Searchable FAQs */}
          <div>
            <div className="relative mb-4">
              <Search className="w-4 h-4 text-[#526058] absolute left-3 top-3" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search simple answers..."
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-[#D4CEC1] rounded-lg text-sm focus:outline-none focus:border-[#123524]"
              />
            </div>

            <div className="space-y-4">
              {filteredFaqs.map((item) => (
                <div key={item.q} className="p-4 bg-white border border-[#E5E0D5] rounded-xl">
                  <h3 className="text-sm font-semibold text-[#123524] mb-1.5">{item.q}</h3>
                  <p className="text-sm text-[#526058] leading-relaxed mb-2">{item.a}</p>
                  <p className="text-xs text-[#1F6E4A] bg-[#FAF8F3] px-3 py-2 rounded-lg border border-[#E5E0D5]">
                    {item.example}
                  </p>
                </div>
              ))}
              {filteredFaqs.length === 0 && (
                <p className="text-sm text-[#526058] text-center py-6">
                  No matching question found. Try asking the Business Companion directly!
                </p>
              )}
            </div>
          </div>

          {/* 4-step Guided Walkthrough */}
          <div className="pt-4 border-t border-[#E5E0D5]">
            <h3 className="text-xs font-semibold text-[#526058] mb-3">Quick 4-Step Walkthrough</h3>
            <ol className="space-y-2.5 text-sm text-[#18221D]">
              <li>1. Check <strong>Today for Your Business</strong> for urgent orders or low stock.</li>
              <li>2. Speak or type in <strong>Your Business Companion</strong> in English, Telugu, or Hindi.</li>
              <li>3. Review any suggested purchase or reminder in <strong>AI Workforce</strong> and press Approve or Decline.</li>
              <li>4. Test expansion ideas safely in <strong>Future & Twin</strong> before committing cash.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};

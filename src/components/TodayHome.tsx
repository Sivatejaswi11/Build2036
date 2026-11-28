import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Mic,
  Package,
  Plus,
  Send,
  Sparkles,
  Square,
  UserPlus,
  Volume2,
  Wallet,
  X,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { OrchestratorResponse, SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { COMPANION_SAMPLE_PROMPTS, LANGUAGE_META, t } from '../i18n/translations.ts';
import { api } from '../lib/api.ts';
import { SpeechErrorKey, useSpeechRecognition } from '../hooks/useSpeechRecognition.ts';
import { Tilt3DCard } from './Motion3D.tsx';

interface TodayHomeProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
  onRefresh: () => Promise<void>;
  onNavigateTab: (tab: 'operations' | 'workforce' | 'future' | 'growth' | 'judges', subTab?: string) => void;
  onOpenQuickModal: (modal: 'order' | 'product' | 'expense' | 'customer') => void;
}

export const TodayHome: React.FC<TodayHomeProps> = ({
  workspace,
  language,
  onRefresh,
  onNavigateTab,
  onOpenQuickModal,
}) => {
  const [query, setQuery] = useState('');
  const [asking, setAsking] = useState(false);
  const [companionError, setCompanionError] = useState('');
  const [lastAnswer, setLastAnswer] = useState<OrchestratorResponse | null>(null);
  const [voiceLanguage, setVoiceLanguage] = useState<SupportedLanguage>(language);
  const [showAdvanced, setShowAdvanced] = useState(workspace.settings?.advancedMode ?? false);
  const companionInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setVoiceLanguage(language);
  }, [language]);

  const speech = useSpeechRecognition({
    lang: LANGUAGE_META[voiceLanguage].speechCode,
    onTranscriptChange: (fullTranscript) => {
      setQuery(fullTranscript);
    },
  });

  const getSpeechErrorText = (errKey: SpeechErrorKey | null): string => {
    if (!errKey) return '';
    switch (errKey) {
      case 'unsupported':
        return t(language, 'voiceUnsupported');
      case 'permission-denied':
        return t(language, 'voicePermissionDenied');
      case 'no-speech':
        return t(language, 'voiceNoSpeech');
      case 'no-microphone':
        return t(language, 'voiceNoMic');
      case 'network':
        return t(language, 'voiceNetworkError');
      default:
        return t(language, 'voiceGenericError');
    }
  };

  const lowStockItems = workspace.inventory.filter((i) => i.currentStock <= i.minStock);
  const activeOrders = workspace.orders.filter((o) => o.status !== 'delivered' && o.status !== 'cancelled');
  const pendingApprovals = workspace.approvalRequests.filter((a) => a.status === 'pending');

  const handleAsk = async (customText?: string) => {
    if (speech.isListening) {
      speech.abortListening();
    }
    const text = (customText ?? query).trim();
    if (!text) return;
    setAsking(true);
    setCompanionError('');
    speech.clearError();
    try {
      const res = await api.askCompanion(workspace.business.id, text, language);
      setLastAnswer(res);
      if (!customText) setQuery('');
      await onRefresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not reach the Business Companion.';
      setCompanionError(message);
    } finally {
      setAsking(false);
    }
  };

  const handleToggleVoice = () => {
    setCompanionError('');
    if (speech.isListening) {
      speech.stopListening();
      companionInputRef.current?.focus();
    } else {
      speech.startListening(query);
    }
  };

  const handleSpeakAnswer = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = LANGUAGE_META[language].speechCode;
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  };

  const toggleAdvancedMode = async () => {
    const next = !showAdvanced;
    setShowAdvanced(next);
    try {
      await api.updateSettings(workspace.business.id, { advancedMode: next });
    } catch {
      // Keep UI responsive
    }
  };

  const handleDismissInsight = async (recId: number) => {
    try {
      await api.dismissRecommendation(workspace.business.id, recId);
      await onRefresh();
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-10">
      {/* Personalized Greeting */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#E5E0D5]">
        <div>
          <p className="text-xs font-medium text-[#526058] mb-1.5">
            {workspace.business.name}
            {workspace.business.location ? ` · ${workspace.business.location}` : ''}
            {' · '}
            {workspace.blueprint.label}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#123524] text-balance">
            {t(language, 'greetingMorning')}
          </h1>
        </div>
        <button
          type="button"
          onClick={toggleAdvancedMode}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#D4CEC1] text-[#18221D] rounded-lg hover:bg-[#F3EFE6] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start lg:self-auto"
        >
          <BarChart3 className="w-3.5 h-3.5 text-[#123524]" />
          {showAdvanced ? t(language, 'hideAdvanced') : t(language, 'showAdvanced')}
        </button>
      </section>

      {/* B. YOUR BUSINESS COMPANION (Focal Anchor) */}
      <section className="bg-white border border-[#D4CEC1] rounded-2xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              {t(language, 'yourCompanion')}
            </h2>
            <p className="text-sm text-[#526058]">
              Ask in {LANGUAGE_META[language].native} or mixed everyday language—text or voice.
            </p>
          </div>
          {pendingApprovals.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab('workforce')}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#FFF1EE] border border-[#F4C4BC] text-[#C94433] text-xs font-semibold rounded-lg hover:bg-[#FFE3DD] transition-colors cursor-pointer"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-[#E85D4A]" />
              {pendingApprovals.length} Suggestion{pendingApprovals.length > 1 ? 's' : ''} Waiting for Approval
            </button>
          )}
        </div>

        {/* Voice Language Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#526058]">
              {t(language, 'voiceSpeakIn')}:
            </span>
            <div
              role="group"
              aria-label="Voice transcription language"
              className="inline-flex items-center bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg p-0.5"
            >
              {(['en', 'hi', 'te'] as SupportedLanguage[]).map((langKey) => {
                const active = voiceLanguage === langKey;
                return (
                  <button
                    key={langKey}
                    type="button"
                    onClick={() => {
                      setVoiceLanguage(langKey);
                      speech.clearError();
                    }}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#123524] text-[#FAF8F3]'
                        : 'text-[#526058] hover:text-[#18221D] hover:bg-[#EFEAE0]'
                    }`}
                  >
                    {LANGUAGE_META[langKey].native}
                  </button>
                );
              })}
            </div>
          </div>
          {!speech.isSupported && (
            <span className="text-xs text-[#B45309]">{t(language, 'voiceUnsupported')}</span>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk();
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <input
              ref={companionInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (speech.error) speech.clearError();
              }}
              placeholder={
                speech.isListening
                  ? t(language, 'voiceListening')
                  : t(language, 'companionPlaceholder')
              }
              className={`w-full pl-4 pr-14 py-3.5 bg-[#FAF8F3] border rounded-xl text-base text-[#18221D] placeholder:text-[#7A867F] focus:outline-none transition-colors ${
                speech.isListening
                  ? 'border-[#B91C1C] ring-1 ring-[#B91C1C]/30'
                  : 'border-[#D4CEC1] focus:border-[#123524]'
              }`}
            />
            <button
              type="button"
              onClick={handleToggleVoice}
              disabled={!speech.isSupported}
              title={speech.isListening ? t(language, 'voiceStop') : t(language, 'voiceStartTitle')}
              aria-label={speech.isListening ? t(language, 'voiceStop') : t(language, 'voiceStartTitle')}
              aria-pressed={speech.isListening}
              className={`absolute right-2 top-2 p-2.5 rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                speech.isListening
                  ? 'bg-[#E85D4A] text-white hover:bg-[#D44835]'
                  : 'text-[#123524] bg-[#EFEAE0] hover:bg-[#FFF1EE] hover:text-[#C94433]'
              }`}
            >
              {speech.isListening ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>
          <button
            type="submit"
            disabled={asking || !query.trim()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#E85D4A] text-white text-sm font-semibold rounded-xl hover:bg-[#D44835] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {asking ? 'Thinking...' : t(language, 'askAi')}
          </button>
        </form>

        {speech.isListening && (
          <div className="mt-3 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#B91C1C] animate-pulse shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#991B1B]">
                  {t(language, 'voiceLiveLabel')} ({LANGUAGE_META[voiceLanguage].native})
                </p>
                <p className="text-xs text-[#7F1D1D] truncate">
                  {speech.interimTranscript || t(language, 'voiceTapStopHint')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleVoice}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#B91C1C] text-white text-xs font-semibold rounded-lg hover:bg-[#991B1B] transition-colors shrink-0 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
              {t(language, 'voiceStop')}
            </button>
          </div>
        )}
        {speech.error && !speech.isListening && (
          <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-[#B45309]">
            <span>{getSpeechErrorText(speech.error)}</span>
            <button
              type="button"
              onClick={speech.clearError}
              aria-label="Dismiss voice notice"
              className="p-1 text-[#7A867F] hover:text-[#18221D] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {companionError && (
          <p className="mt-2 text-xs text-[#B91C1C]">{companionError}</p>
        )}

        {/* Friendly Suggestion Prompts */}
        <div className="flex flex-wrap gap-2 mt-4">
          {(COMPANION_SAMPLE_PROMPTS[language] || COMPANION_SAMPLE_PROMPTS.en).map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleAsk(prompt)}
              disabled={asking}
              className="px-3 py-1.5 text-xs bg-[#FAF8F3] border border-[#E5E0D5] text-[#18221D] rounded-lg hover:border-[#123524] hover:bg-[#F3EFE6] transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Coordinated Response */}
        {lastAnswer && (
          <div className="mt-6 pt-6 border-t border-[#E5E0D5] space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#526058]">
                  <span className="font-semibold text-[#123524]">
                    {lastAnswer.mode === 'gemini' ? 'Gemini Multi-Agent Orchestrator' : 'Rule-Based Multi-Agent Analysis'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{lastAnswer.agentSteps.length} specialists consulted</span>
                </div>
                <p className="text-base text-[#18221D] leading-relaxed">{lastAnswer.reply}</p>
                {lastAnswer.nextStepSuggestion && (
                  <p className="text-sm text-[#1F6E4A] font-medium">
                    Next step: {lastAnswer.nextStepSuggestion}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => handleSpeakAnswer(lastAnswer.reply)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#F3EFE6] border border-[#D4CEC1] rounded-lg hover:bg-[#E5E0D5] shrink-0 cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5 text-[#123524]" />
                {t(language, 'speakAnswer')}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
              {lastAnswer.agentSteps.map((step, idx) => (
                <div key={`${step.agentKey}-${idx}`} className="p-3.5 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl">
                  <p className="text-xs font-semibold text-[#123524] capitalize mb-1">
                    {step.agentKey} Agent
                  </p>
                  <p className="text-xs text-[#18221D] leading-relaxed">{step.findings}</p>
                </div>
              ))}
            </div>

            {lastAnswer.proposedActions.length > 0 && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('workforce')}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#123524] hover:underline cursor-pointer"
                >
                  Review prepared action in AI Workforce & Approvals
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* A. TODAY FOR YOUR BUSINESS */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            {t(language, 'todayForBusiness')}
          </h2>
          <button
            type="button"
            onClick={() => onNavigateTab('operations')}
            className="text-xs font-semibold text-[#123524] hover:underline cursor-pointer"
          >
            Open all operations
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Tilt3DCard intensity={6} className="rounded-xl">
            <button
              type="button"
              onClick={() => onNavigateTab('operations', 'orders')}
              className="w-full h-full p-5 text-left bg-white border border-[#E5E0D5] rounded-xl hover:border-[#E85D4A] transition-colors cursor-pointer"
            >
              <p className="text-xs text-[#526058] mb-2">{t(language, 'activeOrdersLabel')}</p>
              <p className="font-mono-num text-3xl font-semibold text-[#123524]">
                {workspace.metrics.activeOrdersCount}
              </p>
              <p className="text-xs text-[#526058] mt-2">
                {activeOrders[0]
                  ? `Next: ${activeOrders[0].customerName} (${activeOrders[0].dueDate})`
                  : 'No pending deliveries right now'}
              </p>
            </button>
          </Tilt3DCard>

          <Tilt3DCard intensity={6} className="rounded-xl">
            <button
              type="button"
              onClick={() => onNavigateTab('operations', 'inventory')}
              className="w-full h-full p-5 text-left bg-white border border-[#E5E0D5] rounded-xl hover:border-[#E85D4A] transition-colors cursor-pointer"
            >
              <p className="text-xs text-[#526058] mb-2">{t(language, 'lowStockLabel')}</p>
              <p className={`font-mono-num text-3xl font-semibold ${lowStockItems.length > 0 ? 'text-[#E85D4A]' : 'text-[#1F6E4A]'}`}>
                {lowStockItems.length}
              </p>
              <p className="text-xs text-[#526058] mt-2">
                {lowStockItems[0]
                  ? `${lowStockItems[0].name}: ${lowStockItems[0].currentStock} ${lowStockItems[0].unit} left`
                  : 'All tracked stock is healthy'}
              </p>
            </button>
          </Tilt3DCard>

          <Tilt3DCard intensity={6} className="rounded-xl">
            <button
              type="button"
              onClick={() => onNavigateTab('operations', 'customers')}
              className="w-full h-full p-5 text-left bg-white border border-[#E5E0D5] rounded-xl hover:border-[#E85D4A] transition-colors cursor-pointer"
            >
              <p className="text-xs text-[#526058] mb-2">{t(language, 'pendingPaymentsLabel')}</p>
              <p className="font-mono-num text-3xl font-semibold text-[#18221D]">
                ₹{Math.round(workspace.metrics.pendingPayments).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#526058] mt-2">
                Across {workspace.customers.filter((c) => c.pendingBalance > 0).length} customer accounts
              </p>
            </button>
          </Tilt3DCard>

          <Tilt3DCard intensity={6} className="rounded-xl">
            <button
              type="button"
              onClick={() => onNavigateTab('operations', 'finance')}
              className="w-full h-full p-5 text-left bg-white border border-[#E5E0D5] rounded-xl hover:border-[#E85D4A] transition-colors cursor-pointer"
            >
              <p className="text-xs text-[#526058] mb-2">{t(language, 'netSurplusLabel')}</p>
              <p className="font-mono-num text-3xl font-semibold text-[#1F6E4A]">
                ₹{Math.round(workspace.metrics.netProfit).toLocaleString('en-IN')}
              </p>
              <p className="text-xs text-[#526058] mt-2">
                Revenue ₹{Math.round(workspace.metrics.totalRevenue).toLocaleString('en-IN')} recorded
              </p>
            </button>
          </Tilt3DCard>
        </div>
      </section>

      {/* C. WHAT WE NOTICED + D. QUICK ACTIONS */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              {t(language, 'whatWeNoticed')}
            </h2>
            <span className="text-xs text-[#526058]">
              {workspace.business.isDemo ? 'From Annapurna demo records' : 'From your live records'}
            </span>
          </div>

          <div className="space-y-3">
            {workspace.recommendations.map((rec) => (
              <div key={rec.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl flex items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-xs text-[#526058]">
                    <span className="font-semibold text-[#123524] capitalize">{rec.agentKey} Agent</span>
                    {rec.impactEstimate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#B8862D] font-medium">{rec.impactEstimate}</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-[#18221D]">{rec.title}</h3>
                  <p className="text-sm text-[#526058] leading-relaxed">{rec.summary}</p>
                  <p className="text-xs text-[#1F6E4A]">{rec.whyItMatters}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDismissInsight(rec.id)}
                  title="Dismiss insight"
                  aria-label="Dismiss insight"
                  className="p-1.5 text-[#7A867F] hover:text-[#18221D] rounded-lg cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}

            {workspace.recommendations.length === 0 && (
              <div className="p-6 bg-white border border-[#E5E0D5] rounded-xl text-sm text-[#526058]">
                Everything looks steady right now. Ask your Business Companion anytime for a fresh checkup.
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            {t(language, 'quickActions')}
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onOpenQuickModal('order')}
              className="p-4 text-left bg-[#123524] text-[#FAF8F3] rounded-xl hover:bg-[#1A4731] transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5 mb-2" />
              <p className="text-sm font-semibold">{t(language, 'addOrder')}</p>
              <p className="text-xs text-[#D5E1DA] mt-0.5">Updates stock & sales</p>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickModal('product')}
              className="p-4 text-left bg-white border border-[#D4CEC1] rounded-xl hover:border-[#123524] transition-colors cursor-pointer"
            >
              <Package className="w-5 h-5 text-[#123524] mb-2" />
              <p className="text-sm font-semibold text-[#18221D]">{t(language, 'addProduct')}</p>
              <p className="text-xs text-[#526058] mt-0.5">Items or services</p>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickModal('expense')}
              className="p-4 text-left bg-white border border-[#D4CEC1] rounded-xl hover:border-[#123524] transition-colors cursor-pointer"
            >
              <Wallet className="w-5 h-5 text-[#123524] mb-2" />
              <p className="text-sm font-semibold text-[#18221D]">{t(language, 'recordExpense')}</p>
              <p className="text-xs text-[#526058] mt-0.5">Materials, wages, travel</p>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickModal('customer')}
              className="p-4 text-left bg-white border border-[#D4CEC1] rounded-xl hover:border-[#123524] transition-colors cursor-pointer"
            >
              <UserPlus className="w-5 h-5 text-[#123524] mb-2" />
              <p className="text-sm font-semibold text-[#18221D]">{t(language, 'addCustomer')}</p>
              <p className="text-xs text-[#526058] mt-0.5">Save phone & dues</p>
            </button>

            <button
              type="button"
              onClick={() => handleAsk('How is my overall business health today? Check cash, stock, and orders.')}
              className="p-4 text-left bg-[#F3EFE6] border border-[#E5E0D5] rounded-xl hover:border-[#123524] transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-5 h-5 text-[#1F6E4A] mb-2" />
              <p className="text-sm font-semibold text-[#18221D]">{t(language, 'checkHealth')}</p>
              <p className="text-xs text-[#526058] mt-0.5">Run 8-agent review</p>
            </button>

            <button
              type="button"
              onClick={() => companionInputRef.current?.focus()}
              className="p-4 text-left bg-[#F3EFE6] border border-[#E5E0D5] rounded-xl hover:border-[#123524] transition-colors cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-[#B8862D] mb-2" />
              <p className="text-sm font-semibold text-[#18221D]">{t(language, 'askAi')}</p>
              <p className="text-xs text-[#526058] mt-0.5">Voice or text question</p>
            </button>
          </div>
        </div>
      </section>

      {/* Optional Advanced Analytics (Hidden by Default) */}
      {showAdvanced && (
        <section className="bg-white border border-[#E5E0D5] rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#123524]">
                Detailed Revenue vs Expenses Trend
              </h2>
              <p className="text-xs text-[#526058]">
                Calculated directly from your recorded database transactions
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('future')}
              className="text-xs font-semibold text-[#123524] hover:underline cursor-pointer"
            >
              Open Forecasts & Digital Twin
            </button>
          </div>

          {workspace.financialSeries.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={workspace.financialSeries} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E0D5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#526058' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#526058' }} />
                  <Tooltip
                    formatter={(value: any) => `₹${Number(value).toLocaleString('en-IN')}`}
                    contentStyle={{ backgroundColor: '#FAF8F3', borderColor: '#D4CEC1', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#123524" fill="#1F6E4A" fillOpacity={0.18} strokeWidth={2} />
                  <Area type="monotone" dataKey="expense" name="Expenses" stroke="#E85D4A" fill="#E85D4A" fillOpacity={0.14} strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-[#526058] py-8 text-center">
              Add your first paid order or expense to see your financial trend chart.
            </p>
          )}
        </section>
      )}
    </div>
  );
};

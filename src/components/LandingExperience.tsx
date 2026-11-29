import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Globe2, HelpCircle, Mic, Play, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { SupportedLanguage } from '../types/aabe.ts';
import { LANGUAGE_META, t } from '../i18n/translations.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { EcosystemScene3D } from './EcosystemScene3D.tsx';
import { SpatialReveal, Tilt3DCard } from './Motion3D.tsx';
import chervishHampersImg from '../assets/images/chervish_gift_hampers_1795971271182.jpg';
import tailoringCraftImg from '../assets/images/msme_tailoring_craft_1795797439966.jpg';
import agriHandicraftImg from '../assets/images/msme_agri_handicraft_1795797440594.jpg';

interface LandingExperienceProps {
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onStartSetup: () => void;
  onExploreDemo: (openJudges?: boolean) => void;
  onOpenAuth: () => void;
  onOpenHelp: () => void;
  isLoadingDemo: boolean;
}

export const LandingExperience: React.FC<LandingExperienceProps> = ({
  language,
  onChangeLanguage,
  onStartSetup,
  onExploreDemo,
  onOpenAuth,
  onOpenHelp,
  isLoadingDemo,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [tailorImgFailed, setTailorImgFailed] = useState(false);
  const [craftImgFailed, setCraftImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#18221D]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FAF8F3]/95 backdrop-blur-sm border-b border-[#E5E0D5]">
        <div className="max-w-[1200px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a href="#top" className="font-display text-xl font-semibold tracking-tight text-[#123524] whitespace-nowrap shrink-0">
            AABE 2036
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#526058]">
            <a href="#vision" className="hover:text-[#C94433] transition-colors whitespace-nowrap shrink-0">
              Vision
            </a>
            <a href="#universal-engine" className="hover:text-[#C94433] transition-colors whitespace-nowrap shrink-0">
              Universal Engine
            </a>
            <a href="#workforce" className="hover:text-[#C94433] transition-colors whitespace-nowrap shrink-0">
              AI Workforce
            </a>
            <button
              type="button"
              onClick={() => onExploreDemo(true)}
              className="hover:text-[#C94433] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Judges Mode
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onExploreDemo(false)}
              disabled={isLoadingDemo}
              className="px-4 py-2 text-sm font-semibold bg-[#E85D4A] text-white rounded-lg hover:bg-[#D44835] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {isLoadingDemo ? 'Preparing Demo...' : t(language, 'exploreLiveDemo')}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="max-w-[1200px] mx-auto px-6 pt-10 pb-16">
        {/* Language & Beginner Toolbar below top header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-[#E5E0D5]">
          <div className="flex items-center gap-3 text-sm text-[#526058]">
            <Globe2 className="w-4 h-4 text-[#E85D4A]" />
            <span>{t(language, 'brandTagline')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <PWAInstallButton />
            <div className="inline-flex items-center bg-[#F3EFE6] border border-[#E5E0D5] rounded-lg p-1" role="group" aria-label="Language selection">
              {(['en', 'te', 'hi'] as SupportedLanguage[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeLanguage(code)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    language === code
                      ? 'bg-[#123524] text-[#FAF8F3]'
                      : 'text-[#526058] hover:text-[#18221D]'
                  }`}
                >
                  {LANGUAGE_META[code].native}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              className="px-3 py-1.5 text-xs font-medium text-[#123524] border border-[#D4CEC1] rounded-lg hover:border-[#E85D4A] hover:bg-[#FFF1EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t(language, 'signIn')}
            </button>
            <button
              type="button"
              onClick={onOpenHelp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#526058] hover:text-[#C94433] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              {t(language, 'helpMeUnderstand')}
            </button>
          </div>
        </div>

        {/* Prominent Domain Title Band */}
        <section className="pt-8 pb-4">
          <p className="text-xs font-semibold tracking-wide text-[#C94433] mb-2">
            Build 2036 Frontier · Adaptive Autonomous Business Ecosystem
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-[4rem] font-bold leading-[1.03] tracking-tight text-[#123524] text-balance">
            THE RISE OF <span className="text-[#E85D4A]">NEW INDIA</span>
          </h1>
        </section>

        {/* Hero Split with Interactive 3D Ecosystem Viewport */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-4 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h2 className="font-display text-2xl sm:text-3xl lg:text-[2.35rem] font-semibold leading-[1.15] tracking-tight text-[#123524] text-balance mb-4">
              {t(language, 'landingHeadline')}{' '}
              <span className="text-[#E85D4A]">In clear everyday motion.</span>
            </h2>
            <p className="text-base sm:text-lg text-[#526058] leading-relaxed max-w-xl mb-8">
              {t(language, 'landingSubhead')} No accounting jargon, no crowded spreadsheets—just one calm, multilingual 3D-intelligent partner that adapts to what you make or sell.
            </p>

            <div className="flex flex-wrap items-center gap-4 mb-8">
              <button
                type="button"
                onClick={onStartSetup}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold bg-[#E85D4A] text-white rounded-lg hover:bg-[#D44835] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
              >
                {t(language, 'setupMyBusiness')}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onExploreDemo(false)}
                disabled={isLoadingDemo}
                className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold bg-[#123524] text-[#FAF8F3] rounded-lg hover:bg-[#1A4731] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <Play className="w-4 h-4 text-[#FF8473]" />
                {t(language, 'exploreSample')}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#526058]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#E85D4A]" />
                No sign-up needed for live demo
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-[#1F6E4A]" />
                English, Telugu & Hindi voice
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#E85D4A]" />
                Owner approves every key action
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <EcosystemScene3D
              variant="ecosystem"
              heightClass="h-full min-h-[430px] lg:min-h-[470px]"
            />
          </div>
        </section>

        {/* Full-Width Key Proof Strip */}
        <SpatialReveal>
          <section id="vision" className="grid grid-cols-2 lg:grid-cols-4 gap-5 py-10 my-12 border-y border-[#E5E0D5]">
            {[
              { num: '10', title: 'Adaptive MSME Blueprints', sub: 'Bakery to tailoring, farming to services', accent: 'text-[#123524]' },
              { num: '8', title: 'Coordinated AI Specialists', sub: 'Shared context with human-in-the-loop control', accent: 'text-[#E85D4A]' },
              { num: '3', title: 'Languages + Mixed Speech', sub: 'English, తెలుగు & हिन्दी voice + text', accent: 'text-[#123524]' },
              { num: '0', title: 'Unapproved Transactions', sub: 'Every decision requires explicit owner sign-off', accent: 'text-[#C94433]' },
            ].map((item) => (
              <Tilt3DCard key={item.title} intensity={5} className="rounded-xl">
                <div className="p-5 h-full rounded-xl bg-white border border-[#E5E0D5]">
                  <p className={`font-mono-num text-3xl font-semibold ${item.accent}`}>{item.num}</p>
                  <p className="text-sm font-semibold text-[#18221D] mt-1.5">{item.title}</p>
                  <p className="text-xs text-[#526058] mt-1">{item.sub}</p>
                </div>
              </Tilt3DCard>
            ))}
          </section>
        </SpatialReveal>

        {/* Featured Live Sandbox Card */}
        <SpatialReveal delay={0.05}>
          <section className="mb-14">
            <Tilt3DCard intensity={4} className="rounded-2xl">
              <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E5E0D5] rounded-2xl overflow-hidden">
                <div className="lg:col-span-5 relative min-h-[260px] bg-[#F3EFE6]">
                  {!heroImgFailed ? (
                    <img
                      src={chervishHampersImg}
                      alt="Chervish handmade customized gift hampers arranged with satin ribbons, dried flowers, soy candles, and occasion calligraphy cards"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F3EFE6] to-[#FFF1EE]">
                      <Sparkles className="w-8 h-8 text-[#E85D4A] mb-3" />
                      <p className="font-display text-lg text-[#123524]">Chervish · Handmade Gift Hampers</p>
                      <p className="text-sm text-[#526058]">Custom Occasion Gifting Demonstration</p>
                    </div>
                  )}
                </div>
                <div className="lg:col-span-7 p-7 sm:p-9 flex flex-col justify-center">
                  <p className="text-xs font-semibold text-[#C94433] mb-2">
                    Featured Live Sandbox · Chervish — Handmade Occasion Gift Hampers
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#123524] text-balance mb-3">
                    Spot a gift box shortage before 32 wedding &amp; birthday hampers stall.
                  </h2>
                  <p className="text-sm sm:text-base text-[#526058] leading-relaxed mb-6">
                    Step inside Chervish&apos;s real-life small business studio: watch 8 coordinated AI agents track custom occasion notes, spot low rigid magnetic boxes, compare local packaging studios, protect ₹50,800 in orders, and wait for your one-click sign-off.
                  </p>
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onExploreDemo(false)}
                      disabled={isLoadingDemo}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold bg-[#E85D4A] text-white rounded-lg hover:bg-[#D44835] transition-colors cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      Open Chervish Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => onExploreDemo(true)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123524] hover:text-[#C94433] transition-colors cursor-pointer"
                    >
                      10-Step Judges Walkthrough
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          </section>
        </SpatialReveal>

        {/* Universal Engine Section */}
        <SpatialReveal>
          <section id="universal-engine" className="py-6">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold text-[#C94433] mb-2">01. One Universal Engine</p>
              <h2 className="font-display text-3xl font-semibold text-[#123524] text-balance mb-3">
                Software that reshapes itself around how you actually work.
              </h2>
              <p className="text-base text-[#526058]">
                Complexity stays inside the technology, never in front of the owner. Tell us what you sell, and AABE 2036 configures only the modules you need today.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              <div className="lg:col-span-5">
                <Tilt3DCard intensity={6} className="rounded-xl">
                  <div className="h-full bg-white border border-[#E5E0D5] rounded-xl overflow-hidden flex flex-col">
                    <div className="aspect-[4/3] bg-[#F3EFE6]">
                      {!tailorImgFailed ? (
                        <img
                          src={tailoringCraftImg}
                          alt="Indian boutique tailoring studio with handloom fabrics and measuring tools"
                          referrerPolicy="no-referrer"
                          onError={() => setTailorImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm text-[#526058]">Tailoring & Textile Studio</div>
                      )}
                    </div>
                    <div className="p-6 flex-1">
                      <p className="text-xs font-medium text-[#C94433] mb-1">Tailoring & Fashion · Custom Measurements</p>
                      <h3 className="font-display text-xl font-semibold text-[#123524] mb-2">
                        Tracks fittings, fabrics & trial dates
                      </h3>
                      <p className="text-sm text-[#526058] leading-relaxed">
                        Replaces expiry alerts with garment measurement notes, fabric yardage stock, and tailor deadline reminders.
                      </p>
                    </div>
                  </div>
                </Tilt3DCard>
              </div>

              <div className="lg:col-span-5">
                <Tilt3DCard intensity={6} className="rounded-xl">
                  <div className="h-full bg-white border border-[#E5E0D5] rounded-xl overflow-hidden flex flex-col">
                    <div className="aspect-[4/3] bg-[#F3EFE6]">
                      {!craftImgFailed ? (
                        <img
                          src={agriHandicraftImg}
                          alt="Indian handicraft and spice cooperative assembling eco-friendly festive hampers"
                          referrerPolicy="no-referrer"
                          onError={() => setCraftImgFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-sm text-[#526058]">Handicrafts & Agri Cooperative</div>
                      )}
                    </div>
                    <div className="p-6 flex-1">
                      <p className="text-xs font-medium text-[#C94433] mb-1">Handicrafts & Agriculture · Seasonal Harvests</p>
                      <h3 className="font-display text-xl font-semibold text-[#123524] mb-2">
                        Connects craft inputs, waste & bulk buyers
                      </h3>
                      <p className="text-sm text-[#526058] leading-relaxed">
                        Tracks clay, spices, and eco-packaging usage alongside regional cooperative buying opportunities.
                      </p>
                    </div>
                  </div>
                </Tilt3DCard>
              </div>

              <div className="lg:col-span-2 flex flex-col gap-4">
                <div className="p-5 bg-[#F3EFE6] border border-[#E5E0D5] rounded-xl flex-1">
                  <p className="text-xs font-semibold text-[#123524] mb-2">Also adapts to</p>
                  <ul className="space-y-2 text-sm text-[#526058]">
                    <li>Retail & Grocery</li>
                    <li>Manufacturing</li>
                    <li>Home Businesses</li>
                    <li>Local Services</li>
                    <li>Online & D2C</li>
                    <li>Hybrid Ventures</li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={onStartSetup}
                  className="p-4 text-left bg-[#E85D4A] text-white rounded-xl hover:bg-[#D44835] transition-colors cursor-pointer"
                >
                  <p className="text-sm font-semibold">Start 2-minute setup</p>
                  <p className="text-xs text-[#FFE2DD] mt-1">One simple question at a time</p>
                </button>
              </div>
            </div>
          </section>
        </SpatialReveal>

        {/* Multi-Agent Philosophy & Digital Twin Preview */}
        <SpatialReveal>
          <section id="workforce" className="py-12 mt-8 border-t border-[#E5E0D5] grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#C94433] mb-2">02. Coordinated Intelligence</p>
              <h2 className="font-display text-3xl font-semibold text-[#123524] text-balance mb-4">
                Eight specialist agents working as one thoughtful team.
              </h2>
              <p className="text-base text-[#526058] leading-relaxed mb-6">
                Instead of eight disconnected chat windows, our Decision Orchestrator checks stock, demand, suppliers, and cash flow together—then explains a single clear action for your approval.
              </p>
              <button
                type="button"
                onClick={() => onExploreDemo(true)}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#C94433] hover:text-[#123524] hover:underline transition-colors cursor-pointer"
              >
                <TrendingUp className="w-4 h-4" />
                Open Chervish 10-Step Live Walkthrough
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { title: 'Inventory & Expiry Watch', desc: 'Spots ingredients or fabrics running low before scheduled orders are delayed.' },
                { title: 'Finance & Margin Guard', desc: 'Explains where money went, tracks customer dues, and flags hidden cost hikes.' },
                { title: '3D Business Digital Twin', desc: 'Test "what if production rises 20%?" with live 3D simulation before spending a rupee.' },
                { title: 'Owner Approval Control', desc: 'Agents prepare purchase requests and reminders, but never act without your click.' },
              ].map((item) => (
                <Tilt3DCard key={item.title} intensity={5} className="rounded-xl">
                  <div className="p-5 h-full bg-white border border-[#E5E0D5] rounded-xl">
                    <h3 className="text-base font-semibold text-[#123524] mb-1.5">{item.title}</h3>
                    <p className="text-sm text-[#526058] leading-relaxed">{item.desc}</p>
                  </div>
                </Tilt3DCard>
              ))}
            </div>
          </section>
        </SpatialReveal>
      </main>

      <footer className="border-t border-[#E5E0D5] bg-[#F3EFE6]/70 py-8 px-6">
        <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#526058]">
          <div>
            <span className="font-display font-semibold text-[#123524] text-sm">AABE 2036</span>
            <span className="mx-2 text-[#E85D4A]" aria-hidden="true">·</span>
            <span>Adaptive Autonomous Business Ecosystem for New India MSMEs</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onExploreDemo(false)} className="hover:text-[#C94433] cursor-pointer">
              Sample Business
            </button>
            <button type="button" onClick={() => onExploreDemo(true)} className="hover:text-[#C94433] cursor-pointer">
              Judges Presentation
            </button>
            <button type="button" onClick={onOpenHelp} className="hover:text-[#C94433] cursor-pointer">
              Help Me Understand
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

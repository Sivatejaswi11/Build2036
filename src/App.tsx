import React, { useCallback, useEffect, useState } from 'react';
import {
  Briefcase,
  Compass,
  Cpu,
  HelpCircle,
  Home,
  LineChart,
  LogOut,
  Menu,
  Plus,
  Presentation,
  RotateCcw,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { AuthUser, BusinessRecord, SupportedLanguage, WorkspaceSummary } from './types/aabe.ts';
import { LANGUAGE_META, t } from './i18n/translations.ts';
import { api, setAuthToken } from './lib/api.ts';
import { auth } from './lib/firebase.ts';
import {
  syncBusinessWorkspaceToFirestore,
  syncOwnerProfileToFirestore,
} from './lib/firestoreSync.ts';
import { useFirebaseAuth } from './components/FirebaseProvider.tsx';
import { LandingExperience } from './components/LandingExperience.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { OnboardingWizard } from './components/OnboardingWizard.tsx';
import { HelpDrawer } from './components/HelpDrawer.tsx';
import { TodayHome } from './components/TodayHome.tsx';
import { DailyWorkOperations } from './components/DailyWorkOperations.tsx';
import { AiWorkforceApprovals } from './components/AiWorkforceApprovals.tsx';
import { ForecastsAndTwin } from './components/ForecastsAndTwin.tsx';
import { GrowthAndNetwork } from './components/GrowthAndNetwork.tsx';
import { JudgesDemoMode } from './components/JudgesDemoMode.tsx';
import { QuickActionModal } from './components/QuickActionModal.tsx';
import { OfflineSyncBar } from './components/OfflineSyncBar.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';

type ViewMode = 'landing' | 'onboarding' | 'workspace';
type WorkspaceTab = 'today' | 'operations' | 'workforce' | 'future' | 'growth' | 'judges';

export default function App() {
  const [view, setView] = useState<ViewMode>('landing');
  const [language, setLanguage] = useState<SupportedLanguage>('en');
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [userBusinesses, setUserBusinesses] = useState<BusinessRecord[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<number | null>(null);
  const [workspace, setWorkspace] = useState<WorkspaceSummary | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');

  const { firebaseUser, authReady } = useFirebaseAuth();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('today');
  const [operationsSubTab, setOperationsSubTab] = useState<string>('orders');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [quickModal, setQuickModal] = useState<'order' | 'product' | 'expense' | 'customer' | null>(null);
  const [isLoadingDemo, setIsLoadingDemo] = useState(false);

  useEffect(() => {
    const handleQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const loadWorkspace = useCallback(async (businessId: number) => {
    setWorkspaceLoading(true);
    setWorkspaceError('');
    try {
      const summary = await api.getWorkspaceSummary(businessId);
      setWorkspace(summary);
      setActiveBusinessId(businessId);
    } catch (err: any) {
      setWorkspaceError(err.message || 'Could not load your business workspace.');
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    if (!currentUser) {
      void (async () => {
        try {
          const token = await firebaseUser.getIdToken();
          setAuthToken(token);
          const synced = await api.syncFirebaseUser();
          setCurrentUser(synced.user);
          setUserBusinesses(synced.businesses);
        } catch {
          // Offline or backend unavailable; keep current view responsive
        }
      })();
    }
  }, [authReady, firebaseUser, currentUser]);

  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified) return;
    void syncOwnerProfileToFirestore(firebaseUser, language).catch(() => {});
    if (workspace?.business && !workspace.business.isDemo) {
      void syncBusinessWorkspaceToFirestore(firebaseUser, workspace.business).catch(() => {});
    }
  }, [authReady, firebaseUser, language, workspace?.business]);

  const handleChangeLanguage = async (lang: SupportedLanguage) => {
    setLanguage(lang);
    if (activeBusinessId) {
      try {
        await api.updateSettings(activeBusinessId, { language: lang });
      } catch {
        // Non-blocking
      }
    }
  };

  const handleExploreDemo = async (openJudges = false) => {
    setIsLoadingDemo(true);
    try {
      const { businessId } = await api.initAnnapurnaDemo();
      await loadWorkspace(businessId);
      setActiveTab(openJudges ? 'judges' : 'today');
      setView('workspace');
    } catch (err: any) {
      setWorkspaceError(err.message || 'Could not start demo.');
    } finally {
      setIsLoadingDemo(false);
    }
  };

  const handleResetDemo = async () => {
    setWorkspaceLoading(true);
    try {
      const { businessId } = await api.resetAnnapurnaDemo();
      await loadWorkspace(businessId);
    } finally {
      setWorkspaceLoading(false);
    }
  };

  const handleAuthenticated = async (user: AuthUser, businesses: BusinessRecord[]) => {
    setCurrentUser(user);
    setUserBusinesses(businesses);
    setAuthModalOpen(false);
    if (businesses.length > 0) {
      await loadWorkspace(businesses[0].id);
      setActiveTab('today');
      setView('workspace');
    } else {
      setView('onboarding');
    }
  };

  const handleSignOut = async () => {
    setAuthToken(null);
    setCurrentUser(null);
    setUserBusinesses([]);
    setWorkspace(null);
    setActiveBusinessId(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore if signed in via custom session
    }
    setView('landing');
  };

  const navigateTab = (tab: WorkspaceTab, subTab?: string) => {
    if (subTab) setOperationsSubTab(subTab);
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  const navItems: Array<{ key: WorkspaceTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { key: 'today', label: t(language, 'navToday'), icon: <Home className="w-4 h-4" /> },
    { key: 'operations', label: t(language, 'navDailyWork'), icon: <Briefcase className="w-4 h-4" /> },
    {
      key: 'workforce',
      label: t(language, 'navAiWorkforce'),
      icon: <Cpu className="w-4 h-4" />,
      badge: workspace?.metrics.pendingApprovalsCount || 0,
    },
    { key: 'future', label: t(language, 'navFutureTwin'), icon: <LineChart className="w-4 h-4" /> },
    { key: 'growth', label: t(language, 'navGrowth'), icon: <Compass className="w-4 h-4" /> },
    { key: 'judges', label: t(language, 'navJudges'), icon: <Presentation className="w-4 h-4" /> },
  ];

  return (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <OfflineSyncBar
        onSynced={() => {
          if (activeBusinessId) return loadWorkspace(activeBusinessId);
        }}
      />

      {view === 'landing' && (
        <LandingExperience
          language={language}
          onChangeLanguage={handleChangeLanguage}
          onStartSetup={() => setView('onboarding')}
          onExploreDemo={handleExploreDemo}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          isLoadingDemo={isLoadingDemo}
        />
      )}

      {view === 'onboarding' && (
        <OnboardingWizard
          language={language}
          onChangeLanguage={handleChangeLanguage}
          currentUser={currentUser}
          onAuthenticated={(u) => setCurrentUser(u)}
          onComplete={async (biz) => {
            setUserBusinesses((prev) => [biz, ...prev]);
            await loadWorkspace(biz.id);
            setActiveTab('today');
            setView('workspace');
          }}
          onBackHome={() => setView(workspace ? 'workspace' : 'landing')}
        />
      )}

      {view === 'workspace' && (
        <div className="min-h-screen bg-[#FAF8F3] text-[#18221D] flex flex-col">
          {/* Demo Banner */}
          {workspace?.business.isDemo && (
            <div className="bg-[#123524] text-[#FAF8F3] px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3">
              <span>{t(language, 'demoBanner')}</span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="inline-flex items-center gap-1 underline hover:text-[#E5D3A3] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t(language, 'resetDemo')}
                </button>
                <button
                  type="button"
                  onClick={() => setView('onboarding')}
                  className="px-3 py-1 bg-[#E85D4A] text-white font-semibold rounded hover:bg-[#D44835] transition-colors cursor-pointer"
                >
                  {t(language, 'setupMyBusiness')}
                </button>
              </div>
            </div>
          )}

          <div className="flex-1 flex">
            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex w-64 shrink-0 bg-white border-r border-[#E5E0D5] flex-col justify-between p-5">
              <div className="space-y-6">
                <div>
                  <button
                    type="button"
                    onClick={() => setView('landing')}
                    className="font-display text-xl font-semibold text-[#123524] cursor-pointer"
                  >
                    AABE 2036
                  </button>
                  <p className="text-xs text-[#526058] mt-1 truncate">
                    {workspace?.business.name || 'Loading...'}
                  </p>
                </div>

                {userBusinesses.length > 1 && (
                  <select
                    value={activeBusinessId || ''}
                    onChange={(e) => loadWorkspace(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg"
                  >
                    {userBusinesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                )}

                <nav className="space-y-1">
                  {navItems.map((item) => {
                    const active = activeTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => navigateTab(item.key)}
                        className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm rounded-xl transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#123524] text-[#FAF8F3] font-semibold shadow-sm'
                            : 'text-[#526058] hover:bg-[#FFF1EE] hover:text-[#18221D] font-medium'
                        }`}
                      >
                        <span className="flex items-center gap-3 whitespace-nowrap">
                          <span className={active ? 'text-[#FF8473]' : ''}>{item.icon}</span>
                          {item.label}
                        </span>
                        {item.badge ? (
                          <span className={`font-mono-num text-xs px-1.5 py-0.5 rounded ${active ? 'bg-[#E85D4A] text-white' : 'text-[#C94433] bg-[#FFF1EE] font-semibold'}`}>
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="space-y-2 pt-4 border-t border-[#E5E0D5]">
                <button
                  type="button"
                  onClick={() => setView('onboarding')}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#123524] hover:bg-[#FAF8F3] rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Another Business
                </button>
                {currentUser ? (
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#526058] hover:text-[#B91C1C] rounded-lg cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    {t(language, 'signOut')} ({currentUser.name})
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="w-full text-left px-3 py-2 text-xs font-semibold text-[#123524] hover:underline cursor-pointer"
                  >
                    {t(language, 'signIn')} / Save Own Business
                  </button>
                )}
              </div>
            </aside>

            {/* Mobile Drawer */}
            {mobileMenuOpen && (
              <div className="fixed inset-0 z-40 lg:hidden flex">
                <div className="w-64 bg-white h-full border-r border-[#D4CEC1] p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="font-display text-lg font-semibold text-[#123524]">AABE 2036</span>
                      <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 cursor-pointer">
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <nav className="space-y-1">
                      {navItems.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => navigateTab(item.key)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm rounded-xl cursor-pointer ${
                            activeTab === item.key ? 'bg-[#123524] text-white font-semibold' : 'text-[#526058]'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            {item.icon}
                            {item.label}
                          </span>
                        </button>
                      ))}
                    </nav>
                  </div>
                </div>
                <div className="flex-1 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
              </div>
            )}

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-w-0">
              {/* Top Utility Bar */}
              <header className="bg-white/90 backdrop-blur-sm border-b border-[#E5E0D5] px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(true)}
                    className="lg:hidden p-2 -ml-2 text-[#18221D] cursor-pointer"
                    aria-label="Open menu"
                  >
                    <Menu className="w-5 h-5" />
                  </button>
                  <div className="text-xs sm:text-sm text-[#526058] truncate">
                    <span className="font-semibold text-[#123524]">{workspace?.business.name}</span>
                    <span className="mx-2" aria-hidden="true">/</span>
                    <span>{navItems.find((i) => i.key === activeTab)?.label}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="inline-flex items-center bg-[#FAF8F3] border border-[#E5E0D5] rounded-lg p-0.5">
                    {(['en', 'te', 'hi'] as SupportedLanguage[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleChangeLanguage(code)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                          language === code ? 'bg-[#123524] text-white' : 'text-[#526058]'
                        }`}
                      >
                        {LANGUAGE_META[code].native}
                      </button>
                    ))}
                  </div>

                  <PWAInstallButton />

                  <button
                    type="button"
                    onClick={() => setHelpOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FAF8F3] border border-[#D4CEC1] text-[#123524] rounded-lg hover:bg-[#F3EFE6] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t(language, 'helpMeUnderstand')}</span>
                  </button>
                </div>
              </header>

              <main className="flex-1 p-5 sm:p-8 max-w-[1160px] w-full mx-auto">
                {workspaceLoading && !workspace ? (
                  <div className="py-16 text-center text-sm text-[#526058]">
                    Loading your business workspace...
                  </div>
                ) : workspaceError ? (
                  <div className="p-6 bg-[#FEF2F2] border border-[#FECACA] rounded-xl text-sm text-[#B91C1C]">
                    {workspaceError}
                  </div>
                ) : workspace ? (
                  <>
                    {activeTab === 'today' && (
                      <TodayHome
                        workspace={workspace}
                        language={language}
                        onRefresh={() => loadWorkspace(workspace.business.id)}
                        onNavigateTab={navigateTab}
                        onOpenQuickModal={(m) => setQuickModal(m)}
                      />
                    )}
                    {activeTab === 'operations' && (
                      <DailyWorkOperations
                        workspace={workspace}
                        language={language}
                        initialSubTab={operationsSubTab}
                        onRefresh={() => loadWorkspace(workspace.business.id)}
                        onOpenQuickModal={(m) => setQuickModal(m)}
                      />
                    )}
                    {activeTab === 'workforce' && (
                      <AiWorkforceApprovals
                        workspace={workspace}
                        language={language}
                        onRefresh={() => loadWorkspace(workspace.business.id)}
                      />
                    )}
                    {activeTab === 'future' && (
                      <ForecastsAndTwin
                        workspace={workspace}
                        language={language}
                        onRefresh={() => loadWorkspace(workspace.business.id)}
                      />
                    )}
                    {activeTab === 'growth' && (
                      <GrowthAndNetwork workspace={workspace} language={language} />
                    )}
                    {activeTab === 'judges' && (
                      <JudgesDemoMode
                        workspace={workspace}
                        language={language}
                        onRefresh={() => loadWorkspace(workspace.business.id)}
                        onNavigateTab={navigateTab}
                        onResetDemo={handleResetDemo}
                      />
                    )}
                  </>
                ) : null}
              </main>
            </div>
          </div>
        </div>
      )}

      <AuthModal
        isOpen={authModalOpen}
        language={language}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <HelpDrawer
        isOpen={helpOpen}
        language={language}
        activeTabContext={activeTab}
        onClose={() => setHelpOpen(false)}
      />

      {workspace && (
        <QuickActionModal
          modalType={quickModal}
          workspace={workspace}
          onClose={() => setQuickModal(null)}
          onSuccess={() => loadWorkspace(workspace.business.id)}
        />
      )}
    </>
  );
}

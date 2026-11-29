import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { AuthUser, BusinessRecord, SupportedLanguage } from '../types/aabe.ts';
import { LANGUAGE_META, t } from '../i18n/translations.ts';
import { api, setAuthToken } from '../lib/api.ts';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import {
  syncBusinessWorkspaceToFirestore,
  syncOwnerProfileToFirestore,
} from '../lib/firestoreSync.ts';

interface OnboardingWizardProps {
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  currentUser: AuthUser | null;
  onAuthenticated: (user: AuthUser) => void;
  onComplete: (business: BusinessRecord) => void;
  onBackHome: () => void;
}

const BUSINESS_CATEGORIES = [
  { key: 'food_bakery', label: 'Food and Bakery', hint: 'Ingredients, recipes, expiry dates, orders' },
  { key: 'tailoring_fashion', label: 'Tailoring and Fashion', hint: 'Measurements, fabrics, fittings, deadlines' },
  { key: 'retail_grocery', label: 'Retail and Grocery', hint: 'Shelf stock, billing, suppliers, expiry' },
  { key: 'agriculture', label: 'Agriculture & Farming', hint: 'Crop cycles, inputs, harvest, mandi sales' },
  { key: 'manufacturing', label: 'Manufacturing', hint: 'Raw materials, production batches, quality' },
  { key: 'handicrafts', label: 'Handicrafts & Artisans', hint: 'Craft materials, custom work, hampers' },
  { key: 'services', label: 'Services & Repairs', hint: 'Bookings, technicians, customer payments' },
  { key: 'home_based', label: 'Home-Based Business', hint: 'Small batches, neighborhood orders, jars' },
  { key: 'online', label: 'Online / D2C Business', hint: 'Dispatches, mailers, online catalog' },
  { key: 'hybrid', label: 'Custom or Hybrid Business', hint: 'Combine products and services freely' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  language,
  onChangeLanguage,
  currentUser,
  onAuthenticated,
  onComplete,
  onBackHome,
}) => {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('food_bakery');
  const [secondaryCategories, setSecondaryCategories] = useState<string[]>([]);
  const [location, setLocation] = useState('');
  const [primaryOffering, setPrimaryOffering] = useState('');
  const [teamSize, setTeamSize] = useState('1-5');
  const [primaryChallenge, setPrimaryChallenge] = useState('');

  // Quick account creation step if user hasn't signed in yet
  const [accountName, setAccountName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdBiz, setCreatedBiz] = useState<BusinessRecord | null>(null);

  const totalQuestions = 7;

  const toggleSecondary = (key: string) => {
    if (key === category) return;
    setSecondaryCategories((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].slice(0, 2)
    );
  };

  const finalizeBusinessCreation = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await api.createBusiness({
        name: name.trim(),
        category,
        secondaryCategories,
        location: location.trim(),
        teamSize,
        primaryOffering: primaryOffering.trim(),
        primaryChallenge: primaryChallenge.trim(),
        language,
      });
      if (auth.currentUser?.emailVerified) {
        try {
          await syncBusinessWorkspaceToFirestore(auth.currentUser, res.business);
        } catch {
          // Non-blocking cloud sync
        }
      }
      setCreatedBiz(res.business);
      setStep(8);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not finish setting up your workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAuthAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (authMode === 'register') {
        const reg = await api.register({
          name: accountName || name || 'Owner',
          email: accountEmail,
          password: accountPassword,
          preferredLanguage: language,
        });
        setAuthToken(reg.token);
        onAuthenticated(reg.user);
      } else {
        const login = await api.login({ email: accountEmail, password: accountPassword });
        setAuthToken(login.token);
        onAuthenticated(login.user);
      }
      await finalizeBusinessCreation();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Please check your email and password.');
      setSubmitting(false);
    }
  };

  const handleGoogleAndCreate = async () => {
    setError('');
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await cred.user.getIdToken();
      setAuthToken(idToken);
      const synced = await api.syncFirebaseUser();
      try {
        await syncOwnerProfileToFirestore(cred.user, language);
      } catch {
        // Non-blocking cloud sync
      }
      onAuthenticated(synced.user);
      await finalizeBusinessCreation();
    } catch (err: unknown) {
      const code = (err as { code?: string } | null)?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Google Sign-In was cancelled before completing. Please try again.');
      } else if (code === 'auth/popup-blocked') {
        setError('Sign-in popup was blocked by your browser. Please allow popups or use email below.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Google Sign-In is not enabled for this domain yet — use Email & Password below to create your business space immediately.');
      } else {
        setError(err instanceof Error ? err.message : 'Google Sign-In could not finish.');
      }
      setSubmitting(false);
    }
  };

  const goNext = () => {
    setError('');
    if (step === 0 && name.trim().length < 2) {
      setError('Please enter a short name for your business.');
      return;
    }
    if (step === 6) {
      if (currentUser) {
        finalizeBusinessCreation();
      } else {
        setStep(7);
      }
      return;
    }
    setStep((s) => s + 1);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#18221D] flex flex-col">
      <header className="border-b border-[#E5E0D5] px-6 py-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#526058] hover:text-[#123524] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <span className="font-display text-lg font-semibold text-[#123524]">AABE 2036</span>
        <div className="inline-flex items-center bg-[#F3EFE6] border border-[#E5E0D5] rounded-lg p-1">
          {(['en', 'te', 'hi'] as SupportedLanguage[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onChangeLanguage(code)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                language === code ? 'bg-[#123524] text-[#FAF8F3]' : 'text-[#526058]'
              }`}
            >
              {LANGUAGE_META[code].native}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-2xl bg-white border border-[#E5E0D5] rounded-2xl p-8 sm:p-10">
          {step < 7 && (
            <div className="mb-8">
              <div className="flex items-center justify-between text-xs text-[#526058] mb-2">
                <span>Step {step + 1} of {totalQuestions}</span>
                <span>Simple Conversational Setup</span>
              </div>
              <div className="w-full h-1.5 bg-[#F3EFE6] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#123524] to-[#E85D4A] transition-all duration-300"
                  style={{ width: `${((step + 1) / totalQuestions) * 100}%` }}
                />
              </div>
            </div>
          )}

          {step === 0 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                What should we call your business?
              </h1>
              <p className="text-sm text-[#526058] mb-6">
                Use your shop name, brand name, or even your own name—you can always update it later.
              </p>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Chervish Gift Hampers, Kaveri Tailors, Green Leaf Farm"
                className="w-full px-4 py-3.5 bg-[#FAF8F3] border border-[#D4CEC1] rounded-xl text-base focus:outline-none focus:border-[#123524]"
                autoFocus
              />
            </div>
          )}

          {step === 1 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-2">
                What kind of business do you run?
              </h1>
              <p className="text-sm text-[#526058] mb-5">
                Pick your main category. We will set up only the tools that match your work.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                {BUSINESS_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setCategory(cat.key)}
                    className={`p-3.5 text-left rounded-xl border transition-colors cursor-pointer ${
                      category === cat.key
                        ? 'bg-[#123524] text-[#FAF8F3] border-[#123524]'
                        : 'bg-[#FAF8F3] text-[#18221D] border-[#E5E0D5] hover:border-[#123524]'
                    }`}
                  >
                    <p className="text-sm font-semibold">{cat.label}</p>
                    <p className={`text-xs mt-0.5 ${category === cat.key ? 'text-[#D5E1DA]' : 'text-[#526058]'}`}>
                      {cat.hint}
                    </p>
                  </button>
                ))}
              </div>
              <div>
                <p className="text-xs font-medium text-[#526058] mb-2">Optional: Combine with another activity?</p>
                <div className="flex flex-wrap gap-2">
                  {BUSINESS_CATEGORIES.filter((c) => c.key !== category).slice(0, 5).map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => toggleSecondary(cat.key)}
                      className={`px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                        secondaryCategories.includes(cat.key)
                          ? 'bg-[#E6F0EA] border-[#1F6E4A] text-[#123524] font-medium'
                          : 'bg-white border-[#E5E0D5] text-[#526058]'
                      }`}
                    >
                      + {cat.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                Where is your business located?
              </h1>
              <p className="text-sm text-[#526058] mb-6">
                Your city or town helps us tailor local supplier and regional insights.
              </p>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Vijayawada, Warangal, Jaipur, Pune"
                className="w-full px-4 py-3.5 bg-[#FAF8F3] border border-[#D4CEC1] rounded-xl text-base focus:outline-none focus:border-[#123524]"
              />
            </div>
          )}

          {step === 3 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                Which language are you most comfortable with?
              </h1>
              <p className="text-sm text-[#526058] mb-6">
                Your entire workspace, voice assistant, and insights will adapt to this language.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {(['en', 'te', 'hi'] as SupportedLanguage[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => onChangeLanguage(code)}
                    className={`p-5 rounded-xl border text-left transition-colors cursor-pointer ${
                      language === code
                        ? 'bg-[#123524] text-[#FAF8F3] border-[#123524]'
                        : 'bg-[#FAF8F3] text-[#18221D] border-[#E5E0D5] hover:border-[#123524]'
                    }`}
                  >
                    <p className="text-lg font-semibold">{LANGUAGE_META[code].native}</p>
                    <p className={`text-xs mt-1 ${language === code ? 'text-[#D5E1DA]' : 'text-[#526058]'}`}>
                      {LANGUAGE_META[code].name}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                What do you sell or offer?
              </h1>
              <p className="text-sm text-[#526058] mb-6">
                Describe it in your own everyday words. We'll also include helpful starter items you can edit anytime.
              </p>
              <textarea
                rows={3}
                value={primaryOffering}
                onChange={(e) => setPrimaryOffering(e.target.value)}
                placeholder="e.g. Handmade customized occasion gift hampers, custom wedding blouses, organic spices"
                className="w-full px-4 py-3 bg-[#FAF8F3] border border-[#D4CEC1] rounded-xl text-base focus:outline-none focus:border-[#123524]"
              />
            </div>
          )}

          {step === 5 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                How many people help you run your business?
              </h1>
              <p className="text-sm text-[#526058] mb-6">
                This helps decide whether to highlight team task checklists right away.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {['Just me', '2-5 people', '6-15 people', '15+ team'].map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setTeamSize(opt)}
                    className={`py-4 px-3 rounded-xl border text-sm font-medium cursor-pointer ${
                      teamSize === opt
                        ? 'bg-[#123524] text-[#FAF8F3] border-[#123524]'
                        : 'bg-[#FAF8F3] text-[#18221D] border-[#E5E0D5]'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 6 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                What is your biggest challenge right now?
              </h1>
              <p className="text-sm text-[#526058] mb-5">
                Your AI partner will pay extra attention to this area from day one.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {[
                  'Tracking orders and pending customer payments',
                  'Running out of raw materials unexpectedly',
                  'Understanding actual profit after expenses',
                  'Planning growth and pricing confidently',
                ].map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setPrimaryChallenge(ch)}
                    className={`p-3.5 text-left text-sm rounded-xl border cursor-pointer ${
                      primaryChallenge === ch
                        ? 'bg-[#123524] text-[#FAF8F3] border-[#123524]'
                        : 'bg-[#FAF8F3] text-[#18221D] border-[#E5E0D5]'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={primaryChallenge}
                onChange={(e) => setPrimaryChallenge(e.target.value)}
                placeholder="Or type your own challenge..."
                className="w-full px-4 py-3 bg-[#FAF8F3] border border-[#D4CEC1] rounded-xl text-sm focus:outline-none focus:border-[#123524]"
              />
            </div>
          )}

          {step === 7 && (
            <div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-2">
                Save your business space securely
              </h1>
              <p className="text-sm text-[#526058] mb-5">
                Create a free owner account so "{name}" and all your future records stay private to you.
              </p>

              <button
                type="button"
                onClick={handleGoogleAndCreate}
                disabled={submitting}
                className="w-full py-2.5 px-4 mb-4 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm font-medium hover:bg-[#F3EFE6] cursor-pointer"
              >
                Continue with Google
              </button>

              <form onSubmit={handleAuthAndCreate} className="space-y-3">
                {authMode === 'register' && (
                  <input
                    type="text"
                    required
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Your Full Name"
                    className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm"
                  />
                )}
                <input
                  type="email"
                  required
                  value={accountEmail}
                  onChange={(e) => setAccountEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="Password (min 8 chars, letters + numbers)"
                  className="w-full px-3.5 py-2.5 bg-[#FAF8F3] border border-[#D4CEC1] rounded-lg text-sm"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 px-4 bg-[#123524] text-[#FAF8F3] font-semibold text-sm rounded-lg hover:bg-[#1A4731] cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Setting up your business...' : 'Finish & Open My Business Space'}
                </button>
              </form>
              <p className="mt-3 text-xs text-center text-[#526058]">
                {authMode === 'register' ? 'Already registered? ' : 'Need a new account? '}
                <button
                  type="button"
                  onClick={() => setAuthMode(authMode === 'register' ? 'login' : 'register')}
                  className="font-semibold text-[#123524] hover:underline cursor-pointer"
                >
                  {authMode === 'register' ? 'Sign in' : 'Create account'}
                </button>
              </p>
            </div>
          )}

          {step === 8 && createdBiz && (
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-full bg-[#E6F0EA] text-[#123524] flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1 className="font-display text-3xl font-semibold text-[#123524] mb-3">
                {t(language, 'onboardingReadyTitle')}
              </h1>
              <p className="text-sm text-[#526058] max-w-md mx-auto mb-6">
                {t(language, 'onboardingReadySub')}
              </p>

              <div className="text-left bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl p-5 mb-6 space-y-2.5 text-sm">
                <div className="flex items-center gap-2 font-semibold text-[#123524]">
                  <Sparkles className="w-4 h-4 text-[#B8862D]" />
                  <span>What we prepared for {createdBiz.name}</span>
                </div>
                <p className="text-[#526058]">
                  • Tailored daily operations for <strong>{BUSINESS_CATEGORIES.find((c) => c.key === createdBiz.category)?.label}</strong>
                </p>
                <p className="text-[#526058]">
                  • Starter products & stock items you can edit or replace anytime
                </p>
                <p className="text-[#526058]">
                  • 8 coordinated AI assistants ready in {LANGUAGE_META[language].native}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onComplete(createdBiz)}
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#123524] text-[#FAF8F3] text-sm font-semibold rounded-lg hover:bg-[#1A4731] cursor-pointer"
              >
                {t(language, 'openWorkspace')}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div className="mt-4 p-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-xs text-[#B91C1C]">
              {error}
            </div>
          )}

          {step < 7 && (
            <div className="mt-8 pt-6 border-t border-[#E5E0D5] flex items-center justify-between gap-4">
              <div>
                {step > 0 && (
                  <button
                    type="button"
                    onClick={() => setStep((s) => s - 1)}
                    className="px-4 py-2 text-sm font-medium text-[#526058] hover:text-[#18221D] cursor-pointer"
                  >
                    {t(language, 'backStep')}
                  </button>
                )}
              </div>
              <div className="flex items-center gap-3">
                {step >= 2 && step <= 6 && (
                  <button
                    type="button"
                    onClick={() => (step === 6 ? (currentUser ? finalizeBusinessCreation() : setStep(7)) : setStep((s) => s + 1))}
                    className="px-4 py-2 text-sm text-[#526058] hover:text-[#123524] cursor-pointer"
                  >
                    {t(language, 'skipQuestion')}
                  </button>
                )}
                <button
                  type="button"
                  onClick={goNext}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#E85D4A] text-white text-sm font-semibold rounded-lg hover:bg-[#D44835] transition-colors cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Creating...' : t(language, 'nextStep')}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

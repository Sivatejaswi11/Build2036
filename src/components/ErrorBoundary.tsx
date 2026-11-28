import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isQuotaError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'An unexpected application error occurred.';
    const isQuotaError = raw.includes('Quota exceeded');
    let friendly = raw;

    try {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.operationType) {
        friendly = `Cloud sync could not complete (${parsed.operationType} on ${parsed.path || 'workspace'}). Please verify you are signed in with your owner account.`;
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      message: friendly,
      isQuotaError,
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F3] text-[#18221D] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#D4CEC1] rounded-xl p-6 space-y-4">
            <h1 className="font-display text-2xl font-semibold text-[#123524]">
              AABE 2036 Workspace Notice
            </h1>
            <p className="text-sm text-[#526058] leading-relaxed">{this.state.message}</p>
            {this.state.isQuotaError && (
              <p className="text-xs text-[#B45309]">
                Firestore free-tier daily quota was reached and resets tomorrow. Check Spark plan Enterprise limits at{' '}
                <a
                  href="https://firebase.google.com/pricing#cloud-firestore"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline font-semibold"
                >
                  firebase.google.com/pricing
                </a>
                .
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[#123524] text-[#FAF8F3] text-sm font-semibold rounded-lg cursor-pointer"
            >
              Reload Workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

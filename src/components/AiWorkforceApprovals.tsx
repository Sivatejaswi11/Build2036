import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Play, ShieldCheck, XCircle } from 'lucide-react';
import { SupportedLanguage, WorkspaceSummary } from '../types/aabe.ts';
import { t } from '../i18n/translations.ts';
import { api } from '../lib/api.ts';
import { Tilt3DCard } from './Motion3D.tsx';

interface AiWorkforceApprovalsProps {
  workspace: WorkspaceSummary;
  language: SupportedLanguage;
  onRefresh: () => Promise<void>;
}

export const AiWorkforceApprovals: React.FC<AiWorkforceApprovalsProps> = ({
  workspace,
  language,
  onRefresh,
}) => {
  const [decidingId, setDecidingId] = useState<number | null>(null);
  const [runningCoord, setRunningCoord] = useState(false);
  const [feedback, setFeedback] = useState('');

  const pending = workspace.approvalRequests.filter((a) => a.status === 'pending');
  const decided = workspace.approvalRequests.filter((a) => a.status !== 'pending');

  // Group latest orchestration executions
  const latestOrchId = workspace.agentExecutions[0]?.orchestrationId;
  const latestTrace = workspace.agentExecutions
    .filter((e) => e.orchestrationId === latestOrchId)
    .reverse();

  const handleDecision = async (approvalId: number, decision: 'approved' | 'rejected') => {
    setDecidingId(approvalId);
    setFeedback('');
    try {
      await api.decideApproval(workspace.business.id, approvalId, decision);
      setFeedback(
        decision === 'approved'
          ? 'Approved and applied cleanly to your business records and audit trail.'
          : 'Suggestion declined. No changes were made to your records.'
      );
      await onRefresh();
    } catch (err: any) {
      setFeedback(err.message || 'Could not process decision.');
    } finally {
      setDecidingId(null);
    }
  };

  const handleRunOrchestration = async () => {
    setRunningCoord(true);
    setFeedback('');
    try {
      await api.askCompanion(
        workspace.business.id,
        'Run a full business checkup across stock levels, supplier options, pending orders, and cash flow.',
        language
      );
      setFeedback('8-agent coordination completed and logged below.');
      await onRefresh();
    } catch (err: any) {
      setFeedback(err.message || 'Could not run agent coordination.');
    } finally {
      setRunningCoord(false);
    }
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E5E0D5]">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#123524]">
            AI Workforce & Owner Approvals
          </h1>
          <p className="text-sm text-[#526058]">
            Eight coordinated specialist agents share live context—and never act on money or stock without your click.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunOrchestration}
          disabled={runningCoord}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#E85D4A] text-white text-xs font-semibold rounded-lg hover:bg-[#D44835] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          {runningCoord ? 'Coordinating Agents...' : 'Run Coordinated Checkup'}
        </button>
      </div>

      {feedback && (
        <div className="p-4 bg-[#E6F0EA] border border-[#C7DCD0] rounded-xl text-sm text-[#123524] font-medium">
          {feedback}
        </div>
      )}

      {/* Human-Friendly Approval Queue */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-semibold text-[#123524]">
            Prepared Actions Waiting for You ({pending.length})
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#526058]">
            <ShieldCheck className="w-4 h-4 text-[#1F6E4A]" />
            Human-in-the-loop control
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="p-6 bg-white border border-[#E5E0D5] rounded-xl text-sm text-[#526058]">
            You have no pending approvals right now. Run a checkup or ask the Business Companion whenever you want new suggestions prepared.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {pending.map((req) => (
              <Tilt3DCard key={req.id} intensity={4} className="rounded-2xl">
                <div className="h-full p-6 bg-white border border-[#D4CEC1] rounded-2xl flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <div className="text-xs text-[#526058]">
                    <span className="font-semibold text-[#123524] capitalize">{req.agentKey} Agent</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="capitalize">{req.actionType.replace('_', ' ')}</span>
                  </div>

                  <h3 className="font-display text-xl font-semibold text-[#123524]">{req.title}</h3>

                  <div className="space-y-3 text-sm">
                    <div>
                      <p className="text-xs font-semibold text-[#526058] mb-0.5">{t(language, 'suggestionHeading')}</p>
                      <p className="text-[#18221D]">{req.suggestedAction}</p>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-[#526058] mb-0.5">{t(language, 'whyMattersHeading')}</p>
                      <p className="text-[#18221D]">{req.whyItMatters}</p>
                    </div>
                    <div className="p-3 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl">
                      <p className="text-xs font-semibold text-[#123524] mb-0.5">{t(language, 'whatChangesHeading')}</p>
                      <p className="text-xs text-[#526058]">{req.whatWillChange}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2 border-t border-[#E5E0D5]">
                  <button
                    type="button"
                    disabled={decidingId === req.id}
                    onClick={() => handleDecision(req.id, 'approved')}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#123524] text-white text-xs font-semibold rounded-lg hover:bg-[#1A4731] cursor-pointer disabled:opacity-60"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {decidingId === req.id ? 'Applying...' : t(language, 'approveBtn')}
                  </button>
                  <button
                    type="button"
                    disabled={decidingId === req.id}
                    onClick={() => handleDecision(req.id, 'rejected')}
                    className="inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-white border border-[#D4CEC1] text-[#526058] text-xs font-semibold rounded-lg hover:bg-[#F3EFE6] cursor-pointer disabled:opacity-60"
                  >
                    <XCircle className="w-4 h-4" />
                    {t(language, 'rejectBtn')}
                  </button>
                </div>
              </div>
              </Tilt3DCard>
            ))}
          </div>
        )}
      </section>

      {/* Visual Agent Collaboration Trace */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#123524]">
              How the Agents Connected Findings
            </h2>
            <p className="text-xs text-[#526058]">
              Latest coordinated workflow · Mode:{' '}
              <strong>{latestTrace[0]?.mode === 'gemini' ? 'Gemini AI Orchestration' : 'Deterministic Rule-Based Engine'}</strong>
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {latestTrace.map((step, index) => (
            <div key={step.id} className="p-5 bg-white border border-[#E5E0D5] rounded-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-mono-num font-semibold text-[#E85D4A]">0{index + 1}.</span>
                  <span className="font-semibold text-[#123524] capitalize text-sm">{step.agentKey} Agent</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#526058]">Confidence {Math.round(step.confidence * 100)}%</span>
                </div>
                <span className="text-xs text-[#526058]">{step.mode === 'gemini' ? 'Gemini AI' : 'Rule-based'}</span>
              </div>

              <p className="text-xs text-[#526058] mb-2">
                <strong>Task received:</strong> {step.taskReceived}
              </p>
              <p className="text-sm text-[#18221D] mb-2">{step.findings}</p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#1F6E4A]">
                <span className="inline-flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5" />
                  {step.connectionNote}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* All 8 Registered Specialists */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-semibold text-[#123524]">All 8 Specialist Agents</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {workspace.agents.map((ag) => (
            <div key={ag.id} className="p-4 bg-[#FAF8F3] border border-[#E5E0D5] rounded-xl">
              <p className="text-sm font-semibold text-[#123524]">{ag.name}</p>
              <p className="text-xs text-[#526058] mt-1 leading-relaxed">{ag.responsibility}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Decided Approvals & Audit Trail */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-[#E5E0D5]">
        <div>
          <h3 className="text-base font-semibold text-[#123524] mb-3">Recent Owner Decisions</h3>
          <div className="space-y-2">
            {decided.length === 0 ? (
              <p className="text-xs text-[#526058]">No completed decisions yet.</p>
            ) : (
              decided.slice(0, 6).map((item) => (
                <div key={item.id} className="p-3 bg-white border border-[#E5E0D5] rounded-lg flex items-center justify-between text-xs">
                  <span className="font-medium text-[#18221D]">{item.title}</span>
                  <span className={item.status === 'approved' ? 'text-[#1F6E4A] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                    {item.status.toUpperCase()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div>
          <h3 className="text-base font-semibold text-[#123524] mb-3">Security & Action Audit Trail</h3>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {workspace.auditLogs.slice(0, 8).map((log) => (
              <div key={log.id} className="p-3 bg-white border border-[#E5E0D5] rounded-lg text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-[#123524]">{log.action}</span>
                  <span className="text-[#526058] ml-2">by {log.actorType}</span>
                </div>
                <span className="font-mono-num text-[#7A867F]">{log.createdAt?.slice(0, 10)}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

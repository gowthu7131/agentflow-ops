import { useState } from "react";
import {
  CheckCircle2,
  Crown,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useApproveRunMutation, useRejectRunMutation } from "../../app/api";
import { JsonDrawer } from "../../components/JsonDrawer";
import type { AgentRun, ExecutionStep } from "../../types/api";
import { extractErrorMessage } from "../../utils/errors";

interface ApprovalQueueProps {
  runs: AgentRun[];
  onSelectRun: (runId: string) => void;
}

function findPendingGate(run: AgentRun): ExecutionStep | undefined {
  return run.steps.find(
    (step) => step.step_type === "APPROVAL_GATE" && step.is_approved === null
  );
}

export function ApprovalQueue({ runs, onSelectRun }: ApprovalQueueProps) {
  const pendingRuns = runs.filter((r) => r.status === "AWAITING_APPROVAL");
  const [approveRun] = useApproveRunMutation();
  const [rejectRun] = useRejectRunMutation();
  const [busyRunId, setBusyRunId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleDecision(runId: string, approved: boolean) {
    setBusyRunId(runId);
    setActionError(null);
    try {
      if (approved) {
        await approveRun(runId).unwrap();
      } else {
        await rejectRun(runId).unwrap();
      }
      onSelectRun(runId);
    } catch (err) {
      setActionError(
        extractErrorMessage(err, "Failed to record sovereign decree.")
      );
    } finally {
      setBusyRunId(null);
    }
  }

  return (
    <section className="liquid-glass rounded-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3.5">
          <div className="relative p-2.5 rounded-xl border border-amber-400/45 bg-gradient-to-br from-amber-500/20 to-rose-500/15 text-amber-300">
            {pendingRuns.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-80" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
              </span>
            )}
            <Crown className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold tracking-wider gold-foil-text">
              EXECUTIVE SIGN-OFF CHAMBER
            </h2>
            <p className="text-xs text-slate-400">
              High-consequence MCP invocations halted at{" "}
              <code className="font-mono text-amber-300">APPROVAL_GATE</code> pending
              authorization
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono text-[11px] font-medium uppercase tracking-wider border ${
            pendingRuns.length > 0
              ? "border-amber-400/50 bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-200"
              : "border-slate-800 bg-[#05070B]/80 text-slate-400"
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          {pendingRuns.length} Pending Decree{pendingRuns.length === 1 ? "" : "s"}
        </span>
      </div>

      {actionError && (
        <div className="mb-4 rounded-xl border border-rose-500/45 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {actionError}
        </div>
      )}

      {pendingRuns.length === 0 ? (
        <div className="liquid-glass-inner rounded-2xl border-dashed border-amber-500/20 p-6 text-center">
          <p className="text-sm font-semibold text-slate-200">
            Chamber Clear — Zero Pending Decrees
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Any HIGH-risk tool invoked during orchestration will appear here for
            executive sign-off.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pendingRuns.map((run) => {
            const gate = findPendingGate(run);
            const isBusy = busyRunId === run.id;
            return (
              <article
                key={run.id}
                className="relative overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-br from-[#121625]/95 via-[#0B0E17]/95 to-[#1B1018]/90 p-5 pl-6 flex flex-col justify-between gap-4 shadow-[0_18px_45px_-16px_rgba(245,158,11,0.3)]"
              >
                {/* Animated amber-gold left border beam */}
                <span
                  aria-hidden="true"
                  className="animate-beam absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-amber-300 via-amber-500 to-rose-500 shadow-[0_0_16px_rgba(245,158,11,0.8)]"
                />

                <div className="space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest text-rose-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                      CRITICAL WRITE GATE
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectRun(run.id)}
                      className="font-mono text-[11px] text-amber-300/85 hover:text-amber-200 underline underline-offset-4"
                    >
                      Step {gate?.step_number ?? "?"} • Inspect Trace
                    </button>
                  </div>

                  <p className="text-sm font-medium text-slate-100 leading-snug">
                    {run.goal}
                  </p>

                  <div className="space-y-2.5 rounded-xl border border-amber-500/20 bg-[#05070B]/85 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-amber-200">
                        {gate?.tool_name ?? "unknown_tool"}
                      </span>
                      {gate?.tool_endpoint_url && (
                        <span className="font-mono text-[10px] text-slate-400 truncate max-w-[260px]">
                          POST {gate.tool_endpoint_url}
                        </span>
                      )}
                    </div>

                    <JsonDrawer
                      title="Queued Tool Arguments"
                      data={gate?.input_payload ?? {}}
                      defaultOpen
                      tone="gold"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDecision(run.id, true)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 via-[#D4AF37] to-emerald-400 hover:brightness-110 disabled:opacity-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#05070B] shadow-[0_10px_24px_-6px_rgba(16,185,129,0.45)] transition"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {isBusy ? "Authorizing..." : "Authorize & Resume"}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDecision(run.id, false)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/45 backdrop-blur-md hover:bg-rose-900/55 disabled:opacity-50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-rose-200 transition"
                  >
                    <XCircle className="h-4 w-4" />
                    Veto Execution
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

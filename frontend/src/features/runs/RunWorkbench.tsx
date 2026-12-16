import { useState, type FormEvent } from "react";
import {
  Brain,
  CheckCircle2,
  Clock,
  Cpu,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Wrench,
  XCircle,
} from "lucide-react";
import { useCreateRunMutation } from "../../app/api";
import { JsonDrawer } from "../../components/JsonDrawer";
import type { AgentRun, ExecutionStep, RunStatus } from "../../types/api";
import { extractErrorMessage } from "../../utils/errors";

interface RunWorkbenchProps {
  runs: AgentRun[];
  selectedRunId: string | null;
  onSelectRun: (runId: string) => void;
}

interface PresetDirective {
  label: string;
  goal: string;
}

const PRESET_DIRECTIVES: PresetDirective[] = [
  {
    label: "Audit Production Logs",
    goal: "Audit production service logs and summarize any error spikes from the last hour.",
  },
  {
    label: "Draft Hotfix PR [High Risk]",
    goal: "Inspect failing checkout health checks and draft a hotfix PR or restart production db if replication lag exceeds 5s.",
  },
  {
    label: "Compliance Policy Check",
    goal: "Run a read-only MCP compliance policy check across active production deployments.",
  },
];

const STATUS_BADGE: Record<RunStatus, string> = {
  RUNNING: "border-sky-400/35 bg-sky-500/15 text-sky-300",
  AWAITING_APPROVAL:
    "border-amber-400/55 bg-gradient-to-r from-amber-500/20 to-rose-500/20 text-amber-200 animate-pulse",
  COMPLETED: "border-emerald-400/35 bg-emerald-500/15 text-emerald-300",
  REJECTED: "border-rose-500/45 bg-rose-500/15 text-rose-300",
  FAILED: "border-rose-500/45 bg-rose-500/15 text-rose-300",
};

function StepMedallion({ step }: { step: ExecutionStep }) {
  if (step.step_type === "THOUGHT") {
    return (
      <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-sky-400/50 bg-[#081222] text-sky-300 shadow-[0_0_20px_-4px_rgba(56,189,248,0.55)]">
        <Brain className="h-4 w-4" />
      </div>
    );
  }
  if (step.step_type === "APPROVAL_GATE") {
    const tone =
      step.is_approved === true
        ? "border-emerald-400/60 bg-[#081C15] text-emerald-300 shadow-[0_0_20px_-4px_rgba(16,185,129,0.55)]"
        : step.is_approved === false
          ? "border-rose-500/60 bg-[#220912] text-rose-300 shadow-[0_0_20px_-4px_rgba(225,29,72,0.55)]"
          : "border-amber-400/75 bg-[#201507] text-amber-300 shadow-[0_0_22px_-3px_rgba(245,158,11,0.65)]";
    return (
      <div className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 ${tone}`}>
        <ShieldAlert className="h-4 w-4" />
      </div>
    );
  }
  return (
    <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-emerald-400/55 bg-[#081C15] text-emerald-300 shadow-[0_0_20px_-4px_rgba(16,185,129,0.5)]">
      <Wrench className="h-4 w-4" />
    </div>
  );
}

export function RunWorkbench({
  runs,
  selectedRunId,
  onSelectRun,
}: RunWorkbenchProps) {
  const [goal, setGoal] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createRun, { isLoading: isLaunching }] = useCreateRunMutation();

  const activeRun = runs.find((r) => r.id === selectedRunId) ?? runs[0] ?? null;

  async function handleLaunch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = goal.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    try {
      const created = await createRun({ goal: trimmed }).unwrap();
      setGoal("");
      onSelectRun(created.id);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err, "Failed to dispatch directive."));
    }
  }

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Left column: Executive Terminal & Orchestration Ledger */}
      <div className="xl:col-span-5 space-y-5">
        <div className="liquid-glass rounded-3xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2.5 rounded-xl border border-amber-400/35 bg-amber-500/10 text-amber-300">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-wider gold-foil-text">
                COMMAND CONSOLE
              </h2>
              <p className="text-[11px] text-slate-400">
                Executive workflow terminal • Runtime MCP policy active
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-3 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLaunch} className="space-y-4">
            <div className="relative">
              <textarea
                rows={3}
                required
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Enter executive directive for Gemini 3.5 Flash Lite..."
                className="w-full rounded-2xl border border-amber-500/25 bg-[#05070B]/95 p-4 font-sans text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400/85 focus:outline-none focus:ring-1 focus:ring-amber-400/50 focus:shadow-[0_0_28px_-6px_rgba(212,175,55,0.5)] transition"
              />
            </div>

            {/* Quick-select luxury preset chips */}
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/75">
                <Sparkles className="h-3 w-3" />
                Executive Presets
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_DIRECTIVES.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setGoal(preset.goal)}
                    className="rounded-full border border-amber-500/25 bg-[#0B0E17]/90 hover:border-amber-400/55 hover:bg-amber-500/10 hover:text-amber-200 px-3 py-1 font-mono text-[11px] text-slate-300 transition"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="font-mono text-[11px] text-slate-400">
                MODEL: <span className="text-amber-300">gemini-3.5-flash-lite</span>
              </span>
              <button
                type="submit"
                disabled={isLaunching}
                className="gold-shimmer-btn inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-[0.12em] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {isLaunching ? "Orchestrating..." : "Launch Workflow"}
              </button>
            </div>
          </form>
        </div>

        <div className="liquid-glass rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-sm font-bold tracking-wider text-slate-100">
              ORCHESTRATION LEDGER
            </h3>
            <span className="font-mono text-[11px] text-amber-300/85">
              {runs.length} Run{runs.length === 1 ? "" : "s"}
            </span>
          </div>

          {runs.length === 0 ? (
            <div className="liquid-glass-inner rounded-2xl border-dashed border-amber-500/20 p-6 text-center text-xs text-slate-400">
              No workflow runs yet. Launch a directive above to view telemetry.
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
              {runs.map((run) => {
                const isSelected = activeRun?.id === run.id;
                return (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => onSelectRun(run.id)}
                    className={`w-full text-left rounded-2xl border p-3.5 transition ${
                      isSelected
                        ? "border-amber-400/60 bg-gradient-to-r from-amber-500/12 via-amber-500/5 to-transparent shadow-[0_0_24px_-8px_rgba(212,175,55,0.45)]"
                        : "border-slate-800/90 bg-[#05070B]/70 hover:border-amber-500/35"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider ${STATUS_BADGE[run.status]}`}
                      >
                        {run.status}
                      </span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {run.total_tokens.toLocaleString()} tok • {run.total_latency_ms} ms
                      </span>
                    </div>
                    <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed">
                      {run.goal}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right column: Gilded Trace Spine */}
      <div className="xl:col-span-7 liquid-glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-amber-500/15">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold tracking-wider gold-foil-text">
              GILDED TRACE SPINE
            </h2>
            <p className="text-xs text-slate-400">
              Cryptographic step ledger, latency badges &amp; collapsible JSON payloads
            </p>
          </div>
          {activeRun && (
            <span
              className={`rounded-full border px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider ${STATUS_BADGE[activeRun.status]}`}
            >
              {activeRun.status}
            </span>
          )}
        </div>

        {!activeRun ? (
          <div className="liquid-glass-inner rounded-2xl border-dashed border-amber-500/20 p-12 text-center text-sm text-slate-400">
            Select an orchestration run or launch a new directive to inspect its trace.
          </div>
        ) : (
          <div className="space-y-5">
            <div className="liquid-glass-inner rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-amber-300/85">
                  Active Directive
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  ID: {activeRun.id}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-100">{activeRun.goal}</p>
            </div>

            {/* Vertical liquid-gold gradient spine */}
            <div className="relative pl-1">
              {activeRun.steps.length > 1 && (
                <div
                  aria-hidden="true"
                  className="absolute left-[23px] top-6 bottom-6 w-0.5 bg-gradient-to-b from-amber-400/60 via-amber-500/20 to-transparent"
                />
              )}

              <div className="space-y-4">
                {activeRun.steps.map((step) => {
                  const cardBorder =
                    step.step_type === "THOUGHT"
                      ? "border-sky-400/25"
                      : step.step_type === "APPROVAL_GATE"
                        ? "border-amber-400/35"
                        : "border-emerald-400/25";

                  return (
                    <div key={step.id} className="relative flex items-start gap-4">
                      <StepMedallion step={step} />

                      <div
                        className={`liquid-glass-inner flex-1 min-w-0 rounded-2xl border ${cardBorder} p-4`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-slate-100">
                              Step {step.step_number} • {step.step_type}
                            </span>
                            {step.tool_name && (
                              <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] text-amber-200">
                                {step.tool_name}
                              </span>
                            )}
                            {step.step_type === "APPROVAL_GATE" && (
                              <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                                {step.is_approved === true && (
                                  <span className="text-emerald-300 inline-flex items-center gap-1">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Authorized
                                  </span>
                                )}
                                {step.is_approved === false && (
                                  <span className="text-rose-300 inline-flex items-center gap-1">
                                    <XCircle className="h-3.5 w-3.5" /> Vetoed
                                  </span>
                                )}
                                {step.is_approved === null && (
                                  <span className="text-amber-300">Pending Sign-Off</span>
                                )}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2 font-mono text-[11px] text-slate-300 tabular-nums">
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/20 bg-[#05070B] px-2.5 py-0.5">
                              <Clock className="h-3 w-3 text-amber-300" />
                              {step.latency_ms} ms
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/20 bg-[#05070B] px-2.5 py-0.5">
                              <Cpu className="h-3 w-3 text-sky-300" />
                              {step.tokens_used.toLocaleString()} tok
                            </span>
                          </div>
                        </div>

                        {step.step_type === "THOUGHT" ? (
                          <div className="space-y-2.5">
                            <p className="text-xs sm:text-[13px] text-slate-200 leading-relaxed whitespace-pre-wrap">
                              {typeof step.output_payload.text === "string"
                                ? step.output_payload.text
                                : JSON.stringify(step.output_payload, null, 2)}
                            </p>
                            <JsonDrawer
                              title="Reasoning Telemetry JSON"
                              data={step.output_payload}
                            />
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            <JsonDrawer
                              title="Input Payload"
                              data={step.input_payload}
                              defaultOpen={step.step_type === "APPROVAL_GATE"}
                              tone="gold"
                            />
                            <JsonDrawer
                              title="Output Payload"
                              data={step.output_payload}
                              defaultOpen={false}
                              tone="emerald"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {activeRun.final_output && (
              <div className="rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-emerald-500/10 via-[#080C15] to-[#080C15] p-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-emerald-300 mb-1.5">
                  Final Sovereign Outcome
                </p>
                <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                  {activeRun.final_output}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

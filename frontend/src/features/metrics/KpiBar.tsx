import { Activity, AlertTriangle, Coins, Gauge } from "lucide-react";
import type { ObservabilityMetrics } from "../../types/api";

interface KpiBarProps {
  metrics: ObservabilityMetrics | undefined;
  isLoading: boolean;
}

interface GradientSparklineProps {
  id: string;
  points: string;
  stroke: string;
  stopColor: string;
}

function GradientSparkline({
  id,
  points,
  stroke,
  stopColor,
}: GradientSparklineProps) {
  return (
    <svg
      viewBox="0 0 88 28"
      className="h-7 w-22 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={stopColor} stopOpacity="0.38" />
          <stop offset="100%" stopColor={stopColor} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,28 ${points} 88,28`} fill={`url(#${id})`} />
      <polyline
        points={points}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function KpiBar({ metrics, isLoading }: KpiBarProps) {
  const pendingCount = metrics?.pending_approvals ?? 0;

  const cards = [
    {
      id: "kpi-runs",
      label: "Total Runs",
      value: isLoading ? "—" : (metrics?.total_runs ?? 0).toLocaleString(),
      sub: `${metrics?.completed_runs ?? 0} completed • ${metrics?.rejected_runs ?? 0} vetoed`,
      icon: Activity,
      iconWrap: "border-amber-400/35 bg-amber-500/10 text-amber-300",
      sparkPoints: "0,22 14,17 28,19 42,10 56,13 72,6 88,8",
      sparkStroke: "#D4AF37",
      sparkStop: "#D4AF37",
      haloAlert: false,
    },
    {
      id: "kpi-approvals",
      label: "Pending Sign-Offs",
      value: isLoading ? "—" : String(pendingCount),
      sub:
        pendingCount > 0
          ? "Sovereign decree required"
          : "All approval gates clear",
      icon: AlertTriangle,
      iconWrap:
        pendingCount > 0
          ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
          : "border-emerald-400/35 bg-emerald-500/10 text-emerald-300",
      sparkPoints:
        pendingCount > 0
          ? "0,18 14,14 28,20 44,8 60,11 74,4 88,6"
          : "0,22 16,22 32,21 48,22 64,21 88,22",
      sparkStroke: pendingCount > 0 ? "#F43F5E" : "#10B981",
      sparkStop: pendingCount > 0 ? "#F43F5E" : "#10B981",
      haloAlert: pendingCount > 0,
    },
    {
      id: "kpi-tokens",
      label: "Tokens Consumed",
      value: isLoading ? "—" : (metrics?.total_tokens ?? 0).toLocaleString(),
      sub: "gemini-3.5-flash-lite FinOps",
      icon: Coins,
      iconWrap: "border-sky-400/35 bg-sky-500/10 text-sky-300",
      sparkPoints: "0,24 14,20 30,18 46,12 62,14 76,7 88,5",
      sparkStroke: "#38BDF8",
      sparkStop: "#38BDF8",
      haloAlert: false,
    },
    {
      id: "kpi-latency",
      label: "Avg Latency",
      value: isLoading ? "—" : `${metrics?.avg_latency_ms ?? 0} ms`,
      sub: `${metrics?.active_tools ?? 0} armed MCP tools`,
      icon: Gauge,
      iconWrap: "border-emerald-400/35 bg-emerald-500/10 text-emerald-300",
      sparkPoints: "0,10 14,13 30,11 46,16 62,14 76,18 88,16",
      sparkStroke: "#10B981",
      sparkStop: "#10B981",
      haloAlert: false,
    },
  ];

  return (
    <section
      aria-label="Executive Telemetry Strip"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.id}
            className={`liquid-glass relative rounded-2xl p-5 transition duration-300 hover:border-amber-400/40 ${
              card.haloAlert
                ? "!border-rose-500/60 shadow-[0_0_34px_-6px_rgba(225,29,72,0.5),0_0_24px_-8px_rgba(245,158,11,0.4)]"
                : ""
            }`}
          >
            {/* Brushed gold corner L-brackets */}
            <span
              className={`pointer-events-none absolute top-0 left-0 h-4 w-4 rounded-tl-2xl border-t-2 border-l-2 ${
                card.haloAlert ? "border-rose-400/80" : "border-amber-400/45"
              }`}
            />
            <span
              className={`pointer-events-none absolute top-0 right-0 h-4 w-4 rounded-tr-2xl border-t-2 border-r-2 ${
                card.haloAlert ? "border-amber-400/80" : "border-amber-400/25"
              }`}
            />
            <span
              className={`pointer-events-none absolute bottom-0 left-0 h-4 w-4 rounded-bl-2xl border-b-2 border-l-2 ${
                card.haloAlert ? "border-amber-400/80" : "border-amber-400/25"
              }`}
            />
            <span
              className={`pointer-events-none absolute bottom-0 right-0 h-4 w-4 rounded-br-2xl border-b-2 border-r-2 ${
                card.haloAlert ? "border-rose-400/80" : "border-amber-400/45"
              }`}
            />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
                  {card.label}
                </p>
                <p className="mt-2 font-mono text-2xl sm:text-[28px] font-medium text-slate-50 tabular-nums tracking-tight">
                  {card.value}
                </p>
              </div>

              <div className={`relative p-2.5 rounded-xl border ${card.iconWrap}`}>
                {card.haloAlert && (
                  <span className="pointer-events-none absolute -inset-1.5 rounded-xl border border-amber-400/60 animate-ping" />
                )}
                <Icon className="relative h-4 w-4" />
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-amber-500/10 flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400 truncate">{card.sub}</p>
              <GradientSparkline
                id={card.id}
                points={card.sparkPoints}
                stroke={card.sparkStroke}
                stopColor={card.sparkStop}
              />
            </div>
          </div>
        );
      })}
    </section>
  );
}

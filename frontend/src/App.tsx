import { useState } from "react";
import { LogOut, RefreshCw } from "lucide-react";
import {
  api,
  useGetMetricsQuery,
  useGetRunsQuery,
  useGetToolsQuery,
} from "./app/api";
import { useAppDispatch, useAppSelector } from "./app/hooks";
import { AtmosphereBackdrop } from "./components/AtmosphereBackdrop";
import { RoyalCrest } from "./components/RoyalCrest";
import { ApprovalQueue } from "./features/approvals/ApprovalQueue";
import { AuthScreen } from "./features/auth/AuthScreen";
import { logout } from "./features/auth/authSlice";
import { KpiBar } from "./features/metrics/KpiBar";
import { ToolRegistry } from "./features/registry/ToolRegistry";
import { RunWorkbench } from "./features/runs/RunWorkbench";

type DashboardTab = "operations" | "registry";

function getInitials(username: string | undefined): string {
  const clean = (username ?? "OP").trim();
  if (!clean) return "OP";
  return clean.slice(0, 2).toUpperCase();
}

function GovernanceDashboard() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const [activeTab, setActiveTab] = useState<DashboardTab>("operations");
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const {
    data: metrics,
    isLoading: metricsLoading,
    refetch: refetchMetrics,
  } = useGetMetricsQuery(undefined, { pollingInterval: 5000 });
  const { data: runs = [], refetch: refetchRuns } = useGetRunsQuery(undefined, {
    pollingInterval: 5000,
  });
  const { data: tools = [], refetch: refetchTools } = useGetToolsQuery();

  function handleLogout() {
    dispatch(logout());
    dispatch(api.util.resetApiState());
  }

  function handleRefreshAll() {
    void refetchMetrics();
    void refetchRuns();
    void refetchTools();
  }

  return (
    <div className="sovereign-canvas min-h-screen text-slate-100">
      <AtmosphereBackdrop />

      <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-[#05070B]/80 backdrop-blur-2xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-[76px] py-2.5 flex flex-wrap items-center justify-between gap-4">
          <RoyalCrest compact showStatusPill />

          {/* Compact workspace switcher pill */}
          <nav
            aria-label="Workspace Switcher"
            className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-[#0B0E17]/90 p-1 shadow-[inset_0_1px_0_rgba(251,191,36,0.12)]"
          >
            <button
              type="button"
              onClick={() => setActiveTab("operations")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition ${
                activeTab === "operations"
                  ? "gold-shimmer-btn"
                  : "text-slate-300 hover:text-amber-200"
              }`}
            >
              Operations &amp; HITL
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("registry")}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold tracking-wide transition ${
                activeTab === "registry"
                  ? "gold-shimmer-btn"
                  : "text-slate-300 hover:text-amber-200"
              }`}
            >
              MCP Armory ({tools.length})
            </button>
          </nav>

          {/* Operator Controls & Gold Double-Border Monogram Avatar */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleRefreshAll}
              title="Refresh telemetry"
              className="p-2 rounded-full border border-amber-500/25 bg-[#0B0E17] hover:border-amber-400/55 text-amber-200 transition"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <div className="hidden md:flex items-center gap-2.5">
              <div
                title={user?.username ?? "Operator"}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-amber-400/60 bg-gradient-to-b from-[#1A2033] to-[#080B12] font-mono text-[11px] font-bold text-amber-200 ring-1 ring-amber-400/45 ring-offset-2 ring-offset-[#05070B]"
              >
                {getInitials(user?.username)}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-100">
                  {user?.username ?? "operator"}
                </p>
                <p className="font-mono text-[10px] text-amber-300/75">
                  SOVEREIGN OPS
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-950/35 hover:bg-rose-900/45 px-3.5 py-1.5 text-xs font-semibold text-rose-200 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        <KpiBar metrics={metrics} isLoading={metricsLoading} />

        {activeTab === "operations" ? (
          <>
            <ApprovalQueue
              runs={runs}
              onSelectRun={(id) => setSelectedRunId(id)}
            />
            <RunWorkbench
              runs={runs}
              selectedRunId={selectedRunId}
              onSelectRun={(id) => setSelectedRunId(id)}
            />
          </>
        ) : (
          <ToolRegistry tools={tools} />
        )}
      </main>
    </div>
  );
}

export default function App() {
  const token = useAppSelector((state) => state.auth.token);
  if (!token) {
    return <AuthScreen />;
  }
  return <GovernanceDashboard />;
}

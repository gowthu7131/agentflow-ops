import { useState, type FormEvent } from "react";
import {
  Activity,
  Cpu,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { useLoginMutation, useRegisterMutation } from "../../app/api";
import { useAppDispatch } from "../../app/hooks";
import { AtmosphereBackdrop } from "../../components/AtmosphereBackdrop";
import { RoyalCrest } from "../../components/RoyalCrest";
import { extractErrorMessage } from "../../utils/errors";
import { setCredentials } from "./authSlice";

const TICKER_ITEMS = [
  "[AUTO-EXECUTE] read_cluster_health • 118ms • 142 tok",
  "[SOVEREIGN GATE] restart_production_db • AWAITING SIGN-OFF",
  "[PGVECTOR] 768-dim memory snapshot committed",
  "[GEMINI-3.5-FLASH-LITE] FunctionDeclaration schema verified",
  "[POLICY] Zero-trust MCP execution ledger active",
];

const PILLARS = [
  {
    icon: ShieldCheck,
    title: "Immutable Sovereign Gates",
    desc: "HIGH-risk tool invocations suspend at an auditable APPROVAL_GATE awaiting executive decree.",
  },
  {
    icon: Cpu,
    title: "Dynamic Schema Armory",
    desc: "Active MCP definitions compile into runtime FunctionDeclarations on gemini-3.5-flash-lite.",
  },
  {
    icon: Activity,
    title: "FinOps & Vector Telemetry",
    desc: "Millisecond step traces, token accounting, and 768-dim pgvector operational memory.",
  },
];

export function AuthScreen() {
  const dispatch = useAppDispatch();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [login, { isLoading: isLoggingIn }] = useLoginMutation();
  const [register, { isLoading: isRegistering }] = useRegisterMutation();
  const isSubmitting = isLoggingIn || isRegistering;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const res =
        mode === "login"
          ? await login({ username: username.trim(), password }).unwrap()
          : await register({
              username: username.trim(),
              email: email.trim(),
              password,
            }).unwrap();
      dispatch(setCredentials(res));
    } catch (err) {
      setErrorMsg(
        extractErrorMessage(
          err,
          mode === "login"
            ? "Invalid operator credentials."
            : "Could not commission operator account."
        )
      );
    }
  }

  return (
    <div className="sovereign-canvas min-h-screen flex flex-col lg:grid lg:grid-cols-12">
      <AtmosphereBackdrop />

      {/* Left Side: Golden Governance Astrolabe, Ticker & Editorial Tagline */}
      <div className="relative z-10 lg:col-span-7 flex flex-col justify-between p-8 sm:p-12 lg:p-16 border-b lg:border-b-0 lg:border-r border-amber-500/15">
        <RoyalCrest showStatusPill />

        <div className="my-10 lg:my-0 space-y-8 max-w-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center gap-7">
            {/* Kinetic Golden Governance Astrolabe */}
            <div className="relative h-32 w-32 shrink-0 flex items-center justify-center">
              <svg
                viewBox="0 0 128 128"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="absolute inset-0 h-32 w-32 animate-orbitSlow"
                aria-hidden="true"
              >
                <circle
                  cx="64"
                  cy="64"
                  r="60"
                  stroke="rgba(212,175,55,0.35)"
                  strokeWidth="1"
                  strokeDasharray="4 6"
                />
                <circle cx="64" cy="4" r="2.5" fill="#FDE68A" />
                <circle cx="124" cy="64" r="2" fill="#D4AF37" />
              </svg>

              <svg
                viewBox="0 0 100 100"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="absolute h-24 w-24 animate-orbitReverse"
                aria-hidden="true"
              >
                <circle
                  cx="50"
                  cy="50"
                  r="46"
                  stroke="rgba(251,191,36,0.28)"
                  strokeWidth="1.2"
                  strokeDasharray="14 8"
                />
                <polygon
                  points="50,3 53,9 47,9"
                  fill="#D4AF37"
                />
              </svg>

              <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-amber-400/50 bg-[#0B0E17]/95 shadow-[0_0_40px_rgba(212,175,55,0.25),inset_0_1px_0_rgba(253,230,138,0.35)]">
                <ShieldCheck className="h-7 w-7 text-amber-300" />
              </div>
            </div>

            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-amber-300/85">
                Imperial Governance Edition
              </p>
              <h1 className="mt-2 font-display text-2xl sm:text-4xl font-bold tracking-wide text-slate-50 leading-tight">
                Autonomous Intelligence.{" "}
                <span className="gold-foil-text block sm:inline">
                  Sovereign Control.
                </span>
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="liquid-glass-inner rounded-2xl p-4 space-y-2 transition hover:border-amber-400/35"
                >
                  <div className="inline-flex p-2 rounded-lg border border-amber-400/25 bg-amber-500/10 text-amber-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h2 className="text-xs font-semibold text-slate-100">
                    {pillar.title}
                  </h2>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {pillar.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Animated Telemetry Preview Ticker */}
        <div className="relative overflow-hidden rounded-xl border border-amber-500/20 bg-[#080B12]/90 py-2.5">
          <div className="flex w-max animate-ticker items-center gap-8 whitespace-nowrap font-mono text-[11px] text-amber-200/85">
            {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Right Side: Private Vault Smoked-Onyx Entry Card */}
      <div className="relative z-10 lg:col-span-5 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="liquid-glass relative w-full max-w-md rounded-3xl p-8 sm:p-10">
          {/* Corner L-brackets */}
          <span className="pointer-events-none absolute top-0 left-0 h-5 w-5 rounded-tl-3xl border-t border-l border-amber-400/60" />
          <span className="pointer-events-none absolute top-0 right-0 h-5 w-5 rounded-tr-3xl border-t border-r border-amber-400/60" />
          <span className="pointer-events-none absolute bottom-0 left-0 h-5 w-5 rounded-bl-3xl border-b border-l border-amber-400/60" />
          <span className="pointer-events-none absolute bottom-0 right-0 h-5 w-5 rounded-br-3xl border-b border-r border-amber-400/60" />

          <div className="mb-7">
            <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-amber-300/90">
              <KeyRound className="h-3.5 w-3.5" />
              Private Vault Entry
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-wide text-slate-50">
              {mode === "login" ? "Executive Sign In" : "Commission Clearance"}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {mode === "login"
                ? "Present your JWT operator credentials to enter."
                : "Provision a dedicated MCP governance workspace."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#05070B]/90 border border-amber-500/20 mb-7">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMsg(null);
              }}
              className={`py-2 text-xs font-semibold tracking-wide rounded-lg transition ${
                mode === "login"
                  ? "bg-amber-400/15 text-amber-200 border border-amber-400/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setErrorMsg(null);
              }}
              className={`py-2 text-xs font-semibold tracking-wide rounded-lg transition ${
                mode === "register"
                  ? "bg-amber-400/15 text-amber-200 border border-amber-400/40"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Register
            </button>
          </div>

          {errorMsg && (
            <div className="mb-5 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label
                htmlFor="auth-username"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-amber-300/80 mb-1"
              >
                Operator Handle
              </label>
              <div className="relative">
                <input
                  id="auth-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ops_commander"
                  className="w-full bg-transparent border-0 border-b border-amber-500/35 px-1 py-2.5 pr-8 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-300 focus:outline-none transition"
                />
                <UserCheck className="h-4 w-4 text-amber-400/60 absolute right-1 top-3" />
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-email"
                  className="block font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-amber-300/80 mb-1"
                >
                  Executive Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="commander@enterprise.io"
                  className="w-full bg-transparent border-0 border-b border-amber-500/35 px-1 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-300 focus:outline-none transition"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-amber-300/80 mb-1"
              >
                Vault Passkey
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-transparent border-0 border-b border-amber-500/35 px-1 py-2.5 pr-8 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-300 focus:outline-none transition"
                />
                <Lock className="h-4 w-4 text-amber-400/60 absolute right-1 top-3" />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="gold-shimmer-btn w-full flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-[0.14em] disabled:opacity-50"
            >
              {mode === "login" ? (
                <>
                  <LogIn className="h-4 w-4" />
                  {isSubmitting ? "Verifying Clearance..." : "Enter Sovereign Console"}
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  {isSubmitting ? "Provisioning Vault..." : "Commission Account"}
                </>
              )}
            </button>

            <div className="pt-2 border-t border-amber-500/15 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-slate-500">
                Reviewer Sandbox
              </span>
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setUsername("demo@agentflow.io");
                  setPassword("Demo@1234");
                  setErrorMsg(null);
                }}
                className="rounded-lg border border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/15 hover:border-amber-400/55 px-3 py-1.5 font-mono text-[11px] font-medium text-amber-200/90 transition"
              >
                Fill Demo Credentials
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

interface RoyalCrestProps {
  compact?: boolean;
  showStatusPill?: boolean;
}

export function RoyalCrest({
  compact = false,
  showStatusPill = false,
}: RoyalCrestProps) {
  return (
    <div className="flex items-center gap-3.5">
      {/* Imperial Shield & Crown Crest with rotating outer gold astrolabe ring */}
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
        <svg
          viewBox="0 0 44 44"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute inset-0 h-11 w-11 animate-orbitSlow"
          aria-hidden="true"
        >
          <circle
            cx="22"
            cy="22"
            r="20.5"
            stroke="rgba(212,175,55,0.45)"
            strokeWidth="1"
            strokeDasharray="3 4"
          />
          <circle cx="22" cy="1.5" r="1.4" fill="#FDE68A" />
          <circle cx="22" cy="42.5" r="1.1" fill="#D4AF37" />
        </svg>

        <div className="relative flex h-8 w-8 items-center justify-center rounded-full border border-amber-400/40 bg-gradient-to-b from-[#161B29] to-[#080B12] shadow-[inset_0_1px_0_rgba(253,230,138,0.3)]">
          <svg
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="crestGoldFoil"
                x1="3"
                y1="3"
                x2="25"
                y2="25"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="50%" stopColor="#D4AF37" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <path
              d="M14 2.8L23.5 6.8V13.8C23.5 19.6 19.4 23.8 14 25.6C8.6 23.8 4.5 19.6 4.5 13.8V6.8L14 2.8Z"
              stroke="url(#crestGoldFoil)"
              strokeWidth="1.4"
              fill="rgba(212,175,55,0.08)"
            />
            <path
              d="M9.2 16.8L10.1 10.8L12.7 13.4L14 9.5L15.3 13.4L17.9 10.8L18.8 16.8H9.2Z"
              stroke="url(#crestGoldFoil)"
              strokeWidth="1.3"
              strokeLinejoin="round"
              fill="rgba(253,230,138,0.16)"
            />
            <line
              x1="9.8"
              y1="19"
              x2="18.2"
              y2="19"
              stroke="url(#crestGoldFoil)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-display text-sm sm:text-base font-bold tracking-[0.18em] gold-foil-text">
            AGENTFLOW OPS
          </span>
          {showStatusPill && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
              </span>
              GOVERNANCE ENGINE ONLINE
            </span>
          )}
        </div>
        {!compact && (
          <p className="mt-0.5 text-[11px] tracking-wide text-slate-400">
            Imperial Governance Edition • Sovereign MCP Control Plane
          </p>
        )}
      </div>
    </div>
  );
}

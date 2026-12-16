import { useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight, Code2 } from "lucide-react";
import type { JsonObject } from "../types/api";

interface JsonDrawerProps {
  title: string;
  data: JsonObject;
  defaultOpen?: boolean;
  tone?: "gold" | "emerald" | "slate";
}

function renderHighlightedLine(line: string, index: number): ReactNode {
  const keyMatch = /^(\s*)"([^"]+)":(.*)$/.exec(line);
  if (!keyMatch) {
    return (
      <div key={index} className="leading-5">
        <span className="text-slate-400">{line}</span>
      </div>
    );
  }

  const [, indent, keyName, rest] = keyMatch;
  const trimmedRest = rest.trim();

  let valueNode: ReactNode;
  if (trimmedRest.startsWith('"')) {
    valueNode = <span className="text-emerald-300">{rest}</span>;
  } else if (/^(true|false)/.test(trimmedRest)) {
    valueNode = <span className="text-sky-300">{rest}</span>;
  } else if (/^null/.test(trimmedRest)) {
    valueNode = <span className="text-rose-300">{rest}</span>;
  } else if (/^-?\d/.test(trimmedRest)) {
    valueNode = <span className="text-amber-200">{rest}</span>;
  } else {
    valueNode = <span className="text-slate-300">{rest}</span>;
  }

  return (
    <div key={index} className="leading-5">
      <span>{indent}</span>
      <span className="text-amber-300">&quot;{keyName}&quot;</span>
      <span className="text-slate-400">:</span>
      {valueNode}
    </div>
  );
}

export function JsonDrawer({
  title,
  data,
  defaultOpen = false,
  tone = "slate",
}: JsonDrawerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const formatted = JSON.stringify(data, null, 2);
  const lines = formatted.split("\n");
  const keyCount = Object.keys(data).length;

  const borderTone =
    tone === "gold"
      ? "border-amber-500/30"
      : tone === "emerald"
        ? "border-emerald-500/25"
        : "border-slate-800";

  return (
    <div className={`rounded-xl border ${borderTone} bg-[#07090E]/90 overflow-hidden`}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left hover:bg-slate-900/70 transition"
      >
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-300">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 text-amber-300" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
          )}
          <Code2 className="h-3.5 w-3.5 text-amber-400/80" />
          {title}
        </span>
        <span className="font-mono text-[10px] text-slate-500">
          {keyCount} {keyCount === 1 ? "field" : "fields"}
        </span>
      </button>

      {open && (
        <pre className="border-t border-slate-800/80 px-3.5 py-2.5 font-mono text-[11px] overflow-x-auto">
          {lines.map((line, idx) => renderHighlightedLine(line, idx))}
        </pre>
      )}
    </div>
  );
}

import { useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  LayoutGrid,
  Lock,
  Plus,
  Shield,
  ShieldAlert,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  useCreateToolMutation,
  useDeleteToolMutation,
  useUpdateToolMutation,
} from "../../app/api";
import { JsonDrawer } from "../../components/JsonDrawer";
import type { JsonObject, MCPTool, RiskLevel } from "../../types/api";
import { extractErrorMessage } from "../../utils/errors";

interface ToolRegistryProps {
  tools: MCPTool[];
}

type ViewMode = "cards" | "table";

const DEFAULT_SCHEMA = JSON.stringify(
  {
    type: "object",
    properties: {
      target: { type: "string", description: "Target service or node ID" },
    },
    required: ["target"],
  },
  null,
  2
);

function validateJsonSchemaText(raw: string): {
  valid: boolean;
  parsed: JsonObject | null;
  error: string | null;
} {
  try {
    const candidate: unknown = JSON.parse(raw);
    if (
      typeof candidate !== "object" ||
      candidate === null ||
      Array.isArray(candidate)
    ) {
      return {
        valid: false,
        parsed: null,
        error: "Schema must be a JSON object.",
      };
    }
    return { valid: true, parsed: candidate as JsonObject, error: null };
  } catch (err) {
    return {
      valid: false,
      parsed: null,
      error: err instanceof Error ? err.message : "Invalid JSON syntax.",
    };
  }
}

export function ToolRegistry({ tools }: ToolRegistryProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [endpointUrl, setEndpointUrl] = useState("https://mcp.example.com/invoke");
  const [schemaText, setSchemaText] = useState(DEFAULT_SCHEMA);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>("LOW");
  const [formError, setFormError] = useState<string | null>(null);

  const [createTool, { isLoading: isCreating }] = useCreateToolMutation();
  const [updateTool] = useUpdateToolMutation();
  const [deleteTool] = useDeleteToolMutation();

  const liveSchemaCheck = useMemo(
    () => validateJsonSchemaText(schemaText),
    [schemaText]
  );

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!liveSchemaCheck.valid || !liveSchemaCheck.parsed) {
      setFormError(liveSchemaCheck.error ?? "Invalid JSON parameter schema.");
      return;
    }

    try {
      await createTool({
        name: name.trim(),
        description: description.trim(),
        endpoint_url: endpointUrl.trim(),
        json_schema: liveSchemaCheck.parsed,
        risk_level: riskLevel,
        is_active: true,
      }).unwrap();
      setName("");
      setDescription("");
      setSchemaText(DEFAULT_SCHEMA);
      setRiskLevel("LOW");
      setDrawerOpen(false);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to register MCP tool."));
    }
  }

  function renderActiveSwitch(tool: MCPTool) {
    return (
      <button
        type="button"
        role="switch"
        aria-checked={tool.is_active}
        aria-label={`Toggle ${tool.name}`}
        onClick={() =>
          updateTool({
            id: tool.id,
            patch: { is_active: !tool.is_active },
          })
        }
        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition ${
          tool.is_active
            ? "border-amber-400/60 bg-gradient-to-r from-amber-500/30 to-emerald-500/35"
            : "border-slate-700 bg-[#05070B]"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 transform rounded-full transition ${
            tool.is_active
              ? "translate-x-5 bg-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.8)]"
              : "translate-x-1 bg-slate-500"
          }`}
        />
      </button>
    );
  }

  return (
    <section className="space-y-5">
      <div className="liquid-glass rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-amber-500/15">
          <div className="flex items-center gap-3.5">
            <div className="p-2.5 rounded-xl border border-amber-400/40 bg-amber-500/10 text-amber-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold tracking-wider gold-foil-text">
                MCP ARMORY &amp; GOVERNANCE MATRIX
              </h2>
              <p className="text-xs text-slate-400">
                Armed tools compile dynamically into Gemini{" "}
                <code className="font-mono text-amber-200">FunctionDeclaration</code>{" "}
                schemas
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Table / Card switcher */}
            <div className="inline-flex items-center rounded-xl border border-amber-500/20 bg-[#05070B]/90 p-1">
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                aria-label="Card view"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-[11px] transition ${
                  viewMode === "cards"
                    ? "bg-amber-400/15 text-amber-200 border border-amber-400/40"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Matrix table view"
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-[11px] transition ${
                  viewMode === "table"
                    ? "bg-amber-400/15 text-amber-200 border border-amber-400/40"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" />
                Matrix
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setDrawerOpen(true);
              }}
              className="gold-shimmer-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider"
            >
              <Plus className="h-4 w-4" />
              Register Tool
            </button>
          </div>
        </div>

        {tools.length === 0 ? (
          <div className="liquid-glass-inner rounded-2xl border-dashed border-amber-500/25 p-10 text-center space-y-3">
            <Shield className="h-8 w-8 text-amber-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-100">
              MCP Armory Empty
            </p>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Commission <span className="font-mono text-emerald-300">AUTO-EXECUTE // LOW</span>{" "}
              read tools or{" "}
              <span className="font-mono text-amber-300">SOVEREIGN GATE // HIGH</span>{" "}
              write tools to govern agent behavior.
            </p>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="gold-shimmer-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-wider"
            >
              <Plus className="h-4 w-4" />
              Commission First Tool
            </button>
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-x-auto rounded-2xl border border-amber-500/20 bg-[#05070B]/80">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-amber-500/15 font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/80">
                  <th className="py-3.5 px-4">Tool Identifier</th>
                  <th className="py-3.5 px-4">Classification Seal</th>
                  <th className="py-3.5 px-4">Endpoint</th>
                  <th className="py-3.5 px-4">Armed</th>
                  <th className="py-3.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {tools.map((tool) => {
                  const isHigh = tool.risk_level === "HIGH";
                  return (
                    <tr
                      key={tool.id}
                      className="hover:bg-amber-500/[0.03] transition"
                    >
                      <td className="py-3.5 px-4">
                        <p className="font-mono font-medium text-slate-100">
                          {tool.name}
                        </p>
                        <p className="text-[11px] text-slate-400 line-clamp-1">
                          {tool.description}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider ${
                            isHigh
                              ? "border-amber-400/50 bg-gradient-to-r from-amber-500/15 to-rose-500/15 text-amber-200"
                              : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                          }`}
                        >
                          {isHigh ? "SOVEREIGN GATE // HIGH" : "AUTO-EXECUTE // LOW"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400 max-w-[240px] truncate">
                        {tool.endpoint_url}
                      </td>
                      <td className="py-3.5 px-4">{renderActiveSwitch(tool)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => deleteTool(tool.id)}
                          title="Delete tool"
                          className="inline-flex items-center rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 p-1.5 text-rose-300 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {tools.map((tool) => {
              const isHigh = tool.risk_level === "HIGH";
              return (
                <article
                  key={tool.id}
                  className={`liquid-glass-inner rounded-2xl border p-5 flex flex-col justify-between gap-4 transition ${
                    isHigh
                      ? "border-amber-500/35 hover:border-amber-400/55"
                      : "border-emerald-500/25 hover:border-emerald-400/45"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-medium text-slate-100">
                            {tool.name}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider ${
                              isHigh
                                ? "border-amber-400/50 bg-gradient-to-r from-amber-500/15 to-rose-500/20 text-amber-200"
                                : "border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                            }`}
                          >
                            {isHigh ? "SOVEREIGN GATE // HIGH" : "AUTO-EXECUTE // LOW"}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {tool.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {renderActiveSwitch(tool)}
                        <button
                          type="button"
                          onClick={() => deleteTool(tool.id)}
                          title="Delete tool"
                          className="inline-flex items-center rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 p-1.5 text-rose-300 transition"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="font-mono text-[11px] text-slate-400 truncate rounded-xl bg-[#05070B] border border-slate-800/80 px-3 py-1.5">
                      POST {tool.endpoint_url}
                    </p>
                  </div>

                  <JsonDrawer
                    title="FunctionDeclaration JSON Schema"
                    data={tool.json_schema}
                    tone={isHigh ? "gold" : "emerald"}
                  />
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Slide-over Registration Drawer with Live JSON Schema Validation */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="armory-drawer-title"
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
        >
          <div className="liquid-glass relative h-full w-full max-w-lg overflow-y-auto border-l border-amber-400/30 p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3 pb-4 mb-5 border-b border-amber-500/15">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl border border-amber-400/40 bg-amber-500/10 text-amber-300">
                  <Shield className="h-4 w-4" />
                </div>
                <div>
                  <h3
                    id="armory-drawer-title"
                    className="font-display text-base font-bold tracking-wider gold-foil-text"
                  >
                    COMMISSION MCP TOOL
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Register endpoint &amp; parameter schema in governance vault
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-xl border border-slate-700 bg-[#05070B] p-2 text-slate-400 hover:text-slate-100 hover:border-amber-400/45 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label
                  htmlFor="tool-name"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/80 mb-1.5"
                >
                  Tool Identifier
                </label>
                <input
                  id="tool-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="restart_production_db"
                  className="w-full rounded-xl border border-amber-500/25 bg-[#05070B]/90 px-3.5 py-2.5 text-sm font-mono text-slate-100 placeholder-slate-600 focus:border-amber-400/80 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="tool-description"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/80 mb-1.5"
                >
                  Capability Description
                </label>
                <input
                  id="tool-description"
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Restart primary PostgreSQL node after health inspection"
                  className="w-full rounded-xl border border-amber-500/25 bg-[#05070B]/90 px-3.5 py-2.5 text-sm text-slate-100 placeholder-slate-600 focus:border-amber-400/80 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="tool-endpoint"
                  className="block font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/80 mb-1.5"
                >
                  MCP Endpoint URL
                </label>
                <input
                  id="tool-endpoint"
                  type="url"
                  required
                  value={endpointUrl}
                  onChange={(e) => setEndpointUrl(e.target.value)}
                  className="w-full rounded-xl border border-amber-500/25 bg-[#05070B]/90 px-3.5 py-2.5 text-sm font-mono text-slate-100 focus:border-amber-400/80 focus:outline-none"
                />
              </div>

              <div>
                <span className="block font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/80 mb-1.5">
                  Risk Classification Seal
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRiskLevel("LOW")}
                    className={`rounded-xl border p-3 text-left transition ${
                      riskLevel === "LOW"
                        ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-200"
                        : "border-slate-800 bg-[#05070B]/80 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <p className="font-mono text-xs font-semibold">AUTO-EXECUTE // LOW</p>
                    <p className="mt-0.5 text-[11px] opacity-80">Immediate read/query</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRiskLevel("HIGH")}
                    className={`rounded-xl border p-3 text-left transition ${
                      riskLevel === "HIGH"
                        ? "border-amber-400/70 bg-gradient-to-br from-amber-500/20 to-rose-500/15 text-amber-200"
                        : "border-slate-800 bg-[#05070B]/80 text-slate-400 hover:border-slate-700"
                    }`}
                  >
                    <p className="font-mono text-xs font-semibold">SOVEREIGN GATE // HIGH</p>
                    <p className="mt-0.5 text-[11px] opacity-80">Requires executive decree</p>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="tool-schema"
                    className="font-mono text-[10px] uppercase tracking-[0.18em] text-amber-300/80"
                  >
                    JSON Parameter Schema
                  </label>
                  {liveSchemaCheck.valid ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Valid JSON Schema
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] text-rose-300">
                      <ShieldAlert className="h-3 w-3" />
                      Invalid JSON
                    </span>
                  )}
                </div>
                <textarea
                  id="tool-schema"
                  rows={8}
                  required
                  value={schemaText}
                  onChange={(e) => setSchemaText(e.target.value)}
                  className={`w-full rounded-xl border bg-[#05070B]/95 p-3.5 text-xs font-mono text-amber-100 focus:outline-none ${
                    liveSchemaCheck.valid
                      ? "border-amber-500/25 focus:border-amber-400/80"
                      : "border-rose-500/60 focus:border-rose-400"
                  }`}
                />
                {!liveSchemaCheck.valid && liveSchemaCheck.error && (
                  <p className="mt-1 font-mono text-[10px] text-rose-300">
                    {liveSchemaCheck.error}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded-xl border border-slate-700 bg-[#05070B] hover:bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-300 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !liveSchemaCheck.valid}
                  className="gold-shimmer-btn flex-1 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  <Shield className="h-4 w-4" />
                  {isCreating ? "Arming Vault..." : "Commission & Arm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

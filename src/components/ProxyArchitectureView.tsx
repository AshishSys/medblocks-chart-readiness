import { useEffect, useState } from "react";
import { clearProxyTraces, getProxyTraces, subscribeProxyTraces, type ProxyTraceEntry } from "../fhir/client";

function methodBadgeClass(method: string): string {
  if (method === "POST") return "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300";
  if (method === "PUT") return "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300";
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
}

function statusBadgeClass(status: number): string {
  if (status >= 200 && status < 300) {
    return "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300";
  }
  return "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-300";
}

export function ProxyArchitectureView({ onBack }: { onBack: () => void }) {
  const [tab, setTab] = useState<"blueprint" | "raw">("blueprint");
  const [traces, setTraces] = useState<readonly ProxyTraceEntry[]>(() => getProxyTraces());

  useEffect(() => {
    return subscribeProxyTraces(() => {
      setTraces([...getProxyTraces()]);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c355e] dark:text-white">
            Proxy & Token Security
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            The React bundle never receives <code className="rounded bg-rose-50 px-1.5 py-0.5 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">FHIR_TOKEN</code>. All calls target <code className="rounded bg-rose-50 px-1.5 py-0.5 text-xs text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">/fhir/*</code> on the Bun server.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111a2e] dark:text-slate-200 dark:hover:bg-slate-800"
        >
          ← Back to Roster
        </button>
      </div>

      {/* Warning / Security Guarantee Callout */}
      <div className="rounded-xl border border-amber-200 border-l-4 border-l-[#eb5b25] bg-amber-50/70 p-4 dark:border-amber-900/50 dark:border-l-[#eb5b25] dark:bg-amber-950/25">
        <p className="text-[11px] font-bold tracking-wider text-[#eb5b25] uppercase">
          ▲ Zero-Leak Proxy Boundary
        </p>
        <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
          Cloud Run holds <code className="font-mono text-xs">FHIR_BASE_URL</code> and <code className="font-mono text-xs">FHIR_TOKEN</code> as runtime environment variables. Server logs emit only HTTP method, resource type, and status code — never patient names, birth dates, or tokens.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-[#0b1220]">
            <button
              type="button"
              onClick={() => setTab("blueprint")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === "blueprint"
                  ? "bg-[#1c355e] text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Blueprint Sequence
            </button>
            <button
              type="button"
              onClick={() => setTab("raw")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === "raw"
                  ? "bg-[#1c355e] text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              &lt;/&gt; Live Proxy Hops ({traces.length})
            </button>
          </div>
          {tab === "raw" && traces.length > 0 ? (
            <button
              type="button"
              onClick={clearProxyTraces}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Clear trace
            </button>
          ) : null}
        </div>

        {tab === "blueprint" ? (
          <div className="mt-5 overflow-x-auto">
            <svg viewBox="0 0 760 310" className="w-full min-w-[600px]" role="img" aria-label="Browser to Bun Proxy to Medblocks FHIR sequence diagram">
              {/* Actor boxes */}
              <rect x="40" y="16" width="160" height="42" rx="8" className="fill-slate-100 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700" />
              <text x="120" y="42" textAnchor="middle" className="fill-[#1c355e] text-xs font-bold dark:fill-white">
                Browser (React UI)
              </text>

              <rect x="300" y="16" width="160" height="42" rx="8" className="fill-slate-100 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700" />
              <text x="380" y="42" textAnchor="middle" className="fill-[#1c355e] text-xs font-bold dark:fill-white">
                Bun Server (/fhir/*)
              </text>

              <rect x="560" y="16" width="160" height="42" rx="8" className="fill-slate-100 stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-700" />
              <text x="640" y="42" textAnchor="middle" className="fill-[#1c355e] text-xs font-bold dark:fill-white">
                Medblocks FHIR R4
              </text>

              {/* Lifelines */}
              <line x1="120" y1="58" x2="120" y2="292" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.5" />
              <line x1="380" y1="58" x2="380" y2="292" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.5" />
              <line x1="640" y1="58" x2="640" y2="292" stroke="#94a3b8" strokeDasharray="4 4" strokeWidth="1.5" />

              {/* Highlight band for token injection */}
              <rect x="290" y="128" width="420" height="46" rx="8" className="fill-sky-50 dark:fill-sky-500/10" />

              {/* Step 1: Browser -> Bun */}
              <circle cx="136" cy="96" r="10" fill="#1c355e" />
              <text x="136" y="100" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">1</text>
              <line x1="150" y1="96" x2="372" y2="96" stroke="#1c355e" strokeWidth="2" />
              <polygon points="372,91 380,96 372,101" fill="#1c355e" />
              <text x="260" y="88" textAnchor="middle" className="fill-slate-700 font-mono text-[11px] dark:fill-slate-200">
                GET /fhir/Patient (no token)
              </text>

              {/* Step 2: Bun -> Medblocks */}
              <circle cx="396" cy="151" r="10" fill="#eb5b25" />
              <text x="396" y="155" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">2</text>
              <line x1="410" y1="151" x2="632" y2="151" stroke="#eb5b25" strokeWidth="2" />
              <polygon points="632,146 640,151 632,156" fill="#eb5b25" />
              <text x="520" y="143" textAnchor="middle" className="fill-[#eb5b25] font-mono text-[11px] font-semibold">
                + Authorization: Bearer FHIR_TOKEN
              </text>

              {/* Step 3: Medblocks -> Bun */}
              <circle cx="624" cy="206" r="10" fill="#059669" />
              <text x="624" y="210" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">3</text>
              <line x1="610" y1="206" x2="388" y2="206" stroke="#059669" strokeWidth="2" strokeDasharray="5 3" />
              <polygon points="388,201 380,206 388,211" fill="#059669" />
              <text x="505" y="198" textAnchor="middle" className="fill-emerald-700 font-mono text-[11px] dark:fill-emerald-300">
                200 Bundle + rewrite next/self URLs
              </text>

              {/* Step 4: Bun -> Browser */}
              <circle cx="364" cy="260" r="10" fill="#059669" />
              <text x="364" y="264" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">4</text>
              <line x1="350" y1="260" x2="128" y2="260" stroke="#059669" strokeWidth="2" strokeDasharray="5 3" />
              <polygon points="128,255 120,260 128,265" fill="#059669" />
              <text x="245" y="252" textAnchor="middle" className="fill-slate-700 font-mono text-[11px] dark:fill-slate-200">
                200 JSON (/fhir/* links only)
              </text>
            </svg>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            {traces.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Navigate to the Patient Roster or open a Chart to record live proxy hops here.
              </p>
            ) : (
              traces.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#0b1220]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded px-2 py-0.5 font-mono font-semibold ${statusBadgeClass(entry.status)}`}>
                      {entry.status}
                    </span>
                    <span className={`rounded px-2 py-0.5 font-mono font-semibold ${methodBadgeClass(entry.method)}`}>
                      {entry.method}
                    </span>
                    <span className="text-[11px] text-slate-400">Browser → Bun Proxy</span>
                    <code className="font-mono text-slate-800 dark:text-slate-200">{entry.endpoint}</code>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <span>{entry.durationMs} ms</span>
                    <span>{entry.timestamp}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

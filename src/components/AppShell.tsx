import type { ReactNode } from "react";

export type NavSection = "roster" | "chart" | "proxy" | "overview";

type AppShellProps = {
  activeNav: NavSection;
  onNavigate: (section: NavSection) => void;
  patientCount: number | null;
  activePatientId: string | null;
  demoMode: boolean;
  onToggleDemoMode: () => void;
  dark: boolean;
  onToggleDark: () => void;
  onRefresh: () => void;
  traceCount: number;
  children: ReactNode;
};

function BrandMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
      <circle cx="9" cy="14" r="5.5" stroke="#eb5b25" strokeWidth="2.4" />
      <circle cx="19" cy="14" r="5.5" stroke="#eb5b25" strokeWidth="2.4" />
      <circle cx="14" cy="8.5" r="3" className="fill-[#1c355e] dark:fill-sky-400" />
    </svg>
  );
}

export function AppShell({
  activeNav,
  onNavigate,
  patientCount,
  activePatientId,
  demoMode,
  onToggleDemoMode,
  dark,
  onToggleDark,
  onRefresh,
  traceCount,
  children,
}: AppShellProps) {
  const navItemClass = (active: boolean) =>
    `group flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
      active
        ? "border-l-4 border-[#eb5b25] bg-orange-50/90 font-semibold text-[#1c355e] dark:bg-orange-500/15 dark:text-white"
        : "border-l-4 border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white"
    }`;

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Sidebar */}
      <aside className="w-full shrink-0 border-b border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:justify-between lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-[#111a2e]">
        <div className="p-4">
          <button
            type="button"
            onClick={() => onNavigate("roster")}
            className="flex w-full items-center gap-2.5 rounded-lg p-1 text-left focus:outline-none"
          >
            <BrandMark />
            <div>
              <div className="text-base font-bold tracking-tight text-[#1c355e] dark:text-white">Chart Readiness</div>
              <div className="text-[10px] font-semibold tracking-wider text-[#eb5b25] uppercase">
                Medblocks FHIR R4
              </div>
            </div>
          </button>

          <nav className="mt-6 space-y-5" aria-label="Workspace navigation">
            <div>
              <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Clinical Workspace
              </p>
              <div className="mt-1.5 space-y-1">
                <button type="button" onClick={() => onNavigate("roster")} className={navItemClass(activeNav === "roster")}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true">🩺</span>
                    <span>Patient Roster</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {demoMode ? (
                      <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#eb5b25] dark:bg-orange-500/20">
                        S1
                      </span>
                    ) : null}
                    {patientCount !== null ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        {patientCount}
                      </span>
                    ) : null}
                  </span>
                </button>

                <button type="button" onClick={() => onNavigate("chart")} className={navItemClass(activeNav === "chart")}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true">📊</span>
                    <span>Patient Chart</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {demoMode ? (
                      <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#eb5b25] dark:bg-orange-500/20">
                        S2
                      </span>
                    ) : null}
                    <span
                      className={`h-2 w-2 rounded-full ${activePatientId ? "bg-[#eb5b25]" : "bg-slate-300 dark:bg-slate-600"}`}
                      title={activePatientId ? "Patient selected" : "Opens default sample chart"}
                    />
                  </span>
                </button>
              </div>
            </div>

            <div>
              <p className="px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Architecture & Reference
              </p>
              <div className="mt-1.5 space-y-1">
                <button type="button" onClick={() => onNavigate("proxy")} className={navItemClass(activeNav === "proxy")}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true">🛡️</span>
                    <span>Proxy & Security</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    {demoMode ? (
                      <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#eb5b25] dark:bg-orange-500/20">
                        S3
                      </span>
                    ) : null}
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {traceCount}
                    </span>
                  </span>
                </button>

                <button type="button" onClick={() => onNavigate("overview")} className={navItemClass(activeNav === "overview")}>
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true">🧭</span>
                    <span>Challenge Scope</span>
                  </span>
                  {demoMode ? (
                    <span className="rounded bg-orange-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#eb5b25] dark:bg-orange-500/20">
                      S4
                    </span>
                  ) : null}
                </button>
              </div>
            </div>
          </nav>
        </div>

        <div className="hidden border-t border-slate-200 p-4 text-[11px] leading-relaxed text-slate-500 lg:block dark:border-slate-800 dark:text-slate-400">
          <p className="font-medium text-slate-700 dark:text-slate-300">Synthetic FHIR environment</p>
          <p className="mt-0.5">Browser calls /fhir/* only · Bearer token stays on Bun server</p>
          <p className="mt-2 font-mono text-[10px] text-slate-400 dark:text-slate-500">
            Medblocks 15-Day FHIR Challenge
          </p>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navy Utility Bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 bg-[#1c355e] px-4 text-white shadow-sm sm:px-6">
          <div className="flex items-center gap-3 overflow-hidden">
            <span className="hidden text-[11px] font-semibold tracking-wider text-sky-200 uppercase sm:inline">
              Practitioner
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              MEDBLOCKS FHIR R4 · PROXY ACTIVE
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleDemoMode}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                demoMode ? "bg-white text-[#1c355e]" : "bg-white/10 text-slate-100 hover:bg-white/20"
              }`}
              title="Toggle 5-minute demo cues"
            >
              🎤 <span className="hidden sm:inline">Demo cues</span>
            </button>

            <button
              type="button"
              onClick={onRefresh}
              className="rounded-lg bg-[#eb5b25] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#d94d1a]"
            >
              ↻ Refresh
            </button>

            <button
              type="button"
              onClick={onToggleDark}
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-sm transition-colors hover:bg-white/20"
            >
              {dark ? "☀️" : "🌙"}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}

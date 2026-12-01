import { useState } from "react";
import { groupChartPanels, type VitalChartGroup, type VitalChartSeries, type VitalReading } from "../fhir/vitals";

const SERIES_COLORS = ["#1c355e", "#eb5b25"] as const;
const SERIES_DARK_COLORS = ["#38bdf8", "#fb923c"] as const;

function VitalSvgChart({ group }: { group: VitalChartGroup }) {
  const allPoints = group.series.flatMap((s) => s.points);
  const values = allPoints.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;

  const allDates = Array.from(new Set(allPoints.map((p) => p.date).filter(Boolean))).sort();
  const dateIndex = new Map(allDates.map((d, idx) => [d, idx]));

  const xFor = (point: VitalReading, index: number, total: number) => {
    if (allDates.length > 1 && point.date && dateIndex.has(point.date)) {
      return 8 + ((dateIndex.get(point.date) ?? 0) / (allDates.length - 1)) * 184;
    }
    return total <= 1 ? 100 : 8 + (index / (total - 1)) * 184;
  };

  const yFor = (value: number) => 56 - ((value - min) / span) * 44;

  const firstDate = allDates[0]?.slice(0, 10) ?? "";
  const lastDate = allDates[allDates.length - 1]?.slice(0, 10) ?? "";

  return (
    <div>
      <svg viewBox="0 0 200 68" className="mt-2 h-22 w-full" role="img" aria-label={group.label}>
        <line x1="8" y1="14" x2="192" y2="14" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="1" />
        <line x1="8" y1="35" x2="192" y2="35" className="stroke-slate-100 dark:stroke-slate-800" strokeWidth="1" />
        <line x1="8" y1="56" x2="192" y2="56" className="stroke-slate-200 dark:stroke-slate-700" strokeWidth="1" />
        {group.series.map((series: VitalChartSeries, seriesIdx: number) => {
          const lightColor = SERIES_COLORS[seriesIdx % SERIES_COLORS.length];
          const darkColor = SERIES_DARK_COLORS[seriesIdx % SERIES_DARK_COLORS.length];
          const coords = series.points.map((pt, idx) => `${xFor(pt, idx, series.points.length)},${yFor(pt.value)}`);
          return (
            <g key={series.name}>
              {series.points.length > 1 ? (
                <>
                  <polyline
                    fill="none"
                    stroke={lightColor}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={seriesIdx === 1 ? "4 2.5" : undefined}
                    points={coords.join(" ")}
                    className="dark:hidden"
                  />
                  <polyline
                    fill="none"
                    stroke={darkColor}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeDasharray={seriesIdx === 1 ? "4 2.5" : undefined}
                    points={coords.join(" ")}
                    className="hidden dark:block"
                  />
                </>
              ) : null}
              {series.points.map((pt, idx) => (
                <g key={`${series.name}-${idx}`}>
                  <circle
                    cx={xFor(pt, idx, series.points.length)}
                    cy={yFor(pt.value)}
                    r="3"
                    fill={lightColor}
                    className="dark:hidden"
                  />
                  <circle
                    cx={xFor(pt, idx, series.points.length)}
                    cy={yFor(pt.value)}
                    r="3"
                    fill={darkColor}
                    className="hidden dark:block"
                  />
                </g>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-mono">
          {min}–{max} {group.unit}
        </span>
        <span className="font-mono">{firstDate === lastDate ? firstDate : `${firstDate} → ${lastDate}`}</span>
      </div>
    </div>
  );
}

function latestSummary(group: VitalChartGroup): string {
  if (group.series.length === 2) {
    const sys = group.series[0]?.points[group.series[0].points.length - 1]?.value;
    const dia = group.series[1]?.points[group.series[1].points.length - 1]?.value;
    if (sys !== undefined && dia !== undefined) {
      return `${sys}/${dia} ${group.unit}`.trim();
    }
  }
  const latest = group.series[0]?.points[group.series[0].points.length - 1];
  return latest ? `${latest.value} ${group.unit}`.trim() : "";
}

export function VitalsPanel({ readings }: { readings: VitalReading[] }) {
  const [asChart, setAsChart] = useState(true);
  const groups = groupChartPanels(readings);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            LOINC Vital Signs
          </p>
          <h2 className="text-lg font-bold text-[#1c355e] dark:text-white">Vital signs</h2>
        </div>

        {readings.length > 0 ? (
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-[#0b1220]">
            <button
              type="button"
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                asChart
                  ? "bg-[#1c355e] text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
              onClick={() => setAsChart(true)}
            >
              Chart
            </button>
            <button
              type="button"
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition-colors ${
                !asChart
                  ? "bg-[#1c355e] text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
              onClick={() => setAsChart(false)}
            >
              Table
            </button>
          </div>
        ) : null}
      </div>

      {groups.length === 0 ? (
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">No vital signs on this server for this patient.</p>
      ) : null}

      {groups.length > 0 && asChart ? (
        <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
          {groups.map((group) => (
            <div
              key={group.label}
              className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-[#0b1220]/70"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-semibold text-[#1c355e] dark:text-slate-100">{group.label}</p>
                <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold text-[#1c355e] shadow-2xs ring-1 ring-slate-200 dark:bg-slate-800 dark:text-sky-300 dark:ring-slate-700">
                  {latestSummary(group)}
                </span>
              </div>
              {group.series.length > 1 ? (
                <div className="mt-1.5 flex gap-3 text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {group.series.map((s, idx) => (
                    <span key={s.name} className="inline-flex items-center gap-1.5">
                      <span
                        className={`inline-block h-2 w-2 rounded-full ${
                          idx === 0 ? "bg-[#1c355e] dark:bg-sky-400" : "bg-[#eb5b25] dark:bg-orange-400"
                        }`}
                      />
                      {s.name}
                    </span>
                  ))}
                </div>
              ) : null}
              <VitalSvgChart group={group} />
            </div>
          ))}
        </div>
      ) : null}

      {groups.length > 0 && !asChart ? (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 pr-3">Vital</th>
                <th className="py-2 pr-3">Value</th>
                <th className="py-2 pr-3">Unit</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {readings.map((reading, index) => (
                <tr key={`${reading.label}-${reading.date}-${index}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200">{reading.label}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold text-[#1c355e] dark:text-sky-300">{reading.value}</td>
                  <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">{reading.unit}</td>
                  <td className="py-2.5 font-mono text-xs text-slate-500 dark:text-slate-400">{reading.date.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}

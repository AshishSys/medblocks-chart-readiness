const CAST_ITEMS = [
  {
    badge: "Clinician UI",
    badgeClass: "bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300",
    title: "React 19 + Tailwind v4",
    body: "Renders the searchable Patient Roster, validation modal, Readiness strip, and inline SVG vitals charts.",
  },
  {
    badge: "Bun Proxy",
    badgeClass: "bg-orange-100 text-orange-800 dark:bg-orange-500/20 dark:text-orange-300",
    title: "Server-side /fhir/* gate",
    body: "Attaches Authorization: Bearer FHIR_TOKEN on the server and rewrites Bundle pagination links onto /fhir.",
  },
  {
    badge: "Medblocks FHIR",
    badgeClass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300",
    title: "FHIR R4 Resource Host",
    body: "Serves Patient, Observation (LOINC vitals), Condition, MedicationRequest, and Medication resources.",
  },
];

const GLOSSARY_ITEMS = [
  {
    term: "Bundle & searchset",
    desc: "Every search returns Bundle.entry[].resource. An HTTP 200 Bundle with zero entries is a valid empty result, not a React error.",
  },
  {
    term: "Full-resource PUT",
    desc: "Editing a patient starts from GET /Patient/{id}, updates name, gender, and birthDate, and PUTs the full resource so identifiers stay intact.",
  },
  {
    term: "LOINC vitals & BP panels",
    desc: "Observations are matched by stable LOINC codes (8867-4, 8310-5, 55284-4, etc.), unpacking systolic/diastolic components.",
  },
  {
    term: "Chart Readiness",
    desc: "Summarizes whether Demographics, Vitals, Active Conditions, Active Medications, and Duplicate Checks returned usable resources.",
  },
];

export function OverviewScopeView({ onBack }: { onBack: () => void }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1c355e] dark:text-white">
            Challenge Scope & Reference
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Built strictly against the Medblocks 15-day FHIR challenge query set and readiness model.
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

      {/* Cast grid */}
      <section>
        <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          The cast — who talks to whom
        </h2>
        <div className="mt-3 grid gap-4 md:grid-cols-3">
          {CAST_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]"
            >
              <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeClass}`}>
                {item.badge}
              </span>
              <h3 className="mt-2.5 text-sm font-bold text-[#1c355e] dark:text-white">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Verbiage & glossary */}
      <section>
        <h2 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
          Verbiage & FHIR concepts
        </h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {GLOSSARY_ITEMS.map((item) => (
            <div
              key={item.term}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]"
            >
              <h3 className="text-sm font-bold text-[#1c355e] dark:text-white">{item.term}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Supported Queries Table */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#1c355e] dark:text-white">Verified FHIR R4 Query Surface</h2>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
            Ready
          </span>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Proxy Path</th>
                <th className="py-2">Scope</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr>
                <td className="py-2.5 pr-4 font-medium">List & Search Patients</td>
                <td className="py-2.5 pr-4 font-mono text-[#1c355e] dark:text-sky-300">GET /fhir/Patient?name=&#123;term&#125;</td>
                <td className="py-2.5"><span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">In Scope</span></td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Create & Edit Patient</td>
                <td className="py-2.5 pr-4 font-mono text-[#1c355e] dark:text-sky-300">POST /fhir/Patient · PUT /fhir/Patient/&#123;id&#125;</td>
                <td className="py-2.5"><span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">In Scope</span></td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Vital Signs (8 LOINC)</td>
                <td className="py-2.5 pr-4 font-mono text-[#1c355e] dark:text-sky-300">GET /fhir/Observation?subject=Patient/&#123;id&#125;&amp;code=...</td>
                <td className="py-2.5"><span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">In Scope</span></td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Active Conditions</td>
                <td className="py-2.5 pr-4 font-mono text-[#1c355e] dark:text-sky-300">GET /fhir/Condition?patient=&#123;id&#125;&amp;_count=200</td>
                <td className="py-2.5"><span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">In Scope</span></td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-medium">Active Medications</td>
                <td className="py-2.5 pr-4 font-mono text-[#1c355e] dark:text-sky-300">GET /fhir/MedicationRequest?patient=&#123;id&#125;&amp;_count=200</td>
                <td className="py-2.5"><span className="rounded bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">In Scope</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import { useEffect, useState } from "react";
import { PatientFormModal } from "../components/PatientFormModal";
import {
  createPatient,
  fhirErrorMessage,
  patientsFromBundles,
  readPatient,
  searchAllBundles,
  updatePatient,
} from "../fhir/client";
import { formValuesFromPatient, patientDisplayName, type PatientFormValues } from "../fhir/patientForm";

const EMPTY_FORM: PatientFormValues = { given: "", family: "", gender: "", birthDate: "" };

type Editor =
  | { mode: "create" }
  | { mode: "edit"; patient: fhir4.Patient };

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

function genderBadgeClass(gender: string | undefined): string {
  switch (gender) {
    case "female":
      return "bg-purple-50 text-purple-800 dark:bg-purple-500/15 dark:text-purple-300";
    case "male":
      return "bg-sky-50 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300";
    case "other":
      return "bg-teal-50 text-teal-800 dark:bg-teal-500/15 dark:text-teal-300";
    default:
      return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300";
  }
}

export function PatientList({
  onOpen,
  onOpenProxy,
  onOpenScope,
  onRosterLoaded,
  refreshKey,
  demoMode,
}: {
  onOpen: (id: string) => void;
  onOpenProxy: () => void;
  onOpenScope: () => void;
  onRosterLoaded?: (count: number, firstId: string | null) => void;
  refreshKey?: number;
  demoMode?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [patients, setPatients] = useState<fhir4.Patient[]>([]);
  const [totalPatients, setTotalPatients] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let cancelled = false;
    const path = debounced === "" ? "/fhir/Patient" : `/fhir/Patient?name=${encodeURIComponent(debounced)}`;
    setLoading(true);
    searchAllBundles(path)
      .then((bundles) => {
        if (!cancelled) {
          const list = patientsFromBundles(bundles);
          setPatients(list);
          if (debounced === "") {
            setTotalPatients(list.length);
            const firstId = list.find((p) => Boolean(p.id))?.id ?? null;
            onRosterLoaded?.(list.length, firstId);
          }
          setError(null);
        }
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(fhirErrorMessage(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debounced, reload, refreshKey]);

  async function openEdit(id: string) {
    setEditError(null);
    try {
      const patient = await readPatient(id);
      setEditor({ mode: "edit", patient });
    } catch (caught) {
      setEditError(fhirErrorMessage(caught));
    }
  }

  return (
    <div className="space-y-6">
      {/* Deep Navy Hero Banner */}
      <section className="overflow-hidden rounded-2xl border border-[#1c355e]/20 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111a2e]">
        <div className="bg-gradient-to-br from-[#1c355e] via-[#1c355e] to-[#244478] px-6 py-6 text-white">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-orange-300 uppercase">
                Practitioner Chart Readiness
              </span>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
                Verify clinical chart completeness before you act.
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-sky-100/90">
                Search your Medblocks FHIR R4 roster, manage demographics without dropping server identifiers, and audit vitals, active conditions, medications, and duplicate candidates in one view.
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditor({ mode: "create" })}
                  className="rounded-lg bg-[#eb5b25] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#d94d1a]"
                >
                  ▶ New patient
                </button>
                <button
                  type="button"
                  onClick={onOpenProxy}
                  className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  🛡️ Inspect Proxy & Security
                </button>
                <button
                  type="button"
                  onClick={onOpenScope}
                  className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                >
                  🧭 Challenge Scope
                </button>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-6 py-2.5 text-[11px] text-slate-600 dark:bg-[#0e1628] dark:text-slate-400">
          <span>
            Server: <code className="font-mono font-semibold text-[#1c355e] dark:text-sky-300">/fhir/*</code> → Medblocks FHIR R4
          </span>
          <span>Checks: Demographics · 8 LOINC Vitals · Active Conditions · Active Medications · Duplicate Hint</span>
        </div>
      </section>

      {demoMode ? (
        <div className="rounded-xl border border-amber-200 border-l-4 border-l-[#eb5b25] bg-amber-50/70 p-4 dark:border-amber-900/50 dark:border-l-[#eb5b25] dark:bg-amber-950/25">
          <p className="text-[11px] font-bold tracking-wider text-[#eb5b25] uppercase">
            🎤 Demo Walkthrough Cue — Step 1: Roster & Search
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
            Search triggers <code className="font-mono">GET /fhir/Patient?name=...</code> after 250 ms. Creating a patient validates gender &amp; birth date before <code className="font-mono">POST /fhir/Patient</code>. Clicking any row opens <code className="font-mono">/patient/&#123;id&#125;</code> with the 5-row Readiness strip.
          </p>
        </div>
      ) : null}

      {/* KPI Summary Cards */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            {debounced ? "Matched Patients" : "Roster Patients"}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#1c355e] dark:text-white">
            {loading ? "…" : patients.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {debounced ? `Filtered from ${totalPatients ?? "—"} total` : "Loaded via GET /fhir/Patient"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Readiness Checks
          </p>
          <p className="mt-1.5 text-2xl font-bold text-[#1c355e] dark:text-white">5</p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Demographics, Vitals, Conditions, Meds, Duplicate
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
          <p className="text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
            Token Boundary
          </p>
          <p className="mt-1.5 flex items-center gap-2 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            <span>Server-Only</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Bearer header injected in Bun proxy
          </p>
        </div>
      </section>

      {/* Roster Table Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="w-full sm:w-80">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Search by name
              <input
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1c355e] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100 dark:focus:border-sky-400"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Type a patient name (250 ms debounce)..."
              />
            </label>
          </div>
          <div className="flex items-center gap-2">
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              className="rounded-lg bg-[#1c355e] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#152a4d] dark:bg-[#eb5b25] dark:hover:bg-[#d94d1a]"
              onClick={() => setEditor({ mode: "create" })}
            >
              + New patient
            </button>
          </div>
        </div>

        {error ? (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        ) : null}
        {editError ? (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {editError}
          </p>
        ) : null}
        {loading ? <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Loading patients…</p> : null}
        {!loading && patients.length === 0 && !error ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No patients matched.</p>
        ) : null}

        {patients.length > 0 ? (
          <>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Showing {patients.length} {patients.length === 1 ? "patient" : "patients"} · click any row to inspect Chart Readiness
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                    <th className="py-2.5 pr-3">Name</th>
                    <th className="py-2.5 pr-3">Gender</th>
                    <th className="py-2.5 pr-3">Birth date</th>
                    <th className="py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {patients.map((patient) => {
                    const name = patientDisplayName(patient);
                    return (
                      <tr
                        key={patient.id ?? name}
                        className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        onClick={() => {
                          if (patient.id) onOpen(patient.id);
                        }}
                      >
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 font-mono text-[11px] font-bold text-[#1c355e] dark:bg-slate-800 dark:text-sky-300">
                              {initialsFor(name)}
                            </span>
                            <span className="font-medium text-slate-900 dark:text-slate-100">{name}</span>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${genderBadgeClass(patient.gender)}`}>
                            {patient.gender ?? "—"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                          {patient.birthDate ?? "—"}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (patient.id) void openEdit(patient.id);
                            }}
                          >
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </section>

      {editor?.mode === "create" ? (
        <PatientFormModal
          title="New patient"
          initial={EMPTY_FORM}
          onClose={() => setEditor(null)}
          onSave={async (patient) => {
            await createPatient(patient);
            setEditor(null);
            setReload((value) => value + 1);
          }}
        />
      ) : null}
      {editor?.mode === "edit" ? (
        <PatientFormModal
          title="Edit patient"
          initial={formValuesFromPatient(editor.patient)}
          existing={editor.patient}
          onClose={() => setEditor(null)}
          onSave={async (patient) => {
            await updatePatient(patient);
            setEditor(null);
            setReload((value) => value + 1);
          }}
        />
      ) : null}
    </div>
  );
}

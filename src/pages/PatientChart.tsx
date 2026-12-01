import { useEffect, useState } from "react";
import { PatientFormModal } from "../components/PatientFormModal";
import { VitalsPanel } from "../components/VitalsPanel";
import {
  FhirRequestError,
  fhirErrorMessage,
  patientsFromBundles,
  readMedication,
  readPatient,
  searchAllBundles,
  searchBundle,
  updatePatient,
} from "../fhir/client";
import { conditionSearchPath, conditionsFromBundle, splitConditions, type ConditionRow } from "../fhir/conditions";
import { isPossibleDuplicate } from "../fhir/duplicates";
import {
  medicationConceptName,
  medicationReferenceId,
  medicationRequestsFromBundle,
  medicationResourceName,
  medicationSearchPath,
  splitMedicationRows,
  type MedicationRow,
} from "../fhir/medications";
import { formValuesFromPatient, patientDisplayName } from "../fhir/patientForm";
import { buildReadiness, type ReadinessRow } from "../fhir/readiness";
import { readingsFromBundle, vitalsSearchPath, type VitalReading } from "../fhir/vitals";

type ChartTab = "all" | "vitals" | "conditions" | "medications";

function RowTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  if (rows.length === 0) return null;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
            {columns.map((column) => (
              <th key={column} className="py-2 pr-3">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((row, index) => (
            <tr key={index} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="py-2.5 pr-3 text-slate-800 dark:text-slate-200">
                  {cell || "—"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function conditionCells(rows: ConditionRow[]): string[][] {
  return rows.map((row) => [row.name, row.onset, row.status]);
}

function medicationCells(rows: MedicationRow[]): string[][] {
  return rows.map((row) => [row.name, row.status]);
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
}

export function PatientChart({
  id,
  onBack,
  refreshKey,
  demoMode,
}: {
  id: string;
  onBack: () => void;
  refreshKey?: number;
  demoMode?: boolean;
}) {
  const [patient, setPatient] = useState<fhir4.Patient | null>(null);
  const [readings, setReadings] = useState<VitalReading[]>([]);
  const [conditions, setConditions] = useState<{ active: ConditionRow[]; other: ConditionRow[] }>({ active: [], other: [] });
  const [medications, setMedications] = useState<{ active: MedicationRow[]; other: MedicationRow[] }>({ active: [], other: [] });
  const [readiness, setReadiness] = useState<ReadinessRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<ChartTab>("all");
  const [editing, setEditing] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [person, vitalBundle, conditionBundle, medicationBundle, patientBundles] = await Promise.all([
          readPatient(id),
          searchBundle(vitalsSearchPath(id)),
          searchBundle(conditionSearchPath(id)),
          searchBundle(medicationSearchPath(id)),
          searchAllBundles("/fhir/Patient"),
        ]);
        const requests = medicationRequestsFromBundle(medicationBundle);
        const medicationNamePromises = new Map<string, Promise<string>>();
        const fetchMedicationName = (referenceId: string) => {
          const existing = medicationNamePromises.get(referenceId);
          if (existing) return existing;
          const pending = readMedication(referenceId)
            .then((medication) => medicationResourceName(medication))
            .catch(() => "Medication name not recorded");
          medicationNamePromises.set(referenceId, pending);
          return pending;
        };
        const medicationRows = await Promise.all(
          requests.map(async (request) => {
            const conceptName = medicationConceptName(request);
            if (conceptName) {
              return { name: conceptName, status: request.status ?? "not-recorded" };
            }
            const referenceId = medicationReferenceId(request);
            const name = referenceId ? await fetchMedicationName(referenceId) : "Medication name not recorded";
            return { name, status: request.status ?? "not-recorded" };
          }),
        );
        const splitMeds = splitMedicationRows(medicationRows);
        const split = splitConditions(conditionsFromBundle(conditionBundle));
        const vitalReadings = readingsFromBundle(vitalBundle);
        const rows = buildReadiness({
          patient: person,
          vitalCount: vitalReadings.length,
          activeConditionCount: split.active.length,
          activeMedicationCount: splitMeds.active.length,
          duplicate: isPossibleDuplicate(patientsFromBundles(patientBundles), person),
        });
        if (cancelled) return;
        setPatient(person);
        setReadings(vitalReadings);
        setConditions(split);
        setMedications(splitMeds);
        setReadiness(rows);
        setError(null);
      } catch (caught) {
        if (cancelled) return;
        setError(caught instanceof FhirRequestError && caught.status === 404 ? "Patient not found." : fhirErrorMessage(caught));
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [id, reload, refreshKey]);

  const passedCount = readiness.filter((r) => r.pass).length;

  return (
    <article className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111a2e] dark:text-slate-200 dark:hover:bg-slate-800"
          onClick={onBack}
        >
          ← All patients
        </button>
        {patient ? (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#111a2e] dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Edit patient
          </button>
        ) : null}
      </div>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </p>
      ) : null}
      {!patient && !error ? <p className="text-sm text-slate-500 dark:text-slate-400">Loading chart…</p> : null}

      {patient ? (
        <>
          {/* Demographics Hero Header */}
          <section className="overflow-hidden rounded-2xl border border-[#1c355e]/20 bg-white shadow-sm dark:border-slate-800 dark:bg-[#111a2e]">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#1c355e] to-[#244478] px-6 py-5 text-white">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 font-mono text-base font-bold text-white ring-1 ring-white/25">
                  {initialsFor(patientDisplayName(patient))}
                </div>
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-orange-300 uppercase">
                    Patient Chart
                  </p>
                  <h2 className="text-2xl font-bold tracking-tight">{patientDisplayName(patient)}</h2>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-sky-100/90">
                    <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-medium">
                      {patient.gender ?? "Gender not recorded"}
                    </span>
                    <span className="font-mono">{patient.birthDate ?? "Birth date not recorded"}</span>
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-white/10 px-4 py-2.5 text-right ring-1 ring-white/15">
                <p className="text-[10px] font-semibold tracking-wider text-sky-200 uppercase">Readiness Checks</p>
                <p className="mt-0.5 text-xl font-bold">
                  {passedCount} / {readiness.length}
                </p>
              </div>
            </div>
          </section>

          {demoMode ? (
            <div className="rounded-xl border border-amber-200 border-l-4 border-l-[#eb5b25] bg-amber-50/70 p-4 dark:border-amber-900/50 dark:border-l-[#eb5b25] dark:bg-amber-950/25">
              <p className="text-[11px] font-bold tracking-wider text-[#eb5b25] uppercase">
                🎤 Demo Walkthrough Cue — Step 2: Readiness & Clinical Sections
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                Readiness is computed directly from the four challenge queries (<code className="font-mono">Patient</code>, <code className="font-mono">Observation</code>, <code className="font-mono">Condition</code>, <code className="font-mono">MedicationRequest</code>) plus the full-list duplicate hint — no <code className="font-mono">$everything</code> call.
              </p>
            </div>
          ) : null}

          {/* Readiness Strip */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              <div>
                <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                  Completeness & Duplicate Signal
                </p>
                <h3 className="text-base font-bold text-[#1c355e] dark:text-white">Readiness</h3>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  passedCount === readiness.length
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                }`}
              >
                {passedCount === readiness.length ? "All checks passed" : `${readiness.length - passedCount} gap(s) flagged`}
              </span>
            </div>

            <ul className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
              {readiness.map((row) => {
                const badgeText = row.pass
                  ? row.label === "Possible duplicate"
                    ? "Clear"
                    : "Present"
                  : row.label === "Possible duplicate"
                    ? "Possible duplicate"
                    : "Missing";
                const badgeClass = row.pass
                  ? "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                  : "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
                return (
                  <li key={row.label} className="flex flex-wrap items-baseline gap-2.5 py-2.5 text-sm">
                    <span className={`inline-flex w-32 shrink-0 justify-center rounded-full border px-2 py-0.5 text-xs font-semibold ${badgeClass}`}>
                      {badgeText}
                    </span>
                    <span className="font-semibold text-[#1c355e] dark:text-slate-100">{row.label}:</span>
                    <span className="text-slate-600 dark:text-slate-300">{row.detail}</span>
                  </li>
                );
              })}
            </ul>

            <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500 dark:bg-[#0b1220] dark:text-slate-400">
              Present means this server returned a matching resource. It does not mean the value was clinically reviewed.
            </p>
          </section>

          {/* Segmented Section Tabs */}
          <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-800 dark:bg-[#111a2e]">
            {(
              [
                ["all", "All Sections"],
                ["vitals", `Vital Signs (${readings.length})`],
                ["conditions", `Conditions (${conditions.active.length + conditions.other.length})`],
                ["medications", `Medications (${medications.active.length + medications.other.length})`],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setTab(value)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  tab === value
                    ? "bg-[#1c355e] text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "all" || tab === "vitals" ? <VitalsPanel readings={readings} /> : null}

          {tab === "all" || tab === "conditions" ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
              <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                Clinical Status · Condition
              </p>
              <h2 className="text-lg font-bold text-[#1c355e] dark:text-white">Active conditions</h2>
              {conditions.active.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  No active conditions on this server for this patient.
                </p>
              ) : null}
              <RowTable columns={["Condition", "Onset", "Status"]} rows={conditionCells(conditions.active)} />
              {conditions.other.length > 0 ? (
                <>
                  <h3 className="mt-5 text-sm font-bold text-slate-700 dark:text-slate-200">Other conditions</h3>
                  <RowTable columns={["Condition", "Onset", "Status"]} rows={conditionCells(conditions.other)} />
                </>
              ) : null}
            </section>
          ) : null}

          {tab === "all" || tab === "medications" ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#111a2e]">
              <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                MedicationRequest · Active Orders
              </p>
              <h2 className="text-lg font-bold text-[#1c355e] dark:text-white">Active medications</h2>
              {medications.active.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                  No active medications on this server for this patient.
                </p>
              ) : null}
              <RowTable columns={["Medication", "Status"]} rows={medicationCells(medications.active)} />
              {medications.other.length > 0 ? (
                <>
                  <h3 className="mt-5 text-sm font-bold text-slate-700 dark:text-slate-200">Other medications</h3>
                  <RowTable columns={["Medication", "Status"]} rows={medicationCells(medications.other)} />
                </>
              ) : null}
            </section>
          ) : null}
        </>
      ) : null}

      {editing && patient ? (
        <PatientFormModal
          title="Edit patient"
          initial={formValuesFromPatient(patient)}
          existing={patient}
          onClose={() => setEditing(false)}
          onSave={async (updated) => {
            await updatePatient(updated);
            setEditing(false);
            setReload((v) => v + 1);
          }}
        />
      ) : null}
    </article>
  );
}

import { useState, type FormEvent } from "react";
import { FhirRequestError, fhirErrorMessage } from "../fhir/client";
import {
  applyPatientForm,
  patientFromForm,
  todayDateString,
  validatePatientForm,
  type PatientFormValues,
  type PatientGender,
} from "../fhir/patientForm";

const GENDERS: PatientGender[] = ["male", "female", "other", "unknown"];

type PatientFormModalProps = {
  title: string;
  initial: PatientFormValues;
  existing?: fhir4.Patient;
  onClose: () => void;
  onSave: (patient: fhir4.Patient) => Promise<void>;
};

export function PatientFormModal({ title, initial, existing, onClose, onSave }: PatientFormModalProps) {
  const [values, setValues] = useState<PatientFormValues>(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const validation = validatePatientForm(values, todayDateString());
    if (validation) {
      setError(validation);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const patient = existing ? applyPatientForm(existing, values) : patientFromForm(values);
      await onSave(patient);
    } catch (caught) {
      setError(caught instanceof FhirRequestError ? fhirErrorMessage(caught) : "Patient save failed.");
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1c355e] focus:outline-none dark:border-slate-700 dark:bg-[#0b1220] dark:text-slate-100 dark:focus:border-sky-400";

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
      <form
        onSubmit={submit}
        noValidate
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111a2e]"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <p className="text-[11px] font-bold tracking-wider text-[#eb5b25] uppercase">
              {existing ? "PUT /fhir/Patient/{id}" : "POST /fhir/Patient"}
            </p>
            <h2 className="text-lg font-bold text-[#1c355e] dark:text-white">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="rounded-lg px-2 py-1 text-sm text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Given name
            <input
              className={inputClass}
              value={values.given}
              onChange={(event) => setValues({ ...values, given: event.target.value })}
              placeholder="Optional"
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Family name <span className="text-[#eb5b25]">*</span>
            <input
              className={inputClass}
              value={values.family}
              onChange={(event) => setValues({ ...values, family: event.target.value })}
              required
            />
          </label>

          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Gender <span className="text-[#eb5b25]">*</span>
            <select
              className={inputClass}
              value={values.gender}
              onChange={(event) => setValues({ ...values, gender: event.target.value as PatientFormValues["gender"] })}
              required
            >
              <option value="">Select</option>
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {gender}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Birth date <span className="text-[#eb5b25]">*</span>
            <input
              type="date"
              className={inputClass}
              value={values.birthDate}
              onChange={(event) => setValues({ ...values, birthDate: event.target.value })}
              required
            />
          </label>
        </div>

        {error ? (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        ) : null}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-[#eb5b25] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#d94d1a] disabled:opacity-60"
            disabled={saving}
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

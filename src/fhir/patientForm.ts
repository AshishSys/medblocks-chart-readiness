export type PatientGender = "male" | "female" | "other" | "unknown";

export type PatientFormValues = {
  given: string;
  family: string;
  gender: PatientGender | "";
  birthDate: string;
};

const GENDERS: readonly PatientGender[] = ["male", "female", "other", "unknown"];

export function isPatientGender(value: string): value is PatientGender {
  return GENDERS.some((gender) => gender === value);
}

export function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function validatePatientForm(values: PatientFormValues, today: string): string | null {
  if (values.family.trim() === "") return "Family name is required.";
  if (!isPatientGender(values.gender)) return "Gender is required.";
  if (values.birthDate === "") return "Birth date is required.";
  if (!isRealDate(values.birthDate)) return "Birth date is not a real date.";
  if (values.birthDate > today) return "Birth date cannot be in the future.";
  return null;
}

export function todayDateString(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function formValuesFromPatient(patient: fhir4.Patient): PatientFormValues {
  const name = patient.name?.[0];
  const gender = patient.gender && isPatientGender(patient.gender) ? patient.gender : "";
  return {
    given: name?.given?.filter(Boolean).join(" ") ?? "",
    family: name?.family ?? "",
    gender,
    birthDate: patient.birthDate ?? "",
  };
}

export function patientFromForm(values: PatientFormValues): fhir4.Patient {
  return applyPatientForm({ resourceType: "Patient" }, values);
}

export function applyPatientForm(existing: fhir4.Patient, values: PatientFormValues): fhir4.Patient {
  if (!isPatientGender(values.gender)) {
    throw new Error("Gender is required.");
  }
  const given = values.given.trim();
  const name: fhir4.HumanName = { family: values.family.trim() };
  if (given !== "") name.given = [given];
  return {
    ...existing,
    resourceType: "Patient",
    name: [name, ...(existing.name?.slice(1) ?? [])],
    gender: values.gender,
    birthDate: values.birthDate,
  };
}

export function patientDisplayName(patient: fhir4.Patient): string {
  const name = patient.name?.[0];
  if (!name) return "Name not recorded";
  const given = name.given?.filter(Boolean).join(" ") ?? "";
  const family = name.family ?? "";
  const text = `${given} ${family}`.trim();
  return text || "Name not recorded";
}

export function patientFamilyName(patient: fhir4.Patient): string {
  return (patient.name?.[0]?.family ?? "").trim().toLowerCase();
}

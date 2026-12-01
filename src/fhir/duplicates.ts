import { patientFamilyName } from "./patientForm";

export function isPossibleDuplicate(patients: readonly fhir4.Patient[], current: fhir4.Patient): boolean {
  const family = patientFamilyName(current);
  const birthDate = current.birthDate ?? "";
  if (family === "" || birthDate === "" || !current.id) return false;
  return patients.some(
    (other) => other.id !== current.id && patientFamilyName(other) === family && other.birthDate === birthDate,
  );
}

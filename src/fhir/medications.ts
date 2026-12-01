export type MedicationRow = {
  name: string;
  status: string;
};

export function medicationSearchPath(patientId: string): string {
  return `/fhir/MedicationRequest?patient=${encodeURIComponent(patientId)}&_count=200`;
}

export function medicationConceptName(request: fhir4.MedicationRequest): string | null {
  const concept = request.medicationCodeableConcept;
  const text = concept?.text ?? concept?.coding?.find((coding) => coding.display)?.display;
  return text && text.trim() !== "" ? text : null;
}

export function medicationReferenceId(request: fhir4.MedicationRequest): string | null {
  const reference = request.medicationReference?.reference;
  if (!reference) return null;
  const match = /Medication\/([^/]+)$/.exec(reference);
  return match?.[1] ?? null;
}

export function medicationResourceName(medication: fhir4.Medication): string {
  return medication.code?.text ?? medication.code?.coding?.find((coding) => coding.display)?.display ?? "Medication name not recorded";
}

export function medicationRequestsFromBundle(bundle: fhir4.Bundle): fhir4.MedicationRequest[] {
  const requests: fhir4.MedicationRequest[] = [];
  for (const entry of bundle.entry ?? []) {
    const resource = entry.resource;
    if (resource?.resourceType === "MedicationRequest") requests.push(resource as fhir4.MedicationRequest);
  }
  return requests;
}

export function splitMedicationRows(rows: MedicationRow[]): { active: MedicationRow[]; other: MedicationRow[] } {
  const active: MedicationRow[] = [];
  const other: MedicationRow[] = [];
  for (const row of rows) {
    if (row.status === "active") active.push(row);
    else other.push(row);
  }
  return { active, other };
}

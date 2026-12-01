export type ReadinessRow = {
  label: string;
  pass: boolean;
  detail: string;
};

export function buildReadiness(input: {
  patient: fhir4.Patient;
  vitalCount: number;
  activeConditionCount: number;
  activeMedicationCount: number;
  duplicate: boolean;
}): ReadinessRow[] {
  const name = input.patient.name?.[0];
  const demographics = Boolean(name?.family?.trim()) && Boolean(input.patient.gender) && Boolean(input.patient.birthDate);
  return [
    {
      label: "Demographics",
      pass: demographics,
      detail: demographics ? "Name, gender, and birth date are present." : "Family name, gender, or birth date is missing.",
    },
    {
      label: "Vital signs",
      pass: input.vitalCount > 0,
      detail: input.vitalCount > 0 ? "At least one vital sign matched a LOINC code." : "No vital signs on this server for this patient.",
    },
    {
      label: "Active conditions",
      pass: input.activeConditionCount > 0,
      detail:
        input.activeConditionCount > 0
          ? "At least one condition is active."
          : "No active conditions on this server for this patient.",
    },
    {
      label: "Active medications",
      pass: input.activeMedicationCount > 0,
      detail:
        input.activeMedicationCount > 0
          ? "At least one medication request is active."
          : "No active medications on this server for this patient.",
    },
    {
      label: "Possible duplicate",
      pass: !input.duplicate,
      detail: input.duplicate
        ? "Another patient on this server has this family name and birth date."
        : "No other patient shares this family name and birth date.",
    },
  ];
}

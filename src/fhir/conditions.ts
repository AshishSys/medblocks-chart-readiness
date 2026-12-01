export type ConditionRow = {
  name: string;
  onset: string;
  status: string;
};

export function conditionSearchPath(patientId: string): string {
  return `/fhir/Condition?patient=${encodeURIComponent(patientId)}&_count=200`;
}

function conditionStatus(condition: fhir4.Condition): string {
  return condition.clinicalStatus?.coding?.find((coding) => coding.code)?.code ?? "not-recorded";
}

function conditionName(condition: fhir4.Condition): string {
  return condition.code?.text ?? condition.code?.coding?.find((coding) => coding.display)?.display ?? "Condition name not recorded";
}

function onsetDate(condition: fhir4.Condition): string {
  const value = condition.onsetDateTime;
  if (!value) return "";
  return value.slice(0, 10);
}

export function conditionRow(condition: fhir4.Condition): ConditionRow {
  return {
    name: conditionName(condition),
    onset: onsetDate(condition),
    status: conditionStatus(condition),
  };
}

export function splitConditions(conditions: fhir4.Condition[]): { active: ConditionRow[]; other: ConditionRow[] } {
  const active: ConditionRow[] = [];
  const other: ConditionRow[] = [];
  for (const condition of conditions) {
    const row = conditionRow(condition);
    if (row.status === "active") active.push(row);
    else other.push(row);
  }
  return { active, other };
}

export function conditionsFromBundle(bundle: fhir4.Bundle): fhir4.Condition[] {
  const conditions: fhir4.Condition[] = [];
  for (const entry of bundle.entry ?? []) {
    const resource = entry.resource;
    if (resource?.resourceType === "Condition") conditions.push(resource as fhir4.Condition);
  }
  return conditions;
}

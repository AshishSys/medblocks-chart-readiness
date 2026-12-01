export const VITAL_CODES = [
  "8867-4",
  "8310-5",
  "9279-1",
  "59408-5",
  "8302-2",
  "29463-7",
  "39156-5",
  "55284-4",
  "8480-6",
  "8462-4",
] as const;

const LABELS: Record<string, string> = {
  "8867-4": "Heart rate",
  "8310-5": "Temperature",
  "9279-1": "Respiratory rate",
  "59408-5": "Oxygen saturation",
  "8302-2": "Height",
  "29463-7": "Weight",
  "39156-5": "BMI",
  "55284-4": "Blood pressure",
  "8480-6": "Systolic blood pressure",
  "8462-4": "Diastolic blood pressure",
};

export type VitalReading = {
  label: string;
  value: number;
  unit: string;
  date: string;
};

export function vitalsSearchPath(patientId: string): string {
  return `/fhir/Observation?subject=Patient/${encodeURIComponent(patientId)}&code=${VITAL_CODES.join(",")}&_count=500&_sort=date`;
}

function codingCodes(concept: fhir4.CodeableConcept | undefined): string[] {
  return (concept?.coding ?? []).flatMap((coding) => (coding.code ? [coding.code] : []));
}

function observationDate(observation: fhir4.Observation): string {
  return observation.effectiveDateTime ?? observation.issued ?? "";
}

function quantityReading(code: string, quantity: fhir4.Quantity | undefined, date: string): VitalReading | null {
  if (quantity?.value === undefined) return null;
  const label = LABELS[code];
  if (!label || code === "55284-4") return null;
  return { label, value: quantity.value, unit: quantity.unit ?? "", date };
}

export function readingsFromObservation(observation: fhir4.Observation): VitalReading[] {
  const date = observationDate(observation);
  const codes = codingCodes(observation.code);
  const readings: VitalReading[] = [];

  if (codes.includes("55284-4")) {
    for (const component of observation.component ?? []) {
      const componentCode = codingCodes(component.code).find((code) => code === "8480-6" || code === "8462-4");
      if (!componentCode) continue;
      const reading = quantityReading(componentCode, component.valueQuantity, date);
      if (reading) readings.push(reading);
    }
  }

  for (const code of codes) {
    const reading = quantityReading(code, observation.valueQuantity, date);
    if (reading) readings.push(reading);
  }

  return readings;
}

export function readingsFromBundle(bundle: fhir4.Bundle): VitalReading[] {
  const readings: VitalReading[] = [];
  for (const entry of bundle.entry ?? []) {
    const resource = entry.resource;
    if (resource?.resourceType !== "Observation") continue;
    readings.push(...readingsFromObservation(resource as fhir4.Observation));
  }
  return readings.sort((a, b) => a.date.localeCompare(b.date));
}

export type VitalChartSeries = {
  name: string;
  points: VitalReading[];
};

export type VitalChartGroup = {
  label: string;
  unit: string;
  series: VitalChartSeries[];
};

export function groupChartPanels(readings: VitalReading[]): VitalChartGroup[] {
  const systolic = readings.filter((r) => r.label === "Systolic blood pressure");
  const diastolic = readings.filter((r) => r.label === "Diastolic blood pressure");

  const singles = [
    "Heart rate",
    "Temperature",
    "Respiratory rate",
    "Oxygen saturation",
    "Height",
    "Weight",
    "BMI",
  ]
    .map((label): VitalChartGroup | null => {
      const points = readings.filter((reading) => reading.label === label);
      if (points.length === 0) return null;
      return {
        label,
        unit: points[points.length - 1]?.unit ?? "",
        series: [{ name: label, points }],
      };
    })
    .filter((group): group is VitalChartGroup => group !== null);

  if (systolic.length > 0 || diastolic.length > 0) {
    const bpSeries: VitalChartSeries[] = [];
    if (systolic.length > 0) bpSeries.push({ name: "Systolic", points: systolic });
    if (diastolic.length > 0) bpSeries.push({ name: "Diastolic", points: diastolic });
    const unit = systolic[systolic.length - 1]?.unit || diastolic[diastolic.length - 1]?.unit || "mmHg";
    singles.push({ label: "Blood pressure", unit, series: bpSeries });
  }

  return singles;
}

export function groupReadings(readings: VitalReading[]): { label: string; points: VitalReading[] }[] {
  const order = [
    "Heart rate",
    "Temperature",
    "Respiratory rate",
    "Oxygen saturation",
    "Height",
    "Weight",
    "BMI",
    "Systolic blood pressure",
    "Diastolic blood pressure",
  ];
  return order
    .map((label) => ({ label, points: readings.filter((reading) => reading.label === label) }))
    .filter((group) => group.points.length > 0);
}

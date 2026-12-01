import { describe, expect, test } from "bun:test";
import { FhirRequestError, fhirErrorMessage } from "./client";
import { splitConditions } from "./conditions";
import { isPossibleDuplicate } from "./duplicates";
import { medicationConceptName, medicationReferenceId, splitMedicationRows } from "./medications";
import { applyPatientForm, validatePatientForm } from "./patientForm";
import { rewriteBundleUrls } from "./proxy";
import { buildReadiness } from "./readiness";
import { groupChartPanels, readingsFromObservation } from "./vitals";

test("rejects a future birth date and an empty family name", () => {
  expect(validatePatientForm({ given: "", family: " ", gender: "male", birthDate: "1990-01-15" }, "2026-11-26")).toBe(
    "Family name is required.",
  );
  expect(validatePatientForm({ given: "Ada", family: "Lovelace", gender: "female", birthDate: "2026-12-01" }, "2026-11-26")).toBe(
    "Birth date cannot be in the future.",
  );
  expect(validatePatientForm({ given: "Ada", family: "Lovelace", gender: "female", birthDate: "1990-01-15" }, "2026-11-26")).toBeNull();
});

test("edit keeps identifiers that the form does not show", () => {
  const existing: fhir4.Patient = {
    resourceType: "Patient",
    id: "abc",
    identifier: [{ system: "urn:example", value: "hidden" }],
    name: [{ family: "Old" }],
    gender: "unknown",
    birthDate: "1980-01-01",
  };
  const next = applyPatientForm(existing, { given: "Ada", family: "Lovelace", gender: "female", birthDate: "1990-01-15" });
  expect(next.id).toBe("abc");
  expect(next.identifier?.[0]?.value).toBe("hidden");
  expect(next.name?.[0]?.family).toBe("Lovelace");
});

test("blood pressure panel becomes two readings", () => {
  const readings = readingsFromObservation({
    resourceType: "Observation",
    status: "final",
    code: { coding: [{ code: "55284-4" }] },
    effectiveDateTime: "2026-01-02",
    component: [
      { code: { coding: [{ code: "8480-6" }] }, valueQuantity: { value: 120, unit: "mmHg" } },
      { code: { coding: [{ code: "8462-4" }] }, valueQuantity: { value: 80, unit: "mmHg" } },
    ],
  });
  expect(readings.map((reading) => reading.label)).toEqual(["Systolic blood pressure", "Diastolic blood pressure"]);
});

test("duplicate means another patient with the same family name and birth date", () => {
  const current: fhir4.Patient = { resourceType: "Patient", id: "1", name: [{ family: "Smith" }], birthDate: "1990-01-15" };
  const other: fhir4.Patient = { resourceType: "Patient", id: "2", name: [{ family: "smith" }], birthDate: "1990-01-15" };
  expect(isPossibleDuplicate([current, other], current)).toBe(true);
  expect(isPossibleDuplicate([current], current)).toBe(false);
});

test("readiness is missing when the chart searches are empty", () => {
  const rows = buildReadiness({
    patient: { resourceType: "Patient", name: [{ family: "Smith" }], gender: "female", birthDate: "1990-01-15" },
    vitalCount: 0,
    activeConditionCount: 0,
    activeMedicationCount: 0,
    duplicate: false,
  });
  expect(rows.find((row) => row.label === "Vital signs")?.pass).toBe(false);
  expect(rows.find((row) => row.label === "Demographics")?.pass).toBe(true);
  expect(rows.find((row) => row.label === "Possible duplicate")?.pass).toBe(true);
});

describe("proxy", () => {
  test("rewrites bundle links onto the local proxy and leaves the name alone", () => {
    const body = JSON.stringify({
      resourceType: "Bundle",
      link: [{ relation: "next", url: "https://fhir.example/Patient?_page=2" }],
      entry: [{ fullUrl: "https://fhir.example/Patient/1", resource: { resourceType: "Patient", name: [{ family: "https://fhir.example" }] } }],
    });
    const rewritten = JSON.parse(rewriteBundleUrls(body, "https://fhir.example"));
    expect(rewritten.link[0].url).toBe("/fhir/Patient?_page=2");
    expect(rewritten.entry[0].fullUrl).toBe("/fhir/Patient/1");
    expect(rewritten.entry[0].resource.name[0].family).toBe("https://fhir.example");
  });

  test("rewrites links when the server host differs from the configured base", () => {
    const body = JSON.stringify({
      resourceType: "Bundle",
      link: [{ relation: "self", url: "https://internal.example/fhir/tenant/Patient" }],
      entry: [{ fullUrl: "https://internal.example/fhir/tenant/Patient/1", resource: { resourceType: "Patient", name: [{ family: "Kept" }] } }],
    });
    const rewritten = JSON.parse(rewriteBundleUrls(body, "https://public.example/fhir/tenant"));
    expect(rewritten.link[0].url).toBe("/fhir/Patient");
    expect(rewritten.entry[0].fullUrl).toBe("/fhir/Patient/1");
    expect(rewritten.entry[0].resource.name[0].family).toBe("Kept");
  });
});

test("blood pressure panel groups systolic and diastolic into one two-series chart", () => {
  const readings = readingsFromObservation({
    resourceType: "Observation",
    status: "final",
    code: { coding: [{ code: "55284-4" }] },
    effectiveDateTime: "2026-01-02",
    component: [
      { code: { coding: [{ code: "8480-6" }] }, valueQuantity: { value: 120, unit: "mmHg" } },
      { code: { coding: [{ code: "8462-4" }] }, valueQuantity: { value: 80, unit: "mmHg" } },
    ],
  });
  const panels = groupChartPanels(readings);
  expect(panels).toHaveLength(1);
  expect(panels[0]?.label).toBe("Blood pressure");
  expect(panels[0]?.series.map((s) => s.name)).toEqual(["Systolic", "Diastolic"]);
});

test("splits active and other conditions and medications", () => {
  const condSplit = splitConditions([
    {
      resourceType: "Condition",
      subject: { reference: "Patient/1" },
      clinicalStatus: { coding: [{ code: "active" }] },
      code: { text: "Hypertension" },
      onsetDateTime: "2024-03-01T10:00:00Z",
    },
    {
      resourceType: "Condition",
      subject: { reference: "Patient/1" },
      clinicalStatus: { coding: [{ code: "resolved" }] },
      code: { coding: [{ display: "Sprain" }] },
    },
  ]);
  expect(condSplit.active).toEqual([{ name: "Hypertension", onset: "2024-03-01", status: "active" }]);
  expect(condSplit.other).toEqual([{ name: "Sprain", onset: "", status: "resolved" }]);

  const medSplit = splitMedicationRows([
    { name: "Lisinopril", status: "active" },
    { name: "Amoxicillin", status: "completed" },
  ]);
  expect(medSplit.active).toHaveLength(1);
  expect(medSplit.other).toHaveLength(1);
  expect(
    medicationConceptName({
      resourceType: "MedicationRequest",
      status: "active",
      intent: "order",
      subject: { reference: "Patient/1" },
      medicationCodeableConcept: { coding: [{ display: "Metformin" }] },
    }),
  ).toBe("Metformin");
  expect(
    medicationReferenceId({
      resourceType: "MedicationRequest",
      status: "active",
      intent: "order",
      subject: { reference: "Patient/1" },
      medicationReference: { reference: "Medication/med-42" },
    }),
  ).toBe("med-42");
});

test("maps FHIR errors to safe user-facing messages", () => {
  expect(fhirErrorMessage(new FhirRequestError(401))).toBe("The FHIR server rejected the token.");
  expect(fhirErrorMessage(new FhirRequestError(403))).toBe("The FHIR server rejected the token.");
  expect(fhirErrorMessage(new FhirRequestError(400))).toBe("The FHIR request failed (400).");
  expect(fhirErrorMessage(new Error("boom"))).toBe("The FHIR server could not be reached.");
});

# Chart Readiness

Practitioner patient app for the Medblocks FHIR challenge. It lists, searches, creates, and edits patients on your Medblocks FHIR server, then opens a chart of vitals, active conditions, and active medications with a readiness line.

**Live HTTPS URL:** https://chart-readiness-179023025964.us-central1.run.app

The step-by-step build notes are in `chart-readiness-implementation-guide.md`.

## In scope

| Item | Source of truth |
|---|---|
| Patient list, name search, create, edit | Medblocks lessons 12, 22, 31 |
| Demographics, vitals, conditions, medications | Medblocks lessons 12, 23, 24, 32 |
| Token stays on the server | Lesson 31 proxy, lesson 33 Cloud Run env vars |
| Public HTTPS URL | Lesson 33, Docker and Cloud Run |
| Sample patients (and any created in the app) | Lesson 13 |

## Out of scope

| Item | Reason |
|---|---|
| Personal EHR connect (lesson 14) | Optional. A public Cloud Run URL must not serve personal clinical records. |
| Coverage, ExplanationOfBenefit, claims | Not part of the challenge lessons for this server. |
| Abacus or any other FHIR host | This submission has one server: Medblocks. |
| `Patient/$everything` | Returns a wide bundle in one call. The course teaches specific searches. |
| Care-gap rules (HbA1c overdue, hypertension trend) | Beyond the 15-day challenge scope. |
| Population data-quality metrics | Separate product scope. |

## Run locally

1. Copy `.env.example` to `.env`.
2. Paste `FHIR_BASE_URL` and `FHIR_TOKEN` from Medblocks Settings → Platform → Export → FHIR server.
3. `bun dev`
4. Open http://localhost:3000

The browser calls `/fhir/...`. The Bun server adds the bearer token. Do not commit `.env`.

## Check

```bash
bun test
bun check
```

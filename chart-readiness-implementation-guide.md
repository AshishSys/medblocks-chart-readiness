# Chart Readiness — Implementation Guide

Practitioner patient app for the Medblocks 15-day FHIR challenge.

**Go-ahead:** Yes. Build it against the Medblocks FHIR server only.

**Server:** the internal FHIR server from the Medblocks platform Export screen (base URL + bearer token), after **Load sample patients**.

**Stack the course already uses:** Bun 1.3+, React, TypeScript, Tailwind CSS, a server proxy, Docker, Google Cloud Run.

**Submission deadline context:** demo day is 3 December 2026. This guide is written so the work fits the days before that date.

This document is the build procedure. Each step has five parts:

- **What** — the outcome of the step
- **Why** — the challenge requirement or failure it exists to prevent
- **How** — the actions, in order
- **Where** — the file, screen, or system
- **Learning objective** — the skill you should be able to explain after the step

Do the steps in order. Do not start the chart page before create, edit, and search work against the Medblocks server.

---

## 1. What you are building

A clinician opens one patient on your Medblocks FHIR server and sees:

1. Name, gender, and birth date
2. Vital signs over time, and a table of the same readings
3. Active conditions
4. Active medications
5. A readiness line: which of those sections came back with data, and whether another patient on this server shares the family name and birth date

Week 1 of the challenge is the roster (list, search, create, edit). Week 2 is the chart. The readiness line is the part that makes this submission different. It is computed from responses the course already fetches. It does not call a different server and it does not call `Patient/$everything`.

### In scope

| Item | Source of truth |
|---|---|
| Patient list, name search, create, edit | Medblocks lessons 12, 22, 31 |
| Demographics, vitals, conditions, medications | Medblocks lessons 12, 23, 24, 32 |
| Token stays on the server | Lesson 31 proxy, lesson 33 Cloud Run env vars |
| Public HTTPS URL | Lesson 33, Docker and Cloud Run |
| Sample patients (10, plus any you create) | Lesson 13 |

### Out of scope for this submission

| Item | Reason |
|---|---|
| Personal EHR connect (lesson 14) | Optional. A public Cloud Run URL must not serve personal clinical records. |
| Coverage, ExplanationOfBenefit, claims | Not part of the challenge lessons for this server. |
| Abacus or any other FHIR host | This submission has one server: Medblocks. |
| `Patient/$everything` | Returns a wide bundle in one call. The course teaches specific searches. An unscoped `$everything` is also a known security gap. |
| Care-gap rules (HbA1c overdue, hypertension trend) | Useful later. They are not required, and they need extra code systems beyond the 15-day app. |
| Population data-quality metrics | That is a different product (for example CumulusQ). |

---

## 2. Rules for every step

**What.** Constraints that apply while you build.

**Why.** The app displays patient-shaped data, even when the rows are synthetic sample patients. Logs, git, and the browser bundle are the places this project can leak that data or the server token.

**How.**

1. Put `FHIR_BASE_URL` and `FHIR_TOKEN` only in `.env` locally and in the Cloud Run environment screen. Never commit them. Never paste them into Slack, the demo video description, or a screenshot of `.env`.
2. The browser calls your app at `/fhir/...`. Only the Bun server adds `Authorization: Bearer`.
3. Do not `console.log` request bodies, response bodies, names, birth dates, identifiers, or tokens. Log the HTTP method, the resource type, and the status code.
4. Do not display raw identifier values. Readiness may count identifiers. It does not print them.
5. Show an error as a short sentence ("Patient save failed"). Do not render an `OperationOutcome` that contains the submitted name or birth date.
6. Use the sample patients loaded in lesson 13 for the demo and the public URL.

**Where.** `.env`, `.gitignore`, `.dockerignore`, the proxy, and every `catch` block.

**Learning objective.** You can point to the one place the bearer token lives, and you can say what the UI is allowed to show when a call fails.

---

## 3. Suggested schedule

| Day | Steps | You can demo |
|---|---|---|
| 26 Nov | 1–6 | Postman returns patients. Local app starts. Proxy is the only caller of Medblocks. |
| 27 Nov | 7–10 | List, search, create, edit |
| 28 Nov | 11–12 | Chart header and vital signs |
| 29 Nov | 13–14 | Active conditions and active medications |
| 30 Nov | 15–17 | Readiness line, duplicate flag, safe errors |
| 1 Dec | 18–19 | Docker locally, then Cloud Run HTTPS URL |
| 2–3 Dec | 20 | Five-minute video, form, Slack |

---

## Step 1 — Lock the scope before writing UI

**What.** A one-page checklist of screens and FHIR calls you will implement, and the calls you will not.

**Why.** The listing page looks similar across submissions. The detail page is where reviewers tell apps apart. Writing extra resources (Coverage, bulk export, `$everything`) spends the days before 3 December on work the Medblocks lessons do not ask for.

**How.**

1. Copy the "In scope" and "Out of scope" tables from section 1 into the top of your README when you create the repo.
2. Treat a feature as in scope only if a Medblocks challenge lesson shows that call against this server.
3. Readiness is in scope because it reads those same responses. It is not a new endpoint.

**Where.** This guide, section 1. Later, `README.md` in the repo root.

**Learning objective.** You can separate a challenge requirement from a later idea, and you can name the four resource types this app uses: `Patient`, `Observation`, `Condition`, `MedicationRequest` (plus `Medication` only when a request points at one).

---

## Step 2 — Install the tools the coding track uses

**What.** A machine that can run the IDE track and the deploy track.

**Why.** Lesson 31 builds with Bun, React, TypeScript, and Tailwind. Lesson 33 ships that same app with Docker and Cloud Run. Installing something else (a separate Java FHIR server, a second frontend framework) is time you do not have.

**How.**

1. Install Bun 1.3 or newer. Check with `bun --version`.
2. Install Docker Desktop and confirm `docker build` runs.
3. Install the Postman app or use the Postman web app. Lesson 13 uses it to prove the token works.
4. Use Cursor, as lesson 31 does.
5. Create a Google Cloud project you are allowed to bill. Cloud Run with minimum instances set to 0 stays on the free tier for a low-traffic demo. You still need a Google account with billing enabled so Cloud Run can create the service.

**Where.** Your laptop. Google Cloud console. No project files yet.

**Learning objective.** You can say which tool owns each job: Bun runs the app, Postman proves the FHIR server, Docker freezes the app, Cloud Run serves HTTPS.

---

## Step 3 — Create the Medblocks FHIR server and load sample patients

**What.** A personal FHIR base URL that already contains about 10 synthetic patients.

**Why.** Lesson 13 is the only supported way to get the server for this challenge. An empty server makes every later screen look broken. A different FHIR host (public HAPI, Abacus, a local HAPI container) is not the server reviewers will associate with your submission, and it is outside the go-ahead.

**How.**

1. Open `https://challenge.app.medblocks.com` and create an account with the same email you used for the challenge.
2. Verify the email.
3. Set an organisation name. Your own name is enough.
4. Click **Load sample patients**. Wait until the action finishes. The lesson states the server is empty until you do this.
5. Stop here if the load fails. Do not invent patients by hand yet. Create-from-the-app is step 9, after the proxy works.

**Where.** Medblocks platform, in the browser. Not in this git repo.

**Learning objective.** You can explain that a FHIR server is a host of resources, and that "no patients" is a data state, not a bug in React.

---

## Step 4 — Copy the base URL and token, then prove `GET /Patient`

**What.** Two secret values, and one successful Patient search in Postman.

**Why.** Every later bug is faster to diagnose if you know the server itself returns patients. Lesson 13 says the check is Postman: base URL + `/Patient`, auth type Bearer Token.

**How.**

1. In the Medblocks platform, open **Settings** (bottom left) → **Platform** → **Export** → **FHIR server**.
2. Leave the default, which is the internal FHIR server for your account.
3. Copy the base URL and the bearer token into a password manager or a local note that is not the git repo.
4. In Postman, create a request:
   - Method: `GET`
   - URL: `{base URL}/Patient`
   - Authorization: Bearer Token, paste the token
   - Header: `Accept: application/fhir+json`
5. Send. You want HTTP 200 and a Bundle whose `resourceType` is `Bundle` and whose `entry` array contains `Patient` resources.
6. Confirm one entry has `name`, `gender`, and `birthDate`. Those three fields are the week-1 columns.
7. Do not save the response body into the repo, a ticket, or this guide.

**Where.** Medblocks Export screen. Postman. Nowhere in git.

**Learning objective.** You can read a searchset Bundle: `entry[].resource` is the Patient, and `total` is the match count. An empty `entry` with HTTP 200 means the search succeeded and found nothing.

---

## Step 5 — Create the app the IDE lesson starts from

**What.** A Bun + React + TypeScript + Tailwind app that serves a page on port 3000.

**Why.** Lesson 31 is written for this setup. The patient list in that lesson stays small (about 100 lines) because the template already has React and Tailwind.

**How.**

1. In the project root, run `bun init`.
2. When prompted, select React and Tailwind CSS.
3. Run `bun dev`.
4. Open `http://localhost:3000` and confirm the template page loads.
5. Stop the server before the next step so you can add files cleanly.

If `bun init` places the server entry somewhere other than `index.ts`, use that file. The lesson calls the server entry `index.ts`. The steps below use that name.

**Where.** `/Users/ashishsingh/Projects/Medblocks-fhir-challenge/`

Expected layout after later steps:

```text
index.ts                 server, static files, /fhir proxy
src/                     React UI
.env                     secrets, not committed
.gitignore
.dockerignore
Dockerfile
package.json
```

**Learning objective.** You can start the app the lesson uses, and you know the dev URL (`localhost:3000`) is not the FHIR server URL.

---

## Step 6 — Keep secrets out of git

**What.** `.env` exists on disk, and git cannot see it.

**Why.** The bearer token is a secret for your Medblocks server. Cloud Run will get the same values as environment variables (lesson 33). The image and the repository must not contain them.

**How.**

1. Create `.env` in the project root:

```bash
FHIR_BASE_URL=https://your-server.example
FHIR_TOKEN=paste-the-token-here
PORT=3000
```

Use the real base URL and token from step 4. No quotes unless the value itself contains a space. No trailing slash on the base URL.

2. Create `.gitignore`:

```gitignore
.env
.env.*
node_modules
dist
*.log
```

3. Create `.dockerignore` with the same `.env` lines plus `node_modules`. Docker must not copy `.env` into the image. Lesson 33 injects env vars at `docker run` and again in the Cloud Run UI.

4. Run `git status` and confirm `.env` is not listed as a file to commit.

**Where.** Project root: `.env`, `.gitignore`, `.dockerignore`.

**Learning objective.** You can explain the difference between a secret in the environment and a secret baked into source or an image.

---

## Step 7 — Add the FHIR proxy

**What.** The browser calls `/fhir/Patient`. The Bun server calls `{FHIR_BASE_URL}/Patient` and attaches the bearer token.

**Why.** Lesson 31 exists so the token never ships to the browser. A public Cloud Run site would expose the token to anyone who opens devtools if the React code sent `Authorization` itself.

**How.**

1. At process start, read `FHIR_BASE_URL` and `FHIR_TOKEN`. If either is missing, throw and refuse to listen. A missing secret must fail immediately, not return an empty patient list.
2. Listen on `process.env.PORT`. Use 3000 in local `.env`. The Docker and Cloud Run steps set 8080.
3. For any request whose path starts with `/fhir/`:
   - Strip the `/fhir` prefix.
   - Build the target URL from `FHIR_BASE_URL` + remaining path + query string.
   - Forward the method and, for `POST` and `PUT`, the raw body.
   - Set `Authorization: Bearer ${FHIR_TOKEN}`.
   - Set `Accept: application/fhir+json`.
   - Set `Content-Type: application/fhir+json` on writes.
   - Return the status and body from Medblocks to the browser.
4. Do not log the target URL if you appended a token (you should not append the token to the URL). Do not log the body.
5. If Medblocks rejects the media type, switch `Content-Type` to `application/json`. That is the fix lesson 31 calls out. Keep `Accept: application/fhir+json`.
6. All other requests serve the React app, which is what `bun dev` already did.

Sketch of the proxy branch:

```ts
const base = process.env.FHIR_BASE_URL;
const token = process.env.FHIR_TOKEN;
if (!base || !token) {
  throw new Error("FHIR_BASE_URL and FHIR_TOKEN are required");
}

const incoming = new URL(request.url);
if (incoming.pathname.startsWith("/fhir/")) {
  const target = new URL(incoming.pathname.slice("/fhir".length) + incoming.search, base);
  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";
  const upstream = await fetch(target, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/fhir+json",
      ...(hasBody ? { "Content-Type": "application/fhir+json" } : {}),
    },
    body: hasBody ? request.body : undefined,
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/fhir+json" },
  });
}
```

7. Restart `bun dev`.
8. In the browser, open `http://localhost:3000/fhir/Patient` while logged into nothing. You should see the same Bundle as Postman. The page source of the React app must not contain the token. Search the built JavaScript later, in step 18, as well.

**Where.** `index.ts`.

**Learning objective.** You can trace one patient list load from the browser path `/fhir/Patient` to the Medblocks path `/Patient`, and you can say where the bearer token is added.

---

## Step 8 — Use FHIR type definitions

**What.** Patient and Bundle values are typed as `fhir4.Patient` and `fhir4.Bundle`.

**Why.** Lesson 31 tells you to use `@types/fhir` instead of hand-written types. The fields you need (`name`, `gender`, `birthDate`, `entry`, `clinicalStatus`, `medicationCodeableConcept`) are easy to misspell, and a misspelling becomes an empty column.

**How.**

1. Add the types package: `bun add -d @types/fhir`.
2. In the files that read responses, import the types you need from `fhir4` (the package exposes the R4 namespace used by the lesson).
3. Write one function, `patientsFromBundle(bundle: fhir4.Bundle): fhir4.Patient[]`, that returns `entry` resources whose `resourceType` is `Patient`. Ignore entries that are missing.
4. Use that function for the list, the duplicate check, and nowhere else. Conditions, observations, and medication requests get the same treatment in their own functions later.

**Where.** `package.json`, `src/fhir/bundle.ts` (or the equivalent folder you prefer). One module for bundle unwrapping keeps the pages thin.

**Learning objective.** You can explain cardinality: `name` is an array, `given` is an array, and a missing `entry` is an empty search, not an exception.

---

## Step 9 — Build the patient list

**What.** A table of every patient: family and given name, gender, birth date.

**Why.** This is the first week-1 requirement in lesson 12. Reviewers expect this page. It also becomes the data for the duplicate check in step 16, so the list must load the full Patient resources, not only three display strings.

**How.**

1. On load, `fetch("/fhir/Patient")`.
2. If the Bundle has a `link` with `relation: "next"`, request that path through the proxy as well, until there is no next link. Ten sample patients usually fit one page. Following `next` matters after you create more.
3. Render one row per patient. Display name as given names plus family. If `name` is missing, show a dash, not the raw JSON.
4. Format `birthDate` as the date string the server sent (`YYYY-MM-DD`). Do not pass it through a timezone conversion. A date-only value shifted to the previous day is a classic UI bug.
5. Make the row clickable later (step 11). For this step, the table is enough.
6. Watch the network tab. You want `GET /fhir/Patient` and status 200. You do not want a request whose host is the Medblocks host. That would mean the browser skipped the proxy.

**Where.** `src/pages/PatientList.tsx` (name it to match your router). The lesson allows a hand-written navigation function. You do not need a router package.

**Learning objective.** You can list the three Patient fields the challenge requires and show them from a Bundle without logging the Bundle.

---

## Step 10 — Search by name

**What.** A search box that calls `GET /fhir/Patient?name={term}`.

**Why.** Lesson 12 requires search by name. Lesson 22 shows the server does the match. Filtering only in the browser hides whether you understand the search parameter.

**How.**

1. Add a text input above the table.
2. Wait 250 ms after the last keystroke before fetching. Lesson 31 calls this out so you do not send a request per character.
3. If the box is empty, call `GET /fhir/Patient` again (the full list).
4. If it has text, call `GET /fhir/Patient?name=` plus the encoded term.
5. Replace the table with the new Bundle. Use the same row renderer as step 9.
6. In the network tab, confirm the query string is `name=` and the status is 200. An empty table with status 200 is a real "no match", not a crash.

**Where.** The patient list page. Debounce can live in a 10-line helper next to the page.

**Learning objective.** You can explain FHIR string search: `name` matches the name fields, the server returns a Bundle, and an empty Bundle is success with zero rows.

---

## Step 11 — Validate and create a patient

**What.** A form that `POST`s a Patient and then shows the new row.

**Why.** Lesson 12 requires create, with validation. The examples in the lesson are: birth date cannot be in the future, and gender comes from a fixed set. Lesson 22 shows the body and the 201 response that contains the server-assigned `id`.

**How.**

1. Fields: given name (optional), family name (required), gender (required), birth date (required).
2. Gender options, and the only values you submit: `male`, `female`, `other`, `unknown`. This is the FHIR administrative-gender value set. Do not offer free text.
3. Birth date is a date input. Before submit, reject it when the `YYYY-MM-DD` string is greater than today's date in the local calendar, or when it is not a real date. Compare date strings. Do not compare instants.
4. Family name must be non-empty after trim.
5. On valid submit, `POST /fhir/Patient` with:

```json
{
  "resourceType": "Patient",
  "name": [{ "given": ["John"], "family": "Smith" }],
  "gender": "male",
  "birthDate": "1990-01-15"
}
```

That body is the synthetic example from lesson 22. Omit `given` if the user left it blank. Always send `family`.

6. Require HTTP 201. Read `id` from the response. Then reload the list with `GET /fhir/Patient`.
7. On 400, show "Patient save failed". Do not print the response body in the UI or the console. The body may echo the name and birth date inside an `OperationOutcome`.

**Where.** A modal on the list page, as lesson 31 describes. Submit handler in that component. Validation in a pure function you can read without React, for example `src/fhir/patientForm.ts`.

**Learning objective.** You can state that create is `POST /Patient`, that the server assigns `id`, and that gender and birth date are validated before the request so the server is not your only check.

---

## Step 12 — Edit a patient without wiping fields you do not show

**What.** The same form, loaded from `GET /Patient/{id}`, saved with `PUT /Patient/{id}`.

**Why.** Lesson 12 requires edit. Lesson 22 shows that `PUT` sends the resource, including `id`, and that a new `versionId` means the update was stored. A form that sends only name, gender, and birth date can delete identifiers and other fields the sample patient already has.

**How.**

1. Edit calls `GET /fhir/Patient/{id}` and keeps that object in memory.
2. Pre-fill family, given, gender, and birth date from it.
3. Run the same validation as create.
4. Copy the fetched resource. Change only `name`, `gender`, and `birthDate`. `PUT` the whole copy to `/fhir/Patient/{id}`.
5. The URL id and `resource.id` must be the same value.
6. Require HTTP 200. Reload the list.
7. In Postman, `GET /Patient/{id}` once and confirm the name changed and that `identifier`, if it was present before, is still present. Do not save that response into git.

**Where.** The same modal as create. Branch on whether you have an id.

**Learning objective.** You can explain why FHIR update is a full-resource `PUT`, and why starting from the GET body preserves fields the form does not edit.

---

## Step 13 — Open the chart and show demographics

**What.** Clicking a row opens `/patient/{id}` with name, gender, and birth date at the top.

**Why.** Lesson 12 puts demographics at the top of the detail page. Lesson 32 asks for that route. Everything else on the page is about this id.

**How.**

1. Store the selected id in the navigation state your app already uses (lesson 32 allows a small navigation function; a router package is optional).
2. On that page, `GET /fhir/Patient/{id}`.
3. Render the same name, gender, and birth date formatting as the list.
4. If the status is 404, show "Patient not found" and a way back to the list. Do not show the id in a log line.
5. Leave three empty sections under the header: Vitals, Conditions, Medications. You fill them in the next steps. Empty is an acceptable state and is what the readiness line will report.

**Where.** `src/pages/PatientChart.tsx`.

**Learning objective.** You can explain that the chart is a second read of one Patient by id, not a reuse of a row that might be stale after an edit.

---

## Step 14 — Load vital signs by LOINC

**What.** The eight vital signs from lesson 12, as a table and as a simple chart, with a toggle between them.

**Why.** Lesson 23 gives the exact search, including the LOINC codes. Matching on display text ("Heart rate") fails when the server sends a different string. Lesson 24 adds `_count=500` and `_sort=date`.

**How.**

1. Request, through the proxy:

```http
GET /fhir/Observation?subject=Patient/{id}&code=8867-4,8310-5,9279-1,59408-5,8302-2,29463-7,39156-5,55284-4,8480-6,8462-4&_count=500&_sort=date
```

`subject=Patient/{id}` is the parameter the Medblocks lesson uses. The first eight codes are the lesson list. `8480-6` and `8462-4` are included so a blood pressure stored as two observations still arrives. The panel code `55284-4` covers blood pressure stored as one observation with components.

2. Map codes to labels:

| LOINC | Label |
|---|---|
| 8867-4 | Heart rate |
| 8310-5 | Temperature |
| 9279-1 | Respiratory rate |
| 59408-5 | Oxygen saturation |
| 8302-2 | Height |
| 29463-7 | Weight |
| 39156-5 | BMI |
| 55284-4 | Blood pressure panel |
| 8480-6 | Systolic blood pressure |
| 8462-4 | Diastolic blood pressure |

3. Read the code from `Observation.code.coding[]` where `code` is one of those values. Do not use `code.text` as the key.
4. Read the number from `valueQuantity.value` and the unit from `valueQuantity.unit`.
5. For `55284-4`, read systolic and diastolic from `component[]` whose coding is `8480-6` and `8462-4`.
6. Sort by `effectiveDateTime` (fallback `issued`) so the chart is oldest to newest, left to right.
7. Table columns: vital, value, unit, date. Chart: one small line per vital, two lines for blood pressure. An inline SVG is enough. Do not add a chart library. The lesson's IDE stack is React, React DOM, and Tailwind.
8. If the Bundle has no entries, render "No vital signs on this server for this patient." That sentence is the readiness signal for vitals.

**Where.** `src/fhir/vitals.ts` for grouping, `src/pages/PatientChart.tsx` for the toggle.

**Learning objective.** You can explain LOINC as the stable code, `valueQuantity` as a single result, and `component` as how a blood-pressure panel holds two numbers.

---

## Step 15 — Load conditions and show the active ones

**What.** A table of active conditions: display name and onset date.

**Why.** Lesson 12 requires active conditions. Lesson 24 fetches `GET /Condition?patient={id}&_count=200` and reads `code.text` (SNOMED display). The lesson does not put `clinical-status` in the query. Filter in the app so you stay on the call the lesson already proves.

**How.**

1. `GET /fhir/Condition?patient={id}&_count=200`.
2. Display name: `code.text`, otherwise the first `code.coding[].display`, otherwise "Condition name not recorded".
3. Onset: `onsetDateTime` if it is a date or dateTime. Show the date portion only.
4. Active means `clinicalStatus.coding[].code` is `active`.
5. Show active rows in the main table.
6. If some conditions have another status, keep them in a second table labeled with that status, under the active table. Reviewers still see that data exists. The readiness line counts only active rows.
7. If there are no active rows, render "No active conditions on this server for this patient."

**Where.** `src/fhir/conditions.ts` and the chart page.

**Learning objective.** You can point at `clinicalStatus` as the field that makes a condition "active", and you can say why filtering in the app matches the query the Medblocks lesson uses.

---

## Step 16 — Load medications and show the active ones

**What.** A table of active medication requests: medication name and status.

**Why.** Lesson 12 requires active medications. Lesson 24 fetches `MedicationRequest` and warns that the name is usually on `medicationCodeableConcept`, and sometimes on a referenced `Medication` resource. If you only read one shape, a real row looks missing and the readiness line is wrong.

**How.**

1. `GET /fhir/MedicationRequest?patient={id}&_count=200`.
2. Active means `status` is `active`. Render those in the main table. Render other statuses in a second table, same pattern as conditions.
3. Name, in this order:
   - `medicationCodeableConcept.text`
   - else first `medicationCodeableConcept.coding[].display`
   - else if `medicationReference.reference` is `Medication/{id}`, `GET /fhir/Medication/{id}` and use `code.text` or the first coding display
   - else "Medication name not recorded"
4. Cache medication reads by id for this page so two requests for the same drug do not double-fetch.
5. Columns: name, status.
6. Empty active list: "No active medications on this server for this patient."

**Where.** `src/fhir/medications.ts` and the chart page.

**Learning objective.** You can explain the two FHIR ways to name a medication on a request, and you can say that `status=active` is the field the challenge means by current medications.

---

## Step 17 — Add the readiness line

**What.** A strip under the demographics header with one row per check, each row pass or empty.

**Why.** This is the submission's point of view: before a clinician trusts the chart, the page shows what is missing. The checks use data steps 13–16 already loaded. No new Medblocks endpoint.

**How.**

Compute these rows after the four fetches settle:

| Row | Pass when |
|---|---|
| Demographics | Family name, gender, and birth date are all present on the Patient |
| Vital signs | At least one observation matched a LOINC code in step 14 |
| Active conditions | At least one condition has clinical status `active` |
| Active medications | At least one medication request has status `active` |
| Possible duplicate | See step 18. Pass means no other patient shares family name and birth date |

Render the strip even when every row passes. A reviewer should see the judgment without opening the network tab.

Each empty row uses the same sentence as that section's empty state, so the header and the section agree.

Do not score clinical correctness. A present blood pressure can still be a wrong number. Say that in one caption under the strip: "Present means this server returned a matching resource. It does not mean the value was clinically reviewed."

**Where.** `src/fhir/readiness.ts` (pure function from the resources to the five rows) and the top of the chart page.

**Learning objective.** You can explain that a Patient id can exist while the condition search returns zero rows, and that this page is how you see that gap.

---

## Step 18 — Flag a possible duplicate from the patient list

**What.** The readiness row "Possible duplicate" fails when another Patient in the full list has the same family name and the same `birthDate`.

**Why.** Duplicate patients are a real failure mode on FHIR loads: two records for one person, or a second record created from an alternate id. The Medblocks lessons document `GET /Patient` and the `name` search. They do not document a `birthdate` search parameter. Use fields you already have from `GET /Patient`, which lesson 22 proves, instead of a search parameter the lesson never shows.

**How.**

1. Reuse the full patient list from step 9 (follow `next` links). You can fetch it once on the chart page. Do not depend on the name-search results, which are a subset.
2. Normalize family name: trim, lowercase. Compare to `birthDate` as the raw `YYYY-MM-DD` string.
3. Ignore the current patient's own `id`.
4. If one or more others match, the readiness row is "Possible duplicate" and the text is "Another patient on this server has this family name and birth date."
5. Do not call the match a confirmed duplicate. Two people can share both values. The word on the screen is "possible".
6. Do not write either patient to the console.

**Where.** `src/fhir/duplicates.ts`, called from the readiness function.

**Learning objective.** You can explain a safe duplicate hint: same family name and birth date, computed from resources the server already returned, labeled as possible.

---

## Step 19 — Fail in a way that does not record patient data

**What.** Network and HTTP failures show a short message. The server log stays free of patient fields and tokens.

**Why.** A 400 from `POST /Patient` often echoes the submitted resource inside `OperationOutcome.issue`. Logging that "for debugging" stores the name and birth date. The lesson's debugging path is the browser network tab, which stays on your machine.

**How.**

1. Wrap each fetch. On a thrown network error, show "The FHIR server could not be reached."
2. On status 401 or 403, show "The FHIR server rejected the token." Check `.env`. Do not print the token.
3. On other 4xx and 5xx, show "The FHIR request failed" plus the status code. Nothing else.
4. In `index.ts`, log only method, path with the query string removed, and upstream status. The path may be `/Patient/{id}`. That is an id. Prefer logging the resource type only (`Patient`, `Observation`, `Condition`, `MedicationRequest`, `Medication`).
5. Search the repo for `console.log` and delete any that print `bundle`, `patient`, `token`, or `response`.

**Where.** A single `src/fhir/client.ts` used by every page, and the proxy in `index.ts`.

**Learning objective.** You can debug with the network tab, which is what lessons 22 and 24 teach, and you can say why the server log is the wrong place for a FHIR body.

---

## Step 20 — Verify locally against the challenge list

**What.** A pass through every required behavior on `localhost:3000`, using the Medblocks server.

**Why.** Lesson 31 and lesson 32 both end with the network tab. A screen that looks right while calling the wrong host, or while filtering vitals by display text, will fail the demo.

**How.**

Use one sample patient that has data, and one patient you create with only name, gender, and birth date (no vitals).

| Check | Pass |
|---|---|
| List shows name, gender, birth date | Yes |
| Network calls `/fhir/Patient` only, status 200 | Yes |
| Search `name` changes the query string and the rows | Yes |
| Empty search restores the full list | Yes |
| Create rejects a future birth date and an empty family name | Yes |
| Create with valid fields returns 201 and the new row appears | Yes |
| Edit changes the name, keeps any pre-existing identifier (spot-check one sample patient in Postman) | Yes |
| Chart header matches the list | Yes |
| Vitals request uses `subject=Patient/{id}` and the LOINC `code` list | Yes |
| Blood pressure shows two numbers when the server sent a panel or a pair | Yes |
| Conditions and medications requests use `patient={id}` | Yes |
| Active tables hide non-active rows, and the other rows are still visible below | Yes |
| The thin patient shows empty vitals, conditions, and medications, and the readiness line matches | Yes |
| The readiness line is visible on the full patient too | Yes |
| Browser bundle and page source do not contain the bearer token | Search the files `bun` serves |
| Terminal does not print names, birth dates, or the token | Yes |

**Where.** Browser network tab, the app, Postman for the one identifier spot-check.

**Learning objective.** You can demonstrate the app from the requirement list in lesson 12 without reading the code.

---

## Step 21 — Containerize the way lesson 33 tests locally

**What.** `docker run` serves the same app on port 8080, with secrets from `--env-file`, not from the image.

**Why.** Lesson 33 will not deploy what you have not run in Docker. Cloud Run uses that container. Baking `.env` into the image would publish the token with the image.

**How.**

1. Confirm `.dockerignore` excludes `.env` and `node_modules`.
2. Add a `Dockerfile` that runs Bun, installs dependencies, listens on 8080, and starts `index.ts`. Pin the image to the Bun major version you installed (1.3 or newer). Set `ENV PORT=8080`.
3. In `index.ts`, bind `process.env.PORT` so Cloud Run can override it. Local Docker uses 8080.
4. Build and run exactly as the lesson states:

```bash
docker build -t patient-app .
docker run -p 8080:8080 --env-file .env patient-app
```

5. Open `http://localhost:8080`. Repeat the list, one create, and one chart. If this fails, do not continue to Cloud Run.
6. Run `docker image history` only if you need to debug. Do not `docker exec` and print the environment in a place that gets copied into notes.

**Where.** `Dockerfile`, `.dockerignore`, your shell.

**Learning objective.** You can explain that the image is the app and the env file is the secret, and that they meet only at `docker run`.

---

## Step 22 — Deploy to Cloud Run on HTTPS

**What.** A public `https://` URL that serves the app, with the FHIR base URL and token stored as Cloud Run environment variables.

**Why.** Lesson 33 and the submission form both ask for a live URL. The lesson's settings are the ones that keep the demo on the free tier: public access, request-based billing, minimum instances 0.

**How.**

1. Put the project on GitHub if Cloud Run will build from a repository, which is the path lesson 33 describes (Developer Connect, main branch, Dockerfile). Do this only after `.env` is gitignored and `git status` is clean of secrets.
2. In Google Cloud Run, deploy a container built from that Dockerfile.
3. Region: one close to you.
4. Authentication: allow public access. This is the lesson's setting so a reviewer can open the URL.
5. Billing: request-based. Minimum instances: 0.
6. Container environment variables: `FHIR_BASE_URL`, `FHIR_TOKEN`, and `PORT=8080` if you do not rely on the platform port. Prefer the `PORT` Cloud Run injects, and keep `index.ts` reading `process.env.PORT`.
7. Do not set the token as a build argument. Build args end up in image history.
8. Open the HTTPS URL. Run the step 20 checklist again on that URL. Create one patient whose family name makes it obvious it is a demo row, then find it with search.
9. Confirm the site is HTTPS. Do not share an `http://` URL.

**Where.** Google Cloud Run. GitHub. The public URL.

**Learning objective.** You can deploy the same container you ran locally, and you can say the token now lives in the Cloud Run environment, still outside the browser bundle.

---

## Step 23 — Submit

**What.** The four artifacts lesson 41 asks for, plus the Slack post.

**Why.** A working local app is not a submission. The lesson says a video with your voice is the minimum, and a repo, live URL, and description let reviewers go further.

**How.**

1. Record at most 5 minutes, with your face if you can.
2. Order the video so the difference shows up early:
   - One sentence: the page shows whether the chart came back complete.
   - Open a sample patient whose vitals, conditions, and medications are present. Point at the readiness line.
   - Open the thin patient you created. Point at the empty sections and the same line.
   - Search by name, create a patient, edit that patient.
   - Ten to twenty seconds on the proxy: the browser calls `/fhir`, the token stays on the server.
   - One minute on what you learned, which the lesson asks for at the end.
3. Do not show `.env`, the Export screen, or the token. Do not read identifier values aloud.
4. Submit the Google Form when the challenge posts it:
   - Git repository link
   - Live HTTPS URL
   - Demo video link
   - Short description
5. Post the video in the challenge Slack channel.

Short description you can adapt:

> Chart Readiness is a practitioner app on my Medblocks FHIR server. It lists, searches, creates, and edits patients, and opens a chart of vitals, active conditions, and active medications. A readiness line shows which of those sections the server returned, and whether another patient shares the family name and birth date.

**Where.** Screen recording, the challenge Google Form, the private Slack channel.

**Learning objective.** You can demo the requirement list and the readiness line in one pass, without exposing the token.

---

## 4. Query reference

All of these go through the proxy. The browser prefix is `/fhir`. Medblocks receives the path after that prefix.

| Action | Method and path |
|---|---|
| List patients | `GET /Patient` and follow `link[relation=next]` |
| Search by name | `GET /Patient?name={term}` |
| Read one patient | `GET /Patient/{id}` |
| Create | `POST /Patient` |
| Update | `PUT /Patient/{id}` with the full resource |
| Vitals | `GET /Observation?subject=Patient/{id}&code=8867-4,8310-5,9279-1,59408-5,8302-2,29463-7,39156-5,55284-4,8480-6,8462-4&_count=500&_sort=date` |
| Conditions | `GET /Condition?patient={id}&_count=200` |
| Medication requests | `GET /MedicationRequest?patient={id}&_count=200` |
| Medication name fallback | `GET /Medication/{id}` only when a request references one |

---

## 5. Acceptance checklist

You are done when every row is true on the public HTTPS URL, against the Medblocks sample patients plus patients you created there.

| # | Requirement | Done |
|---|---|---|
| 1 | List shows name, gender, birth date | |
| 2 | Search uses `Patient?name=` | |
| 3 | Create validates gender and birth date, then `POST /Patient` | |
| 4 | Edit `PUT`s the full Patient and does not drop existing fields | |
| 5 | Chart header shows demographics | |
| 6 | Vitals cover the eight measures, keyed by LOINC | |
| 7 | Active conditions and active medications are the primary tables | |
| 8 | Readiness line matches empty and non-empty sections | |
| 9 | Possible duplicate uses family name plus birth date from `GET /Patient` | |
| 10 | Token is not in git, the image, or the browser bundle | |
| 11 | Logs do not contain patient fields or the token | |
| 12 | URL is HTTPS on Cloud Run | |
| 13 | Video, repo, URL, and description are submitted | |

---

## 6. What you should be able to explain after the build

| Topic | In one sentence |
|---|---|
| Bundle | A search returns `Bundle.entry[].resource`, and an empty entry list with HTTP 200 is a real empty result. |
| Patient write | `POST` creates and the server assigns `id`. `PUT` replaces the resource, so the body starts from the last `GET`. |
| Search | `name` is a search parameter the server evaluates. The app does not reimplement matching for the list. |
| Vitals | LOINC picks the observation. A blood pressure panel stores systolic and diastolic as components. |
| Active | Condition uses `clinicalStatus`. Medication request uses `status`. Both are filtered in the app from the lesson's queries. |
| Medication name | The name is a CodeableConcept on the request, or a code on a referenced Medication. |
| Readiness | Each row is "this search returned a usable resource," not a clinical review. |
| Token | The browser calls `/fhir`. Bun adds the bearer token. Cloud Run holds the same two variables. |

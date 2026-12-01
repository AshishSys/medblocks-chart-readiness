# Challenge Submission Preparation — Chart Readiness

**Submission Deadline Context:** Demo day is **3 December 2026**.

## 1. Ready-to-Submit Artifacts

| Artifact | Status | Value / Notes |
|---|---|---|
| **Live HTTPS URL** | Ready & Verified | `https://chart-readiness-179023025964.us-central1.run.app` |
| **Git Repository** | Ready & Pushed (`.env` ignored) | `https://github.com/AshishSys/medblocks-chart-readiness` |
| **Demo Video (<= 5 min)** | Pending recording | Use the script in Section 3 below |
| **Challenge Form + Slack Post** | Drafts ready | Copy-paste templates in Section 4 below |

---

## 2. Acceptance Checklist Audit (Guide Section 5)

| # | Requirement | Status | Verification Evidence |
|---|---|---|---|
| 1 | List shows name, gender, birth date | **PASS** | 101+ patients rendered on `/` with name, gender badge, `YYYY-MM-DD` birthDate |
| 2 | Search uses `Patient?name=` | **PASS** | 250 ms debounced `GET /fhir/Patient?name=...`; clearing restores full list |
| 3 | Create validates gender and birth date, then `POST /Patient` | **PASS** | Client rejects empty family / future birthDate; `POST /fhir/Patient` returns `201` |
| 4 | Edit `PUT`s the full Patient and does not drop existing fields | **PASS** | Tested `PUT /fhir/Patient/{id}` -> `200`, `versionId` incremented to `"2"`, `identifier` preserved |
| 5 | Chart header shows demographics | **PASS** | `/patient/{id}` header displays name, gender, and raw `YYYY-MM-DD` birthDate |
| 6 | Vitals cover the eight measures, keyed by LOINC | **PASS** | `Observation?subject=Patient/{id}&code=8867-4,...&_count=500&_sort=date` + dual-line BP SVG + Table toggle |
| 7 | Active conditions and active medications are the primary tables | **PASS** | `Condition` filtered by `clinicalStatus=active`; `MedicationRequest` filtered by `status=active` with `Medication/{id}` fallback |
| 8 | Readiness line matches empty and non-empty sections | **PASS** | Verified `5/5` on full chart and `Missing` alignment on thin/empty charts |
| 9 | Possible duplicate uses family name plus birth date from `GET /Patient` | **PASS** | Computed client-side from full patient list without calling unsupported search params |
| 10 | Token is not in git, the image, or the browser bundle | **PASS** | Verified `htmlLeak: false`, `jsLeak: false`, `/app/.env` absent from Docker image, `.env` gitignored |
| 11 | Logs do not contain patient fields or the token | **PASS** | Cloud Run & Bun logs emit `[fhir] METHOD ResourceType STATUS` only |
| 12 | URL is HTTPS on Cloud Run | **PASS** | `https://chart-readiness-179023025964.us-central1.run.app` (`us-central1`, `min-instances=0`) |
| 13 | Video, repo, URL, and description are submitted | **PENDING** | Push repo, record <= 5 min video, submit Google Form & Slack post |

---

## 3. Five-Minute Demo Video Script (Guide Step 23)

> **Privacy Reminder:** Do **not** open `.env`, the Medblocks Export screen, or show `FHIR_TOKEN`. Do **not** read raw identifier values aloud.

Toggle **`🎤 Demo cues`** in the top navy bar if you want step reminders on screen while recording.

### 0:00 – 0:25 · Hook & Value Proposition
- Open `https://chart-readiness-179023025964.us-central1.run.app`
- Say: *"Chart Readiness is a practitioner app on my Medblocks FHIR R4 server. Before a clinician trusts a chart, the page shows which required clinical sections actually came back with data—and whether another patient on the server shares the same family name and birth date."*

### 0:25 – 1:45 · Full Sample Patient vs. Thin Patient (The Differentiator)
1. Click **Indigo Vale** (or open `/patient/076e22a7-b3b6-46d0-8d8b-f88b1ad0712a`).
   - Point out the **5 / 5 Readiness** strip (`Demographics`, `Vital signs`, `Active conditions`, `Active medications`, `Possible duplicate: Clear`).
   - Scroll to **Vital signs**: point out the **8 LOINC vitals** including the **dual-line Blood Pressure SVG chart** (`Systolic` + `Diastolic`), then click **Table** to show the exact readings table.
   - Show **Active conditions** (`Asthma`) and **Active medications** (`Albuterol`).
2. Navigate back (`← All patients`), search **`DemoReadiness`**, and click **Jordan DemoReadiness** (`/patient/826feea6-3134-49fe-8e51-3425764f3428`) — or **Finley Oak** (`/patient/05c0c478-8d7f-4cb6-94f2-55fd5b92208f`).
   - Point out that the **Readiness** strip immediately flags `Missing` for Vital signs, Active conditions, and Active medications, matching the empty-state messages in each section.
3. *(Optional, 15s)* Open `/patient/aa3a7825-27b4-4b3e-943e-b5ccf2390800` to show **`Possible duplicate`** flagged when another patient shares the same family name and birth date.

### 1:45 – 3:15 · Week 1 CRUD & Validation (Search, Create, Edit)
1. Return to `/` (`Patient Roster`).
2. Type a name in **Search by name** (open DevTools Network tab if desired to show `GET /fhir/Patient?name=...` returning `200`), then click **Clear** to restore the full roster.
3. Click **`+ New patient`**, try a future birth date to show client-side validation (`"Birth date cannot be in the future."`), then submit a valid demo patient (`POST /fhir/Patient` -> `201`).
4. Click **Edit** on a patient row, update the given name, and save (`PUT /fhir/Patient/{id}` -> `200`), explaining that editing starts from `GET /Patient/{id}` so pre-existing fields like `identifier` are preserved.

### 3:15 – 3:45 · Proxy & Token Security (15–30 seconds)
- Click **`🛡️ Proxy & Security`** in the left sidebar.
- Show the **Blueprint Sequence** SVG diagram and click **`</> Live Proxy Hops`** to show that the browser only ever calls `/fhir/*` on the Bun server while `FHIR_TOKEN` stays inside Cloud Run environment variables.

### 3:45 – 4:45 · What I Learned (Required by Lesson 41)
- Cover 3 crisp takeaways:
  1. **Searchset Bundles & Empty States:** An empty `Bundle.entry` with HTTP `200` is a valid "nothing recorded" data state, not an app failure.
  2. **Full-resource `PUT`:** Sending a partial JSON body on `PUT /Patient/{id}` wipes fields the form doesn't render (like `identifier`); starting from the last `GET` preserves them.
  3. **Code-based Clinical Matching:** Querying vitals by stable **LOINC** codes (including blood pressure panel `55284-4` components) and filtering `Condition.clinicalStatus` / `MedicationRequest.status` avoids brittle display-text matching.

---

## 4. Copy-Paste Templates for Submission Form & Slack

### Short Description (Challenge Google Form)
> Chart Readiness is a practitioner app built on my Medblocks FHIR R4 server. It lists, searches, creates, and edits patients (preserving existing server fields via full-resource `PUT`), and opens a clinical chart displaying demographics, 8 LOINC-coded vital signs (including a dual-line blood pressure SVG chart), active conditions, and active medications. A 5-point Readiness strip highlights which sections returned usable data and flags possible duplicate records sharing the same family name and birth date. All browser requests go through a server-side Bun `/fhir/*` proxy hosted on Google Cloud Run (`https://chart-readiness-179023025964.us-central1.run.app`) so the bearer token stays off the client.

### Slack Channel Post Template
> Hey everyone! Here is my submission for the Medblocks 15-Day FHIR Challenge — **Chart Readiness**:
> - **Live HTTPS App (Cloud Run):** https://chart-readiness-179023025964.us-central1.run.app
> - **GitHub Repo:** https://github.com/AshishSys/medblocks-chart-readiness
> - **5-Min Demo Video:** `<PASTE_VIDEO_URL>`
>
> **What it does:** Lists, searches (`GET /Patient?name=`), creates (`POST /Patient` with gender & future-date validation), and edits (`PUT /Patient/{id}` preserving `identifier`) patients on my Medblocks FHIR server, then opens a patient chart with LOINC vital-sign SVG charts, active conditions, active medications, and a 5-check Readiness strip (including a safe possible-duplicate check). All FHIR calls run through a Bun `/fhir/*` proxy so the bearer token never leaves the server.

# CMS-0057 learning topics

Study path drawn from the CMS-0057 Interop Playground (`cms0057-playground-mac`). Every member, claim, consent, and prior auth in that app is synthetic. Run it with `RUN-PLAYGROUND.command` and open http://localhost:7400. Reset demo data from the top bar whenever a flow drifts.

Suggested order: 0 → 1 → 2 → 3 → 6 (consent underpins 3 and 4) → 4 → 5 → 7. Topic 7 is the capstone; do it last.

Standards this playground pins: FHIR R4 4.0.1, SMART App Launch 2.0.0, US Core 6.1.0, Bulk Data 2.0.0, CARIN Blue Button 2.0.0, PDex 2.2.0, HRex 1.2.0, ATR 2.1.0, CRD / DTR / PAS 2.0.1, Plan-Net 1.1.0, US Drug Formulary 2.0.1, UDAP 1.0.0.

Cast: AbacusHealth (local Blue, Host), Borealis Blue Cross (out-of-state Home Blue), Meridian Care (non-Blue new payer), BCBSA Hub, ClearPath UM, Flexpa (member app), Lakeview / Desert Sun / Summit / Evergreen (providers).

---

## 0. Orientation — Hello, Interop

**Goal.** See a real request cross an API gateway before any OAuth exists.

**Learn**

- `GET [base]/metadata` returns a CapabilityStatement (45 CFR 170.215, FHIR R4).
- `GET [auth]/.well-known/smart-configuration` publishes authorize, token, PKCE (`S256`), capabilities, and `jwks_uri`.
- A client-credentials token, then `GET Patient/{id}` through the gateway (two hops: app → gateway → FHIR).

**Practice.** Playground home flow “Hello, Interop”. Read both hops in the inspector.

---

## 1. Auth and SMART on FHIR

Module path: `/m/auth`. Every later API starts here. Three doors, one family.

### 1A. Standalone launch (authorization code + PKCE)

**Goal.** Walk the member-app dance Flexpa uses against a payer.

**Learn**

- Discovery → authorize with PKCE S256 → payer-hosted login and consent → one-time code → token → FHIR → refresh → revoke.
- `aud` on `/authorize` binds the grant to one FHIR server. A token replayed at another server fails the audience check.
- A stolen code is useless without `code_verifier` (`SHA-256(verifier)` must match the challenge).
- Scopes the member unticks are absent from the token. A later call outside those scopes is 403.
- Patient context (`patient` claim) compartment-locks every read.
- Revoke kills the refresh token (`invalid_grant`). That grant is app authorization (topic 6C), not a sharing opt-out.

**Practice.** Run the real login popup. Deselect a scope. Break PKCE. Revoke and refresh.

### 1B. Backend Services (`private_key_jwt`)

**Goal.** Authenticate a system with no human in the loop.

**Learn**

- Client signs a short-lived JWT: `iss` = `sub` = `client_id`, `aud` = token endpoint, one-time `jti`.
- Server checks the assertion against the registered JWKS and returns `system/*.rs`.
- The token is not patient-limited. Provider Access and Payer-to-Payer add their own gates on top.
- UDAP B2B puts the rendering provider NPI in the `hl7-b2b` extension `subject_id`. The payer checks that NPI against the Plan-Net directory (topic 2B).

**Practice.** Mint a system token. Replay a `jti`. Send a wrong `aud`. Trigger the UDAP variant and find the NPI claim.

### 1C. EHR launch

**Goal.** See how an embedded app (DTR in topic 5) gets patient and user without asking.

**Learn**

- EHR creates a launch context, passes `iss` + `launch`.
- Token response carries `patient` and `fhirUser` (`id_token`).
- The app then reads that patient on the **EHR** FHIR server, not the payer.

**Know this**

- SMART `aud` exists so tokens cannot be replayed against another FHIR server.
- PKCE is what makes a stolen authorization code useless.
- In a client assertion, `iss` and `sub` equal the `client_id`.
- The provider NPI rides in the UDAP `hl7-b2b` `subject_id`, verified against the directory.

---

## 2. Patient Access API

Module path: `/m/patient-access`. The member’s own data, through an app they chose, limited by the topic-1 token.

### 2A. Member data

**Goal.** Pull what CMS-0057 says a member can see, and know the clocks.

**Learn**

- SMART is the mandated front door (42 CFR 422.119(c), 45 CFR 170.215).
- Claims: CARIN Blue Button `ExplanationOfBenefit` (five C4BB flavors). History reaches date of service on or after **1 Jan 2016**.
- Clinical: US Core / USCDI. Available within **1 business day** after the payer receives it. USCDI v3 is the operative set (v1 expired 2026-01-01).
- Prior auth (new for **1 Jan 2027**): `Claim` (`use=preauthorization`) + `ClaimResponse`. Status, decision date, end date, items, and on denial a **specific reason**. Available within 1 business day of receipt or status change. Retained while active and at least 1 year after the last status change.
- Drugs are excluded from this PA content.
- Disconnecting the app kills the token with the grant.
- CMS usage metrics: unique patients whose data was sent to an app, and unique patients transferred more than once. Reported annually by 31 March, aggregated and de-identified.

**Practice.** Pull Ava Lind’s EOBs. Open Leo Tran and read the blepharoplasty denial reason. Revoke the app and retry. Refresh the metrics after browsing.

### 2B. Provider Directory (Plan-Net) — public

**Goal.** Use a directory that needs no token, and see why the payer trusts the same data.

**Learn**

- `PractitionerRole?specialty={NUCC}` plus `_include` returns role, practitioner, and organization. In-network roles carry the Cascadia PPO network.
- `Practitioner?identifier={NPI}` plus `_revinclude` is the lookup UDAP registration uses.
- Same server, no `Authorization`: directory returns 200, `ExplanationOfBenefit` returns 401.

**Practice.** Find an orthopaedic surgeon (`207X00000X`). Look up an NPI that is not credentialed. Compare the public and protected calls.

### 2C. Drug Formulary (USDF) — public, plus member context

**Goal.** Separate “what does this plan cover?” from “what do my meds cost?” and hit the drug wall.

**Learn**

- `InsurancePlan?type=drug` is anonymous (CMS-9115-F, unchanged by CMS-0057).
- `MedicationKnowledge` → FormularyItem carries tier and a prior-auth flag.
- Atorvastatin: tier 1, no PA. Adalimumab: tier 5, PA required — and that PA does **not** use the CMS-0057 ePA APIs. Pharmacy PA is NCPDP SCRIPT.
- Member context: patient token → `MedicationRequest` joined to public tiers.

**Know this**

- Patient Access lookback is date of service on or after 1 Jan 2016, not the 5-year P2P window.
- New PA info must appear within 1 business day.
- Formulary and provider directory need no token.
- The two CMS measures count unique patients, not raw API calls.

---

## 3. Provider Access

Module path: `/m/provider-access`. PDex 2.2.0: **V2 attestation is what satisfies CMS-0057**. V1 attribution remains for value-based-care flows.

### 3A. V1 — attribution

**Goal.** See why a nightly member list cannot serve an out-of-area BlueCard member.

**Learn**

- Nightly job builds Da Vinci ATR-style Groups from the payer’s **own** claims. Opt-outs are applied once, at that build.
- Provider entry is the Group Discovery API (NPI, TIN, or name), not a hardcoded Group id.
- Discovered Group id feeds bulk export. Poll → manifest → NDJSON. `_since` is the incremental pull.
- Reconciliation (product feature): review → confirm → final.
- Maya can never be pre-attributed at AbacusHealth. Her claims live at Borealis. That structural gap is why V2 exists.
- An afternoon opt-out waits until the next nightly load. That delay is V1’s consent weakness.

**Practice.** Run the nightly build. Discover the Group by NPI, TIN, and name. Export with `_since`. Walk reconcile draft → final.

### 3B. V2 — attestation

**Goal.** Match at request time, then re-check consent when bytes actually move.

**Learn**

- No pre-built list. The provider sends demographics, coverage, and a treatment-relationship attestation.
- `Group/$provider-member-match` runs three independent checks: match, consent, treatment relationship (TRL). Each writes an audit row.
- Outcomes: `MatchedMembers`, `NonMatchedMembers`, `ConsentConstrainedMembers`.
- With suppression on, an opted-out member looks like a non-match (not an error that reveals the opt-out).
- Three TRL routes are a plan decision. `appointment-book` (topic 5) can be one signal.
- Export is `Group/{id}/$davinci-data-export`. **Gate 3** re-checks opt-out at export time at the local plan. Match is not permission to export.
- Provider Access strips provider remittances and enrollee cost-sharing. Denied prior auths **stay** (they are excluded only from P2P).

**Practice.** Match four members in one call and read every outcome. Flip all three TRL modes. Opt a member out between match and export and watch gate 3.

### 3C. Blue cross-plan — Host → Hub → Home

**Goal.** Follow one out-of-area member through four gates and a timeout.

**Learn**

- Subscriber prefix (3 characters) decides the path. `BOR` is Borealis. AbacusHealth is Host for a Desert Sun visit; Borealis is Home.
- Host answers local members itself and routes foreign prefixes through the Hub.
- Home runs `$member-match`, checks its own opt-out list, and serves the data.
- The provider gets **one** merged response.
- Gate 2 is match-time at the Home plan. Gate 4 is export-time re-check at the Home plan.
- Hub timeout (demo shortened to 2s): 504, local members intact, foreign member flagged retryable.

**Practice.** Run Maya’s cross-plan match and export. Filter the consent audit to plan role `home`. Toggle the slow Home plan.

**Know this**

- V2 attestation, not V1 attribution, meets the CMS-0057 Provider Access duty.
- V1 cannot serve Maya because attribution lists are built only from the payer’s own claims.
- Suppression folds an opt-out into a non-match.
- Gate 3 is the export-time consent re-check.
- What is stripped is remittances and member cost-sharing, not denied prior auths.

---

## 4. Payer-to-Payer

Module path: `/m/p2p`. The consent model is the reverse of Provider Access: **opt-in**. Nothing moves without it.

### 4A. One switcher, still the bulk API

**Goal.** Move five years of history when Liam Haddad leaves AbacusHealth for Meridian, and see what must stay behind.

**Learn**

- Only match surface: `Group/$bulk-member-match`. A single switcher is a cohort of one `MemberBundle` (MemberPatient, CoverageToMatch, CoverageToLink, Consent).
- New payer must start the request within **1 week** of coverage start (or of having enough prior-payer information).
- Old payer must **respond within 1 business day** (42 CFR 422.121(b)(5)).
- Trust first: registered Backend Services client **and** a trusted partner. An untrusted payer is 403 before matching.
- Failures are per member, not one 4xx for the cohort: no / revoked / expired consent → `ConsentConstrainedMembers`; demographic miss or non-unique match (the John Smith twins) → `NonMatchedMembers`.
- The responding payer may rely on the requesting payer’s attestation (CMS FAQ). That switch lives in Admin.
- Pull: same `$davinci-data-export`, P2P rulebook from the group type.
  - Date of service within **5 years** (Liam’s 2019–2020 claims stay; Patient Access still reaches 2016).
  - **Denied prior auths excluded** (unique to P2P).
  - Remittances and enrollee cost-sharing stripped.
  - Opt-in re-checked at export.
- Ingest re-points every patient reference to the local Patient and stamps `Provenance` with the old payer as author.
- Identifiers stay on Patient and Coverage (`MER30008` and `AUR10008` together) so the next match can find him.
- Close the loop: the imported history shows up in **Meridian’s** Patient Access API.

**Practice.** Run Liam with the Consent inside. Collect missing, revoked, expired, and untrusted rejections. Hit the twin-match. Confirm the old claims and the denied PA never left. Find Provenance on Meridian’s copy.

### 4B. Cohort and concurrent coverage

**Goal.** Match an open-enrollment roster, then keep concurrent members in sync until someone revokes.

**Learn**

- One `MemberBundle` per member. Consent is 1..1; stripping it rejects the whole request (422) before matching.
- Concurrent coverage (Sofia Reyes): exchange within 1 week of start, then **at least quarterly**, each direction gated by its own opt-in (42 CFR 422.121(b)(6)).
- Revocation stops future exchanges. Data already moved stays.
- A repeat kickoff mid-generation returns 429 + `Retry-After`. DELETE on the status URL cancels.

**Know this**

- P2P is opt-in.
- The old payer’s response clock is 1 business day.
- Denied prior auths are the PA data P2P excludes and Patient / Provider Access include.
- Concurrent members exchange at least quarterly while the opt-in holds.

---

## 5. Electronic prior authorization — CRD, DTR, PAS

Module path: `/m/epa`. Compliance date for the Prior Authorization API: **1 Jan 2027** (42 CFR 422.122 and parallel Medicaid / CHIP sections). Story: Dr. Rivera orders home-health nursing for Maya.

**Goal.** Fire coverage discovery at order time, collect documentation from the chart, submit a PA, and deliver the decision back into the three access APIs.

**Learn**

- EHR is a Backend Services client. The UM vendor uses an API key. The payer publishes CDS Hooks discovery and PAS endpoints.
- CRD hooks (CRD 2.0.1). **Primary** (coverage-information system action required): `appointment-book`, `order-sign`, `order-dispatch`. **Secondary** (may inform, must not request clinical or admin information): `order-select`, `encounter-start`, `encounter-discharge`.
- `order-sign` returns instructions, an external policy link, a form-completion card (Task), and a `coverage-information` systemAction (covered, pa-needed, doc-needed, questionnaire). No human has to read a card for the EHR to know PA is required.
- MRI adds alternate-request (first-line PT) and additional-orders (prerequisite X-ray) cards.
- No prefetch: the payer calls back into the EHR with `fhirAuthorization`.
- A drug order hits the wall: **all drugs are out of CMS-0057 ePA**. A static-URL-only variant is the high-burden fallback.
- DTR launches SMART-style (topic 1C). `$questionnaire-package`, chart pre-population, adaptive `$next-question`. Also `ValueSet/$expand` and `$log-questionnaire-errors`. Invalid adaptive response is HTTP 400 + OperationOutcome.
- Register the Subscription **before** submit. Channel `rest-hook`, payload **id-only** (a reference, never the clinical content), topic scoped to the requesting organization.
- `Claim/$submit` with a PAS bundle. Home health pends: X12 HCR **A4**. Clocks from 2026-01-01: **72 hours expedited / 7 calendar days standard** (MA and Medicaid/CHIP). QHP issuers are exempt from the timeframes, not from specific denial reasons.
- `$inquire` is query-by-example (X12 278 inquiry). A patient is required. Non-original submitters may ask if member id **and** ordering/rendering NPI match. Pended PAs stay queryable at least 6 months past anticipated service completion. Wrong NPI is 403.
- Update is a **new** Claim with `related` = `replaces`. Only billable period, serviced date, quantity, and net may change. A denied PA cannot be updated. Cancel is certification type 3.
- UM approval flips the response to **A1**, notifies the subscription (id-only), and the EHR `$inquire`s into its in-basket.
- A denial must carry a **specific** reason.
- The decision is written to the payer store immediately, so Patient Access (≤1 business day), the next Provider Access export, and P2P (approvals travel, denials do not) all see it.

**Practice.** Discover hooks. Fire `order-sign` with and without prefetch. Pre-populate the questionnaire and walk the adaptive home-health questions. Collect approve, deny, and pend. Approve a pend in the UM console and watch the subscription. Send a drug order. Read the decision back through Patient Access.

**Know this**

- Primary hooks are appointment-book, order-sign, and order-dispatch.
- Decision clocks are 72 hours expedited and 7 calendar days standard.
- Drugs are excluded (NCPDP SCRIPT).
- Denials need a specific reason.
- A pended final reaches the EHR by subscription rest-hook, or by `$inquire`.

---

## 6. Consent

Module path: `/m/consent`. Three different “consents”. Mixing them up is the usual mistake.

### 6A. Provider Access opt-out

**Goal.** Capture an opt-out once and enforce it at every V2 gate.

**Learn**

- Default is **opted in**. Only opt-outs are stored.
- Three channels, one record: flat file (mock SFTP), hosted SSO UI, REST API with machine-to-machine OAuth.
- History is SCD2. The current row projects to the FHIR Member Opt-Out Group in real time.
- V2 checks that group at every gate. V1 applies it only at the nightly attribution load.
- Lookup **fails closed**. A consent-service timeout means deny, and the audit row says why.

**Practice.** Ingest a file and reject a bad date of birth. Flip a preference in the portal. Write consent through the REST channel. Read the Opt-Out Group. Trip fail-closed. Walk one member’s SCD2 timeline.

### 6B. Payer-to-Payer opt-in

**Goal.** See the mirror image: nothing moves until the member says yes, and revocation is forward-looking.

**Learn**

- The **new** payer captures permission and sends it as a FHIR Consent inside `$member-match` (active, scope patient-privacy, category IDSCL).
- The **old** payer validates active, unexpired, right scope, right parties — or trusts the attestation.
- Revocation stops future exchanges, including the quarterly concurrent job. It does not unwind data already sent.

### 6C. Connected apps (SMART grant)

**Goal.** Separate “this app may act for me” from payer-side sharing.

**Learn**

- The standalone consent screen (topic 1A) authorizes an app and a scope set.
- `POST /revoke` removes that grant. It does not opt the member out of Provider Access and does not opt them in to P2P.

### 6D. The matrix

| | Default | What it governs | When it is checked |
| --- | --- | --- | --- |
| Provider Access | Opt-out (sharing on) | Payer → provider bulk | V2: every gate, including export. V1: nightly load only |
| Payer-to-Payer | Opt-in (sharing off) | Old payer → new payer | Match and again at export; quarterly while it stands |
| SMART app | Explicit grant | Which app may call as the member | Every patient-scoped FHIR call |

**Know this**

- PVA is opt-out. P2P is opt-in.
- No consent answer means no data.
- V1 applies opt-outs only at the nightly load.
- App consent is not a sharing preference.

---

## 7. Capstone — a day in the life

Module path: storyline. One member, every API. Do this only after 1–6.

Maya Whitfield enrolls at Borealis (`BOR20001`). On a work trip she is seen at Desert Sun (AbacusHealth territory): Host vs Home.

1. **Enroll and the out-of-area visit.** Coverage at Borealis, chart at the urgent care. The prefix is what the Hub will route on.
2. **CRD → DTR → PAS.** Home-health nursing pends on the 7-day clock. ClearPath approves. The subscription delivers the final.
3. **Patient Access.** Within 1 business day the PA and claims are in her app at Borealis.
4. **Provider Access V2.** Her local provider attests to Borealis. Desert Sun attests to AbacusHealth, which routes `BOR` Host → Hub → Home. Gates 2 and 4 run at Borealis. One response.
5. **Opt-out.** The next Desert Sun attestation dies at gate 2. With suppression on, the provider sees a non-match.
6. **Payer switch.** She opts in at Meridian. Five years move (no denied PAs, no cost-sharing), with Provenance. The approved home-health PA shows up in Meridian’s Patient Access API.

**Done when** the inspector shows every hop of that afternoon, and you can name which module owns each one.

---

## Cross-cutting comparisons

Use these after the modules. They are where the regulations diverge.

**Lookback and exclusions**

| | Patient Access | Provider Access | Payer-to-Payer |
| --- | --- | --- | --- |
| How far back | DOS on/after 1 Jan 2016 | USCDI clinical + claims the rule requires | 5 years from the request |
| Denied prior auths | Included | Included | Excluded |
| Remittances and member cost-sharing | In the EOB the member sees | Stripped | Stripped |
| Consent | App grant (what the app may read) | Opt-out | Opt-in |

**Clocks**

- Patient Access clinical and PA data: ≤1 business day.
- PA decision: 72 hours expedited, 7 calendar days standard (from 2026-01-01; QHP issuers exempt from the clock).
- Specific denial reason: required from 2026-01-01.
- Prior Authorization API compliance: 1 Jan 2027.
- P2P: new payer starts within 1 week; old payer responds in 1 business day; concurrent exchange at least quarterly.

**Auth by caller**

- Member app: authorization code + PKCE, patient-scoped token.
- EHR, payer, Hub: Backend Services, `private_key_jwt`, plus UDAP NPI when a provider is the subject.
- UM vendor: API key.
- Directory and formulary: no token.

**Four Provider Access gates**

1. Token and client entitlement.
2. Match-time consent at the plan that holds the member (Home, when cross-plan).
3. Export-time consent re-check at the local plan.
4. Export-time re-check at the Home plan.

**Drug wall.** Formulary may say “PA required” (topic 2C). CMS-0057 ePA still does not carry that PA (topic 5). Pharmacy prior auth is NCPDP SCRIPT.

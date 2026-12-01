export type ProxyTraceEntry = {
  id: number;
  method: string;
  endpoint: string;
  status: number;
  durationMs: number;
  timestamp: string;
};

let traceSeq = 0;
const proxyTraces: ProxyTraceEntry[] = [];
const traceListeners = new Set<() => void>();

function sanitizeEndpoint(path: string): string {
  const [pathname, search] = path.split("?");
  if (!search) return pathname ?? path;
  const params = new URLSearchParams(search);
  const safeParams = new URLSearchParams();
  for (const [key, value] of params.entries()) {
    safeParams.set(key, key === "name" ? "***" : value);
  }
  return `${pathname}?${safeParams.toString()}`;
}

function recordTrace(method: string, path: string, status: number, durationMs: number) {
  proxyTraces.unshift({
    id: ++traceSeq,
    method,
    endpoint: sanitizeEndpoint(path),
    status,
    durationMs,
    timestamp: new Date().toISOString().slice(11, 19),
  });
  if (proxyTraces.length > 40) proxyTraces.length = 40;
  for (const listener of traceListeners) listener();
}

export function getProxyTraces(): readonly ProxyTraceEntry[] {
  return proxyTraces;
}

export function clearProxyTraces(): void {
  proxyTraces.length = 0;
  for (const listener of traceListeners) listener();
}

export function subscribeProxyTraces(listener: () => void): () => void {
  traceListeners.add(listener);
  return () => {
    traceListeners.delete(listener);
  };
}

export class FhirRequestError extends Error {
  readonly status: number;

  constructor(status: number) {
    super("FHIR request failed");
    this.status = status;
  }
}

export function fhirErrorMessage(error: unknown): string {
  if (error instanceof FhirRequestError) {
    if (error.status === 401 || error.status === 403) return "The FHIR server rejected the token.";
    if (error.status === 502 || error.status === 503) {
      return error.status === 503
        ? "Set FHIR_BASE_URL and FHIR_TOKEN in .env, then restart the app."
        : "The FHIR server could not be reached.";
    }
    return `The FHIR request failed (${error.status}).`;
  }
  return "The FHIR server could not be reached.";
}

async function fhirRequest(path: string, init?: { method?: string; body?: unknown }): Promise<Response> {
  const method = init?.method ?? "GET";
  const started = performance.now();
  try {
    const response = await fetch(path, {
      method,
      headers: init?.body === undefined ? { Accept: "application/fhir+json" } : { Accept: "application/fhir+json", "Content-Type": "application/fhir+json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });
    recordTrace(method, path, response.status, Math.round(performance.now() - started));
    return response;
  } catch {
    recordTrace(method, path, 502, Math.round(performance.now() - started));
    throw new FhirRequestError(502);
  }
}

async function readOk<T>(response: Response, accepted: number[]): Promise<T> {
  if (!accepted.includes(response.status)) throw new FhirRequestError(response.status);
  return (await response.json()) as T;
}

export async function searchBundle(path: string): Promise<fhir4.Bundle> {
  const response = await fhirRequest(path);
  return readOk<fhir4.Bundle>(response, [200]);
}

export async function readPatient(id: string): Promise<fhir4.Patient> {
  const response = await fhirRequest(`/fhir/Patient/${encodeURIComponent(id)}`);
  return readOk<fhir4.Patient>(response, [200]);
}

export async function createPatient(patient: fhir4.Patient): Promise<string | undefined> {
  const response = await fhirRequest("/fhir/Patient", { method: "POST", body: patient });
  const created = await readOk<fhir4.Patient>(response, [201, 200]);
  return created.id;
}

export async function updatePatient(patient: fhir4.Patient): Promise<void> {
  if (!patient.id) throw new FhirRequestError(400);
  const response = await fhirRequest(`/fhir/Patient/${encodeURIComponent(patient.id)}`, { method: "PUT", body: patient });
  if (response.status !== 200 && response.status !== 201) throw new FhirRequestError(response.status);
}

export async function readMedication(id: string): Promise<fhir4.Medication> {
  const response = await fhirRequest(`/fhir/Medication/${encodeURIComponent(id)}`);
  return readOk<fhir4.Medication>(response, [200]);
}

export async function searchAllBundles(path: string): Promise<fhir4.Bundle[]> {
  const bundles: fhir4.Bundle[] = [];
  const seen = new Set<string>();
  let next: string | null = path;
  while (next && !seen.has(next) && bundles.length < 100) {
    seen.add(next);
    const bundle = await searchBundle(next);
    bundles.push(bundle);
    const link = bundle.link?.find((item) => item.relation === "next")?.url;
    next = link ? proxyPath(link) : null;
  }
  return bundles;
}

function proxyPath(url: string): string {
  if (url.startsWith("/fhir")) return url;
  try {
    const parsed = new URL(url, "http://localhost");
    if (parsed.pathname.startsWith("/fhir")) return `${parsed.pathname}${parsed.search}`;
  } catch {
    return url;
  }
  return url;
}

export function patientsFromBundles(bundles: readonly fhir4.Bundle[]): fhir4.Patient[] {
  const patients: fhir4.Patient[] = [];
  for (const bundle of bundles) {
    for (const entry of bundle.entry ?? []) {
      const resource = entry.resource;
      if (resource?.resourceType === "Patient") patients.push(resource as fhir4.Patient);
    }
  }
  return patients;
}

export function resourceTypeFromProxyPath(pathname: string): string {
  const rest = pathname.replace(/^\/fhir\/?/, "");
  const segment = rest.split("/").filter(Boolean)[0] ?? "unknown";
  if (segment.startsWith("$")) return "operation";
  return segment;
}

function toProxyUrl(url: string, baseUrl: string): string | undefined {
  let parsed: URL;
  let base: URL;
  try {
    parsed = new URL(url);
    base = new URL(baseUrl);
  } catch {
    return undefined;
  }
  const prefix = base.pathname.replace(/\/$/, "");
  const path = parsed.pathname.replace(/\/$/, "") || "/";
  if (prefix !== "" && path !== prefix && !path.startsWith(`${prefix}/`)) return undefined;
  const rest = prefix === "" ? path : path.slice(prefix.length);
  const suffix = rest.startsWith("/") ? rest : `/${rest}`;
  return `/fhir${suffix === "/" ? "" : suffix}${parsed.search}`;
}

export function rewriteBundleUrls(body: string, baseUrl: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body;
  }
  if (!parsed || typeof parsed !== "object") return body;

  const bundle = parsed as {
    resourceType?: string;
    link?: { url?: string }[];
    entry?: { fullUrl?: string }[];
  };
  if (bundle.resourceType !== "Bundle") return body;

  let changed = false;
  const mapUrl = (url: string | undefined) => {
    if (!url) return url;
    const next = toProxyUrl(url, baseUrl);
    if (!next || next === url) return url;
    changed = true;
    return next;
  };

  for (const link of bundle.link ?? []) {
    const next = mapUrl(link.url);
    if (next !== undefined) link.url = next;
  }
  for (const entry of bundle.entry ?? []) {
    const next = mapUrl(entry.fullUrl);
    if (next !== undefined) entry.fullUrl = next;
  }

  return changed ? JSON.stringify(parsed) : body;
}

import { serve } from "bun";
import index from "./index.html";
import { resourceTypeFromProxyPath, rewriteBundleUrls } from "./fhir/proxy";

const baseUrl = process.env.FHIR_BASE_URL?.replace(/\/$/, "") ?? "";
const token = process.env.FHIR_TOKEN ?? "";
if (baseUrl === "" || token === "") {
  throw new Error("FHIR_BASE_URL and FHIR_TOKEN are required");
}

async function proxyFhir(request: Request): Promise<Response> {
  const incoming = new URL(request.url);
  const suffix = incoming.pathname.slice("/fhir".length);
  const target = `${baseUrl}${suffix}${incoming.search}`;
  const method = request.method;
  const hasBody = method !== "GET" && method !== "HEAD";
  const bodyBuffer = hasBody ? await request.arrayBuffer() : undefined;

  const call = (contentType: string) =>
    fetch(target, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/fhir+json",
        ...(hasBody ? { "Content-Type": contentType } : {}),
      },
      body: bodyBuffer,
    });

  let upstream: Response;
  try {
    upstream = await call("application/fhir+json");
    if (upstream.status === 415 && hasBody) {
      upstream = await call("application/json");
    }
  } catch {
    console.log(`[fhir] ${method} ${resourceTypeFromProxyPath(incoming.pathname)} 502`);
    return new Response(null, { status: 502 });
  }

  console.log(`[fhir] ${method} ${resourceTypeFromProxyPath(incoming.pathname)} ${upstream.status}`);
  const contentType = upstream.headers.get("content-type") ?? "application/fhir+json";
  const text = await upstream.text();
  const body = contentType.includes("json") ? rewriteBundleUrls(text, baseUrl) : text;
  return new Response(body, {
    status: upstream.status,
    headers: { "content-type": contentType },
  });
}

const server = serve({
  port: Number(process.env.PORT) || 3000,
  routes: {
    "/fhir": (request) => proxyFhir(request),
    "/fhir/*": (request) => proxyFhir(request),
    "/api/status": () => Response.json({ fhirConfigured: baseUrl !== "" && token !== "" }),
    "/*": index,
  },
  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: false,
  },
});

console.log(`Server running at ${server.url}`);

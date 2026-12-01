import { useEffect, useState } from "react";
import "./index.css";
import { AppShell, type NavSection } from "./components/AppShell";
import { OverviewScopeView } from "./components/OverviewScopeView";
import { ProxyArchitectureView } from "./components/ProxyArchitectureView";
import { getProxyTraces, patientsFromBundles, searchBundle, subscribeProxyTraces } from "./fhir/client";
import { PatientChart } from "./pages/PatientChart";
import { PatientList } from "./pages/PatientList";

type Screen =
  | { page: "list" }
  | { page: "chart"; id: string }
  | { page: "proxy" }
  | { page: "overview" };

function screenFromLocation(): Screen {
  if (typeof window === "undefined") return { page: "list" };
  const path = window.location.pathname;
  if (path === "/architecture" || path === "/proxy") return { page: "proxy" };
  if (path === "/overview" || path === "/scope") return { page: "overview" };
  const match = /^\/patient\/([^/]+)$/.exec(path);
  if (match?.[1]) {
    return { page: "chart", id: decodeURIComponent(match[1]) };
  }
  return { page: "list" };
}

function pathForScreen(screen: Screen): string {
  switch (screen.page) {
    case "list":
      return "/";
    case "chart":
      return `/patient/${encodeURIComponent(screen.id)}`;
    case "proxy":
      return "/architecture";
    case "overview":
      return "/overview";
  }
}

function navForScreen(screen: Screen): NavSection {
  switch (screen.page) {
    case "list":
      return "roster";
    case "chart":
      return "chart";
    case "proxy":
      return "proxy";
    case "overview":
      return "overview";
  }
}

export function App() {
  const [screen, setScreen] = useState<Screen>(() => screenFromLocation());
  const [lastPatientId, setLastPatientId] = useState<string | null>(() => {
    const initial = screenFromLocation();
    return initial.page === "chart" ? initial.id : null;
  });
  const [firstPatientId, setFirstPatientId] = useState<string | null>(null);
  const [patientCount, setPatientCount] = useState<number | null>(null);
  const [demoMode, setDemoMode] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [traceCount, setTraceCount] = useState(() => getProxyTraces().length);
  const [dark, setDark] = useState<boolean>(() => {
    if (typeof document === "undefined") return false;
    return document.documentElement.classList.contains("dark");
  });

  useEffect(() => {
    const onPopState = () => {
      const next = screenFromLocation();
      setScreen(next);
      if (next.page === "chart") setLastPatientId(next.id);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    return subscribeProxyTraces(() => {
      setTraceCount(getProxyTraces().length);
    });
  }, []);

  function navigate(next: Screen) {
    const path = pathForScreen(next);
    if (window.location.pathname !== path) {
      window.history.pushState(null, "", path);
    }
    if (next.page === "chart") setLastPatientId(next.id);
    setScreen(next);
  }

  async function handleNavClick(section: NavSection) {
    if (section === "roster") navigate({ page: "list" });
    else if (section === "proxy") navigate({ page: "proxy" });
    else if (section === "overview") navigate({ page: "overview" });
    else {
      const targetId = lastPatientId ?? firstPatientId;
      if (targetId) {
        navigate({ page: "chart", id: targetId });
        return;
      }
      try {
        const bundle = await searchBundle("/fhir/Patient?_count=1");
        const first = patientsFromBundles([bundle])[0]?.id;
        if (first) {
          setFirstPatientId(first);
          navigate({ page: "chart", id: first });
          return;
        }
      } catch {
        // fall through to roster
      }
      navigate({ page: "list" });
    }
  }

  function toggleDark() {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("chart-readiness-theme", next ? "dark" : "light");
    } catch {}
    setDark(next);
  }

  return (
    <AppShell
      activeNav={navForScreen(screen)}
      onNavigate={handleNavClick}
      patientCount={patientCount}
      activePatientId={lastPatientId ?? firstPatientId}
      demoMode={demoMode}
      onToggleDemoMode={() => setDemoMode((v) => !v)}
      dark={dark}
      onToggleDark={toggleDark}
      onRefresh={() => setRefreshKey((v) => v + 1)}
      traceCount={traceCount}
    >
      {screen.page === "list" ? (
        <PatientList
          onOpen={(id) => navigate({ page: "chart", id })}
          onOpenProxy={() => navigate({ page: "proxy" })}
          onOpenScope={() => navigate({ page: "overview" })}
          onRosterLoaded={(count, firstId) => {
            setPatientCount(count);
            if (firstId) setFirstPatientId(firstId);
          }}
          refreshKey={refreshKey}
          demoMode={demoMode}
        />
      ) : null}

      {screen.page === "chart" ? (
        <PatientChart
          id={screen.id}
          onBack={() => navigate({ page: "list" })}
          refreshKey={refreshKey}
          demoMode={demoMode}
        />
      ) : null}

      {screen.page === "proxy" ? <ProxyArchitectureView onBack={() => navigate({ page: "list" })} /> : null}

      {screen.page === "overview" ? <OverviewScopeView onBack={() => navigate({ page: "list" })} /> : null}
    </AppShell>
  );
}

export default App;

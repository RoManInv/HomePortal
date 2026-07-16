import { type FormEvent, useEffect, useState } from "react";

interface PhysicalServer {
  serverName: string;
  description: string | null;
  spec: string | null;
}

interface ServerWithPhysicalServer {
  serverName: string;
  physicalServerName: string | null;
}

interface ServiceEndpointWithIp {
  serverName: string;
  serviceName: string;
  port: number;
  domain: string | null;
  npmProxied: boolean | null;
  ip: string;
}

const collapsedRowCount = 3;
const collapsedSpecificationLineCount = 2;

function specificationLines(specification: string) {
  return specification
    .split(";")
    .flatMap((section) => section.split("//").map((text, index) => ({
      indentation: index === 0 ? 0 : 1,
      text: text.trim()
    })))
    .filter((line) => line.text.length > 0);
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { credentials: "include", ...options });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({ message: "Request failed" }));
    throw new Error(payload.message ?? "Request failed");
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

export function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [physicalServers, setPhysicalServers] = useState<PhysicalServer[]>([]);
  const [servers, setServers] = useState<ServerWithPhysicalServer[]>([]);
  const [serviceEndpoints, setServiceEndpoints] = useState<ServiceEndpointWithIp[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [physicalServersExpanded, setPhysicalServersExpanded] = useState(false);
  const [serversExpanded, setServersExpanded] = useState(false);
  const [serviceEndpointsExpanded, setServiceEndpointsExpanded] = useState(false);
  const [expandedSpecifications, setExpandedSpecifications] = useState<Record<string, boolean>>({});

  async function loadInventory() {
    const [nextPhysicalServers, nextServers, nextServiceEndpoints] = await Promise.all([
      request<PhysicalServer[]>("/api/v1/inventory/physical-servers"),
      request<ServerWithPhysicalServer[]>("/api/v1/inventory/servers"),
      request<ServiceEndpointWithIp[]>("/api/v1/inventory/service-endpoints")
    ]);
    setPhysicalServers(nextPhysicalServers);
    setServers(nextServers);
    setServiceEndpoints(nextServiceEndpoints);
  }

  useEffect(() => {
    void loadInventory().then(() => setAuthenticated(true)).catch(() => undefined);
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await request<void>("/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: form.get("username"), password: form.get("password") })
      });
      await loadInventory();
      setAuthenticated(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to sign in");
    }
  }

  async function createInventoryRecord(event: FormEvent<HTMLFormElement>, path: string) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setError("");
    setNotice("");
    try {
      const payload: Record<string, unknown> = Object.fromEntries(form.entries());
      if ("port" in payload) {
        payload.port = Number(payload.port);
      }
      if ("npmProxied" in payload) {
        payload.npmProxied = form.get("npmProxied") === "on";
      }
      for (const [key, value] of Object.entries(payload)) {
        if (value === "") {
          payload[key] = null;
        }
      }

      await request(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      formElement.reset();
      await loadInventory();
      setNotice("Record created.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create record");
    }
  }

  async function signOut() {
    await request<void>("/api/v1/auth/logout", { method: "POST" });
    setAuthenticated(false);
    setNotice("");
  }

  if (!authenticated) {
    return <main className="login-page">
      <section className="card shadow-sm login-card" aria-labelledby="portal-title">
        <div className="card-body p-4 p-md-5">
          <p className="text-uppercase text-secondary small fw-semibold mb-2">Private network inventory</p>
          <h1 id="portal-title" className="h2 mb-4">Home Portal</h1>
          <form className="vstack gap-3" onSubmit={signIn}>
            <label className="form-label mb-0">Username<input className="form-control mt-1" name="username" autoComplete="username" required /></label>
            <label className="form-label mb-0">Password<input className="form-control mt-1" name="password" type="password" autoComplete="current-password" required /></label>
            {error && <div className="alert alert-danger mb-0" role="alert">{error}</div>}
            <button className="btn btn-primary" type="submit">Sign in</button>
          </form>
        </div>
      </section>
    </main>;
  }

  return <main>
    <nav className="navbar navbar-dark bg-dark border-bottom border-secondary-subtle">
      <div className="container"><span className="navbar-brand mb-0 h1">Home Portal</span><button className="btn btn-outline-light btn-sm" onClick={() => void signOut()} type="button">Sign out</button></div>
    </nav>
    <div className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4"><div><p className="text-uppercase text-secondary small fw-semibold mb-1">Inventory console</p><h1 className="h2 mb-0">Home infrastructure</h1></div><div className="text-secondary small">{physicalServers.length} physical servers · {servers.length} servers · {serviceEndpoints.length} endpoints</div></div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      <div className="row g-4">
        <div className="col-12 col-xl-7">
          <section className="card mb-4"><div className="card-header fw-semibold">Physical servers</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Name</th><th>Description</th><th>Specification</th></tr></thead><tbody>{physicalServers.length === 0 ? <tr><td className="text-secondary" colSpan={3}>No physical servers recorded.</td></tr> : physicalServers.slice(0, physicalServersExpanded ? undefined : collapsedRowCount).map((record) => { const lines = record.spec ? specificationLines(record.spec) : []; const expanded = expandedSpecifications[record.serverName] ?? false; const visibleLines = expanded ? lines : lines.slice(0, collapsedSpecificationLineCount); return <tr key={record.serverName}><td className="fw-semibold">{record.serverName}</td><td>{record.description ?? "-"}</td><td>{lines.length === 0 ? "-" : <><div className="specification-lines">{visibleLines.map((line, index) => <span className="d-block" key={`${record.serverName}-${index}`} style={{ paddingInlineStart: `${line.indentation * 4}ch` }}>{line.text}</span>)}</div>{lines.length > collapsedSpecificationLineCount && <button aria-expanded={expanded} aria-label={expanded ? "Collapse specification" : "Expand specification"} className="btn btn-sm btn-outline-secondary specification-toggle" onClick={() => setExpandedSpecifications((current) => ({ ...current, [record.serverName]: !expanded }))} title={expanded ? "Collapse specification" : "Expand specification"} type="button">{expanded ? "∧" : "∨"}</button>}</>}</td></tr>; })}</tbody></table></div>{physicalServers.length > collapsedRowCount && <div className="card-footer bg-white"><button className="btn btn-sm btn-outline-secondary" onClick={() => setPhysicalServersExpanded((expanded) => !expanded)} type="button">{physicalServersExpanded ? "Collapse table" : `Show all ${physicalServers.length} entries`}</button></div>}</section>
          <section className="card mb-4"><div className="card-header fw-semibold">Servers</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Server</th><th>Physical server</th></tr></thead><tbody>{servers.length === 0 ? <tr><td className="text-secondary" colSpan={2}>No linked servers recorded.</td></tr> : servers.slice(0, serversExpanded ? undefined : collapsedRowCount).map((record) => <tr key={record.serverName}><td className="fw-semibold">{record.serverName}</td><td>{record.physicalServerName ?? "-"}</td></tr>)}</tbody></table></div>{servers.length > collapsedRowCount && <div className="card-footer bg-white"><button className="btn btn-sm btn-outline-secondary" onClick={() => setServersExpanded((expanded) => !expanded)} type="button">{serversExpanded ? "Collapse table" : `Show all ${servers.length} entries`}</button></div>}</section>
          <section className="card"><div className="card-header fw-semibold">Service endpoints</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Service</th><th>Server</th><th>Endpoint</th><th>Domain</th><th>Proxy</th></tr></thead><tbody>{serviceEndpoints.length === 0 ? <tr><td className="text-secondary" colSpan={5}>No service endpoints recorded.</td></tr> : serviceEndpoints.slice(0, serviceEndpointsExpanded ? undefined : collapsedRowCount).map((record) => <tr key={`${record.serverName}-${record.serviceName}-${record.port}`}><td>{record.serviceName}</td><td>{record.serverName}<div className="small text-secondary">{record.ip}</div></td><td>{record.port}</td><td>{record.domain ?? "-"}</td><td>{record.npmProxied ? "Yes" : "No"}</td></tr>)}</tbody></table></div>{serviceEndpoints.length > collapsedRowCount && <div className="card-footer bg-white"><button className="btn btn-sm btn-outline-secondary" onClick={() => setServiceEndpointsExpanded((expanded) => !expanded)} type="button">{serviceEndpointsExpanded ? "Collapse table" : `Show all ${serviceEndpoints.length} entries`}</button></div>}</section>
        </div>
        <div className="col-12 col-xl-5">
          <section className="card mb-4"><div className="card-header fw-semibold">Add physical server</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/physical-servers")}><div className="col-12"><label className="form-label">Name<input className="form-control" name="serverName" required /></label></div><div className="col-12"><label className="form-label">Description<input className="form-control" name="description" /></label></div><div className="col-12"><label className="form-label">Specification<input className="form-control" name="spec" /></label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create physical server</button></div></form></div></section>
          <section className="card mb-4"><div className="card-header fw-semibold">Add server</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/servers")}><div className="col-md-6"><label className="form-label">Name<input className="form-control" name="serverName" required /></label></div><div className="col-md-6"><label className="form-label">IP address<input className="form-control" name="ip" required /></label></div><div className="col-12"><label className="form-label">Physical server<input className="form-control" name="physicalServerName" list="physical-server-options" /></label><datalist id="physical-server-options">{physicalServers.map((record) => <option key={record.serverName} value={record.serverName} />)}</datalist></div><div className="col-12"><label className="form-label">Description<input className="form-control" name="description" /></label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create server</button></div></form></div></section>
          <section className="card mb-4"><div className="card-header fw-semibold">Add service</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/services")}><div className="col-md-6"><label className="form-label">Service ID<input className="form-control" name="serviceId" required /></label></div><div className="col-md-6"><label className="form-label">Name<input className="form-control" name="serviceName" required /></label></div><div className="col-12"><label className="form-label">Description<input className="form-control" name="description" /></label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create service</button></div></form></div></section>
          <section className="card"><div className="card-header fw-semibold">Add service endpoint</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/service-endpoints")}><div className="col-md-6"><label className="form-label">Server name<input className="form-control" name="serverName" required /></label></div><div className="col-md-6"><label className="form-label">Service ID<input className="form-control" name="serviceName" required /></label></div><div className="col-md-6"><label className="form-label">Port<input className="form-control" name="port" type="number" min="1" max="65535" required /></label></div><div className="col-md-6"><label className="form-label">Domain<input className="form-control" name="domain" /></label></div><div className="col-12 form-check ms-2"><input className="form-check-input" id="npmProxied" name="npmProxied" type="checkbox" /><label className="form-check-label" htmlFor="npmProxied">NPM proxied</label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create endpoint</button></div></form></div></section>
        </div>
      </div>
    </div>
  </main>;
}
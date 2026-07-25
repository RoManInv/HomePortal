import { type FormEvent, useEffect, useState } from "react";

interface PhysicalServer { serverName: string; description: string | null; spec: string | null; }
interface Server { serverName: string; physicalServerName: string | null; ip: string; description: string | null; }
interface Service { serviceId: string; serviceName: string; description: string | null; }
interface ServiceEndpointWithIp { serverName: string; serviceName: string; serviceDisplayName: string; port: number; domain: string | null; npmProxied: boolean | null; ipAddress: string; }
interface ServiceEndpointKey { serverName: string; serviceName: string; port: number; }
interface ServiceEndpointDraft extends ServiceEndpointKey { domain: string | null; npmProxied: boolean | null; ipAddress: string; }

const collapsedRowCount = 3;
const collapsedSpecificationLineCount = 2;

function specificationLines(specification: string) {
  return specification.split(";").flatMap((section) => section.split("//").map((text, index) => ({
    indentation: index === 0 ? 0 : 1,
    text: text.trim()
  }))).filter((line) => line.text.length > 0);
}

function payloadFromForm(form: FormData): Record<string, unknown> {
  const payload: Record<string, unknown> = Object.fromEntries(form.entries());
  if ("port" in payload) payload.port = Number(payload.port);
  if ("npmProxied" in payload) payload.npmProxied = form.get("npmProxied") === "on";
  for (const [key, value] of Object.entries(payload)) if (value === "") payload[key] = null;
  return payload;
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
  const [servers, setServers] = useState<Server[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [serviceEndpoints, setServiceEndpoints] = useState<ServiceEndpointWithIp[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [expandedSpecifications, setExpandedSpecifications] = useState<Record<string, boolean>>({});
  const [editingPhysicalServer, setEditingPhysicalServer] = useState<{ originalName: string; draft: PhysicalServer } | null>(null);
  const [editingServer, setEditingServer] = useState<{ originalName: string; draft: Server } | null>(null);
  const [editingService, setEditingService] = useState<{ originalId: string; draft: Service } | null>(null);
  const [editingServiceEndpoint, setEditingServiceEndpoint] = useState<{ originalKey: ServiceEndpointKey; draft: ServiceEndpointDraft } | null>(null);
  const [endpointServerName, setEndpointServerName] = useState("");
  const [useDifferentEndpointIp, setUseDifferentEndpointIp] = useState(false);
  const [endpointIpAddress, setEndpointIpAddress] = useState("");

  async function loadInventory() {
    const [nextPhysicalServers, nextServers, nextServices, nextServiceEndpoints] = await Promise.all([
      request<PhysicalServer[]>("/api/v1/inventory/physical-servers"), request<Server[]>("/api/v1/inventory/servers"),
      request<Service[]>("/api/v1/inventory/services"), request<ServiceEndpointWithIp[]>("/api/v1/inventory/service-endpoints")
    ]);
    setPhysicalServers(nextPhysicalServers); setServers(nextServers); setServices(nextServices); setServiceEndpoints(nextServiceEndpoints);
  }

  useEffect(() => { void loadInventory().then(() => setAuthenticated(true)).catch(() => undefined); }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await request<void>("/api/v1/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ username: form.get("username"), password: form.get("password") }) });
      await loadInventory(); setAuthenticated(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to sign in"); }
  }

  async function createInventoryRecord(event: FormEvent<HTMLFormElement>, path: string) {
    event.preventDefault(); const formElement = event.currentTarget; setError(""); setNotice("");
    try {
      await request(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payloadFromForm(new FormData(formElement))) });
      formElement.reset(); await loadInventory(); setNotice("Record created.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create record"); }
  }

  async function createServiceEndpoint(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const formElement = event.currentTarget;
    const defaultIpAddress = servers.find((server) => server.serverName === endpointServerName)?.ip ?? "";
    setError(""); setNotice("");
    try {
      const payload = payloadFromForm(new FormData(formElement));
      payload.serverName = endpointServerName;
      payload.ipAddress = useDifferentEndpointIp ? endpointIpAddress || defaultIpAddress : defaultIpAddress;
      await request("/api/v1/inventory/service-endpoints", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      formElement.reset(); setEndpointServerName(""); setUseDifferentEndpointIp(false); setEndpointIpAddress("");
      await loadInventory(); setNotice("Service endpoint created.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create service endpoint"); }
  }

  async function updateInventoryRecord(path: string, payload: object, successMessage: string) {
    setError(""); setNotice("");
    try {
      await request(path, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      await loadInventory(); setNotice(successMessage); return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update record"); return false; }
  }

  async function deleteInventoryRecord(recordLabel: string, path: string) {
    const confirmation = window.prompt(`Type "${recordLabel}" to permanently delete this record.`);
    if (confirmation === null) return;
    if (confirmation !== recordLabel) { setError("Confirmation did not match the record name. Nothing was deleted."); return; }
    setError(""); setNotice("");
    try {
      await request<void>(path, { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ confirmation }) });
      await loadInventory(); setNotice("Record deleted.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to delete record"); }
  }

  function serviceEndpointPath(key: ServiceEndpointKey) {
    return `/api/v1/inventory/service-endpoints/${encodeURIComponent(key.serverName)}/${encodeURIComponent(key.serviceName)}/${key.port}`;
  }

  async function signOut() { await request<void>("/api/v1/auth/logout", { method: "POST" }); setAuthenticated(false); setNotice(""); }
  function tableRows<T>(records: T[], tableName: string) { return expandedTables[tableName] ? records : records.slice(0, collapsedRowCount); }
  function tableToggle(tableName: string, count: number) { return count > collapsedRowCount && <div className="card-footer bg-white"><button className="btn btn-sm btn-outline-secondary" onClick={() => setExpandedTables((current) => ({ ...current, [tableName]: !current[tableName] }))} type="button">{expandedTables[tableName] ? "Collapse table" : `Show all ${count} entries`}</button></div>; }

  if (!authenticated) return <main className="login-page"><section className="card shadow-sm login-card"><div className="card-body p-4 p-md-5"><p className="text-uppercase text-secondary small fw-semibold mb-2">Private network inventory</p><h1 className="h2 mb-4">Home Portal</h1><form className="vstack gap-3" onSubmit={signIn}><label className="form-label mb-0">Username<input className="form-control mt-1" name="username" autoComplete="username" required /></label><label className="form-label mb-0">Password<input className="form-control mt-1" name="password" type="password" autoComplete="current-password" required /></label>{error && <div className="alert alert-danger mb-0">{error}</div>}<button className="btn btn-primary" type="submit">Sign in</button></form></div></section></main>;

  return <main>
    <nav className="navbar navbar-dark bg-dark border-bottom border-secondary-subtle"><div className="container"><span className="navbar-brand mb-0 h1">Home Portal</span><button className="btn btn-outline-light btn-sm" onClick={() => void signOut()} type="button">Sign out</button></div></nav>
    <div className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4"><div><p className="text-uppercase text-secondary small fw-semibold mb-1">Inventory console</p><h1 className="h2 mb-0">Home infrastructure</h1></div><div className="text-secondary small">{physicalServers.length} physical servers · {servers.length} servers · {services.length} services · {serviceEndpoints.length} endpoints</div></div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}{notice && <div className="alert alert-success" role="status">{notice}</div>}
      <div className="row g-4"><div className="col-12 col-xl-7">
        <section className="card mb-4"><div className="card-header fw-semibold">Physical servers</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Name</th><th>Description</th><th>Specification</th><th className="table-actions">Actions</th></tr></thead><tbody>{physicalServers.length === 0 ? <tr><td className="text-secondary" colSpan={4}>No physical servers recorded.</td></tr> : tableRows(physicalServers, "physicalServers").map((record) => { const editing = editingPhysicalServer?.originalName === record.serverName; const lines = record.spec ? specificationLines(record.spec) : []; const expanded = expandedSpecifications[record.serverName] ?? false; const visibleLines = expanded ? lines : lines.slice(0, collapsedSpecificationLineCount); return <tr key={record.serverName}><td>{editing ? <input className="form-control form-control-sm" value={editingPhysicalServer.draft.serverName} onChange={(event) => setEditingPhysicalServer((current) => current && ({ ...current, draft: { ...current.draft, serverName: event.target.value } }))} /> : <span className="fw-semibold">{record.serverName}</span>}</td><td>{editing ? <input className="form-control form-control-sm" value={editingPhysicalServer.draft.description ?? ""} onChange={(event) => setEditingPhysicalServer((current) => current && ({ ...current, draft: { ...current.draft, description: event.target.value || null } }))} /> : record.description ?? "-"}</td><td>{editing ? <textarea className="form-control form-control-sm" rows={3} value={editingPhysicalServer.draft.spec ?? ""} onChange={(event) => setEditingPhysicalServer((current) => current && ({ ...current, draft: { ...current.draft, spec: event.target.value || null } }))} /> : lines.length === 0 ? "-" : <><div className="specification-lines">{visibleLines.map((line, index) => <span className="d-block" key={`${record.serverName}-${index}`} style={{ paddingInlineStart: `${line.indentation * 4}ch` }}>{line.text}</span>)}</div>{lines.length > collapsedSpecificationLineCount && <button aria-expanded={expanded} className="btn btn-sm btn-outline-secondary specification-toggle" onClick={() => setExpandedSpecifications((current) => ({ ...current, [record.serverName]: !expanded }))} type="button">{expanded ? "^" : "v"}</button>}</>}</td><td className="table-actions">{editing ? <div className="btn-group btn-group-sm"><button className="btn btn-primary" onClick={() => void updateInventoryRecord(`/api/v1/inventory/physical-servers/${encodeURIComponent(editingPhysicalServer.originalName)}`, editingPhysicalServer.draft, "Physical server saved.").then((saved) => { if (saved) setEditingPhysicalServer(null); })} type="button">Save</button><button className="btn btn-outline-secondary" onClick={() => setEditingPhysicalServer(null)} type="button">Cancel</button></div> : <div className="btn-group btn-group-sm"><button className="btn btn-outline-primary" onClick={() => setEditingPhysicalServer({ originalName: record.serverName, draft: { ...record } })} type="button">Edit</button><button className="btn btn-outline-danger" onClick={() => void deleteInventoryRecord(record.serverName, `/api/v1/inventory/physical-servers/${encodeURIComponent(record.serverName)}`)} type="button">Delete</button></div>}</td></tr>; })}</tbody></table></div>{tableToggle("physicalServers", physicalServers.length)}</section>
        <section className="card mb-4"><div className="card-header fw-semibold">Servers</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Server</th><th>Physical server</th><th>IP</th><th>Description</th><th className="table-actions">Actions</th></tr></thead><tbody>{servers.length === 0 ? <tr><td className="text-secondary" colSpan={5}>No servers recorded.</td></tr> : tableRows(servers, "servers").map((record) => { const editing = editingServer?.originalName === record.serverName; return <tr key={record.serverName}><td>{editing ? <input className="form-control form-control-sm" value={editingServer.draft.serverName} onChange={(event) => setEditingServer((current) => current && ({ ...current, draft: { ...current.draft, serverName: event.target.value } }))} /> : <span className="fw-semibold">{record.serverName}</span>}</td><td>{editing ? <input className="form-control form-control-sm" list="physical-server-options" value={editingServer.draft.physicalServerName ?? ""} onChange={(event) => setEditingServer((current) => current && ({ ...current, draft: { ...current.draft, physicalServerName: event.target.value || null } }))} /> : record.physicalServerName ?? "-"}</td><td>{editing ? <input className="form-control form-control-sm" value={editingServer.draft.ip} onChange={(event) => setEditingServer((current) => current && ({ ...current, draft: { ...current.draft, ip: event.target.value } }))} /> : record.ip}</td><td>{editing ? <input className="form-control form-control-sm" value={editingServer.draft.description ?? ""} onChange={(event) => setEditingServer((current) => current && ({ ...current, draft: { ...current.draft, description: event.target.value || null } }))} /> : record.description ?? "-"}</td><td className="table-actions">{editing ? <div className="btn-group btn-group-sm"><button className="btn btn-primary" onClick={() => void updateInventoryRecord(`/api/v1/inventory/servers/${encodeURIComponent(editingServer.originalName)}`, editingServer.draft, "Server saved.").then((saved) => { if (saved) setEditingServer(null); })} type="button">Save</button><button className="btn btn-outline-secondary" onClick={() => setEditingServer(null)} type="button">Cancel</button></div> : <div className="btn-group btn-group-sm"><button className="btn btn-outline-primary" onClick={() => setEditingServer({ originalName: record.serverName, draft: { ...record } })} type="button">Edit</button><button className="btn btn-outline-danger" onClick={() => void deleteInventoryRecord(record.serverName, `/api/v1/inventory/servers/${encodeURIComponent(record.serverName)}`)} type="button">Delete</button></div>}</td></tr>; })}</tbody></table></div>{tableToggle("servers", servers.length)}</section>
        <datalist id="physical-server-options">{physicalServers.map((record) => <option key={record.serverName} value={record.serverName} />)}</datalist>
        <section className="card mb-4"><div className="card-header fw-semibold">Services</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Service ID</th><th>Name</th><th>Description</th><th className="table-actions">Actions</th></tr></thead><tbody>{services.length === 0 ? <tr><td className="text-secondary" colSpan={4}>No services recorded.</td></tr> : tableRows(services, "services").map((record) => { const editing = editingService?.originalId === record.serviceId; return <tr key={record.serviceId}><td>{editing ? <input className="form-control form-control-sm" value={editingService.draft.serviceId} onChange={(event) => setEditingService((current) => current && ({ ...current, draft: { ...current.draft, serviceId: event.target.value } }))} /> : <span className="fw-semibold">{record.serviceId}</span>}</td><td>{editing ? <input className="form-control form-control-sm" value={editingService.draft.serviceName} onChange={(event) => setEditingService((current) => current && ({ ...current, draft: { ...current.draft, serviceName: event.target.value } }))} /> : record.serviceName}</td><td>{editing ? <input className="form-control form-control-sm" value={editingService.draft.description ?? ""} onChange={(event) => setEditingService((current) => current && ({ ...current, draft: { ...current.draft, description: event.target.value || null } }))} /> : record.description ?? "-"}</td><td className="table-actions">{editing ? <div className="btn-group btn-group-sm"><button className="btn btn-primary" onClick={() => void updateInventoryRecord(`/api/v1/inventory/services/${encodeURIComponent(editingService.originalId)}`, editingService.draft, "Service saved.").then((saved) => { if (saved) setEditingService(null); })} type="button">Save</button><button className="btn btn-outline-secondary" onClick={() => setEditingService(null)} type="button">Cancel</button></div> : <div className="btn-group btn-group-sm"><button className="btn btn-outline-primary" onClick={() => setEditingService({ originalId: record.serviceId, draft: { ...record } })} type="button">Edit</button><button className="btn btn-outline-danger" onClick={() => void deleteInventoryRecord(record.serviceId, `/api/v1/inventory/services/${encodeURIComponent(record.serviceId)}`)} type="button">Delete</button></div>}</td></tr>; })}</tbody></table></div>{tableToggle("services", services.length)}</section>
        <section className="card"><div className="card-header fw-semibold">Service endpoints</div><div className="table-responsive"><table className="table table-hover mb-0"><thead><tr><th>Service</th><th>Server</th><th>IP address</th><th>Endpoint</th><th>Domain</th><th>Proxy</th><th className="table-actions">Actions</th></tr></thead><tbody>{serviceEndpoints.length === 0 ? <tr><td className="text-secondary" colSpan={7}>No service endpoints recorded.</td></tr> : tableRows(serviceEndpoints, "endpoints").map((record) => { const originalKey = { serverName: record.serverName, serviceName: record.serviceName, port: record.port }; const editing = editingServiceEndpoint?.originalKey.serverName === record.serverName && editingServiceEndpoint.originalKey.serviceName === record.serviceName && editingServiceEndpoint.originalKey.port === record.port; return <tr key={`${record.serverName}-${record.serviceName}-${record.port}`}><td>{editing ? <input className="form-control form-control-sm" value={editingServiceEndpoint.draft.serviceName} onChange={(event) => setEditingServiceEndpoint((current) => current && ({ ...current, draft: { ...current.draft, serviceName: event.target.value } }))} /> : <><span className="fw-semibold">{record.serviceDisplayName}</span><div className="small text-secondary">{record.serviceName}</div></>}</td><td>{editing ? <input className="form-control form-control-sm" list="server-options" value={editingServiceEndpoint.draft.serverName} onChange={(event) => setEditingServiceEndpoint((current) => current && ({ ...current, draft: { ...current.draft, serverName: event.target.value } }))} /> : record.serverName}</td><td>{editing ? <input className="form-control form-control-sm" value={editingServiceEndpoint.draft.ipAddress} onChange={(event) => setEditingServiceEndpoint((current) => current && ({ ...current, draft: { ...current.draft, ipAddress: event.target.value } }))} /> : record.ipAddress}</td><td>{editing ? <input className="form-control form-control-sm" max="65535" min="1" type="number" value={editingServiceEndpoint.draft.port} onChange={(event) => setEditingServiceEndpoint((current) => current && ({ ...current, draft: { ...current.draft, port: Number(event.target.value) } }))} /> : record.port}</td><td>{editing ? <input className="form-control form-control-sm" value={editingServiceEndpoint.draft.domain ?? ""} onChange={(event) => setEditingServiceEndpoint((current) => current && ({ ...current, draft: { ...current.draft, domain: event.target.value || null } }))} /> : record.domain ?? "-"}</td><td>{editing ? <input checked={editingServiceEndpoint.draft.npmProxied ?? false} className="form-check-input" onChange={(event) => setEditingServiceEndpoint((current) => current && ({ ...current, draft: { ...current.draft, npmProxied: event.target.checked } }))} type="checkbox" /> : record.npmProxied ? "Yes" : "No"}</td><td className="table-actions">{editing ? <div className="btn-group btn-group-sm"><button className="btn btn-primary" onClick={() => void updateInventoryRecord(serviceEndpointPath(editingServiceEndpoint.originalKey), editingServiceEndpoint.draft, "Service endpoint saved.").then((saved) => { if (saved) setEditingServiceEndpoint(null); })} type="button">Save</button><button className="btn btn-outline-secondary" onClick={() => setEditingServiceEndpoint(null)} type="button">Cancel</button></div> : <div className="btn-group btn-group-sm"><button className="btn btn-outline-primary" onClick={() => setEditingServiceEndpoint({ originalKey, draft: { ...originalKey, domain: record.domain, npmProxied: record.npmProxied, ipAddress: record.ipAddress } })} type="button">Edit</button><button className="btn btn-outline-danger" onClick={() => void deleteInventoryRecord(`${record.serverName}/${record.serviceName}:${record.port}`, serviceEndpointPath(originalKey))} type="button">Delete</button></div>}</td></tr>; })}</tbody></table></div>{tableToggle("endpoints", serviceEndpoints.length)}</section>
      </div><div className="col-12 col-xl-5">
        <section className="card mb-4"><div className="card-header fw-semibold">Add physical server</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/physical-servers")}><div className="col-12"><label className="form-label">Name<input className="form-control" name="serverName" required /></label></div><div className="col-12"><label className="form-label">Description<input className="form-control" name="description" /></label></div><div className="col-12"><label className="form-label">Specification<textarea className="form-control" name="spec" rows={3} /></label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create physical server</button></div></form></div></section>
        <section className="card mb-4"><div className="card-header fw-semibold">Add server</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/servers")}><div className="col-md-6"><label className="form-label">Name<input className="form-control" name="serverName" required /></label></div><div className="col-md-6"><label className="form-label">IP address<input className="form-control" name="ip" required /></label></div><div className="col-12"><label className="form-label">Physical server<input className="form-control" name="physicalServerName" list="physical-server-options" /></label></div><div className="col-12"><label className="form-label">Description<input className="form-control" name="description" /></label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create server</button></div></form></div></section>
        <section className="card mb-4"><div className="card-header fw-semibold">Add service</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createInventoryRecord(event, "/api/v1/inventory/services")}><div className="col-md-6"><label className="form-label">Service ID<input className="form-control" name="serviceId" required /></label></div><div className="col-md-6"><label className="form-label">Name<input className="form-control" name="serviceName" required /></label></div><div className="col-12"><label className="form-label">Description<input className="form-control" name="description" /></label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create service</button></div></form></div></section>
        <section className="card"><div className="card-header fw-semibold">Add service endpoint</div><div className="card-body"><form className="row g-3" onSubmit={(event) => void createServiceEndpoint(event)}><div className="col-md-6"><label className="form-label">Server name<input className="form-control" list="server-options" name="serverName" onChange={(event) => setEndpointServerName(event.target.value)} required value={endpointServerName} /></label><datalist id="server-options">{servers.map((server) => <option key={server.serverName} value={server.serverName} />)}</datalist></div><div className="col-md-6"><label className="form-label">Service ID<input className="form-control" name="serviceName" required /></label></div><div className="col-md-6"><label className="form-label">Port<input className="form-control" name="port" type="number" min="1" max="65535" required /></label></div><div className="col-md-6"><label className="form-label">Domain<input className="form-control" name="domain" /></label></div><div className="col-12 form-check ms-2"><input checked={useDifferentEndpointIp} className="form-check-input" id="useDifferentEndpointIp" onChange={(event) => setUseDifferentEndpointIp(event.target.checked)} type="checkbox" /><label className="form-check-label" htmlFor="useDifferentEndpointIp">Use different IP address</label></div><div className="col-12"><label className="form-label">IP address<input className={`form-control ${useDifferentEndpointIp ? "" : "endpoint-ip-default"}`} disabled={!useDifferentEndpointIp} onChange={(event) => setEndpointIpAddress(event.target.value)} placeholder={servers.find((server) => server.serverName === endpointServerName)?.ip ?? ""} value={useDifferentEndpointIp ? endpointIpAddress : servers.find((server) => server.serverName === endpointServerName)?.ip ?? ""} /></label></div><div className="col-12 form-check ms-2"><input className="form-check-input" id="npmProxied" name="npmProxied" type="checkbox" /><label className="form-check-label" htmlFor="npmProxied">NPM proxied</label></div><div className="col-12"><button className="btn btn-primary" type="submit">Create endpoint</button></div></form></div></section>
      </div></div>
    </div>
  </main>;
}
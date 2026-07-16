import { type FormEvent, useEffect, useState } from "react";
import type { Host, InventorySummary } from "@home-portal/contracts";

const emptySummary: InventorySummary = { hosts: 0, domains: 0, addresses: 0, endpoints: 0 };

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
  const [summary, setSummary] = useState<InventorySummary>(emptySummary);
  const [hosts, setHosts] = useState<Host[]>([]);
  const [error, setError] = useState("");

  async function loadInventory() {
    const [nextSummary, nextHosts] = await Promise.all([
      request<InventorySummary>("/api/v1/inventory/summary"),
      request<Host[]>("/api/v1/inventory/hosts")
    ]);
    setSummary(nextSummary);
    setHosts(nextHosts);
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

  async function addHost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    try {
      await request<Host>("/api/v1/inventory/hosts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: form.get("name"), description: form.get("description") || undefined })
      });
      event.currentTarget.reset();
      await loadInventory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to add host");
    }
  }

  if (!authenticated) {
    return <main className="sign-in-shell">
      <section className="sign-in" aria-labelledby="portal-title">
        <p className="eyebrow">Private network inventory</p>
        <h1 id="portal-title">Home Portal</h1>
        <form onSubmit={signIn}>
          <label>Username<input name="username" autoComplete="username" required /></label>
          <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button type="submit">Sign in</button>
        </form>
      </section>
    </main>;
  }

  return <main className="portal-shell">
    <header className="topbar"><div><p className="eyebrow">Private network inventory</p><h1>Home Portal</h1></div><span className="status">LAN connected</span></header>
    <section className="summary" aria-label="Inventory summary">
      {Object.entries(summary).map(([label, value]) => <div className="metric" key={label}><strong>{value}</strong><span>{label}</span></div>)}
    </section>
    <section className="inventory" aria-labelledby="hosts-title">
      <div className="section-heading"><div><p className="eyebrow">Inventory</p><h2 id="hosts-title">Hosts</h2></div><span>{hosts.length} recorded</span></div>
      <div className="host-grid">
        <form className="add-host" onSubmit={addHost}>
          <h3>Add host</h3>
          <label>Name<input name="name" placeholder="nas-01" required /></label>
          <label>Description<textarea name="description" placeholder="Storage server" rows={3} /></label>
          <button type="submit">Add host</button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>
        <div className="host-list">
          {hosts.length === 0 ? <p className="empty">No hosts recorded yet.</p> : hosts.map((host) => <article className="host" key={host.id}><h3>{host.name}</h3><p>{host.description || "No description"}</p><time dateTime={host.updatedAt}>Updated {new Date(host.updatedAt).toLocaleDateString()}</time></article>)}
        </div>
      </div>
    </section>
  </main>;
}
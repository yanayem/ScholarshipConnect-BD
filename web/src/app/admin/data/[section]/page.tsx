"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { request, post } from "@/lib/operations";
import { useAuth } from "@/context/AuthContext";

const pages = {
  acquisition: "Data acquisition",
  quality: "Quality & review",
  workflows: "Workflow monitor",
  graph: "Knowledge graph",
  analytics: "Advanced analytics",
  models: "AI performance",
  webhooks: "Webhooks",
  exports: "Export & reports",
};
type Award = {
  title: string;
  country: string;
  provider: string;
  id: number;
  level: string;
  deadline: string;
  official_link: string;
};
type Source = {
  _id: string;
  name: string;
  method: string;
  url: string;
  verified: boolean;
  enabled: boolean;
  scheduled: boolean;
  preferred: string;
  selectors: Record<string, string>;
  listing?: string;
  next_page?: string;
  load_more?: string;
  delay: number;
  pages: number;
  limit: number;
  timeout: number;
};
type RecordItem = {
  _id: string;
  record: {
    title: string;
    warnings: string[];
    source_url: string;
    completeness: number;
  };
  match?: { title: string; ref: string; changes: string[] };
};
type Counts = Record<string, number>;
type Run = {
  dry: boolean;
  _id: string;
  started: string;
  state: string;
  method: string;
  source: string;
  stats: Counts;
  elapsed_ms: number;
  errors: unknown[];
  event_errors?: string[];
  preview?: RecordItem[];
};
type Data = {
  sources: Source[];
  queue: RecordItem[];
  runs: Run[];
  states: Counts;
  warnings: Counts;
  analytics: {
    active: number;
    missing_link: number;
    missing_deadline: number;
    groups: Record<string, [string, number][]>;
    graph: Award[];
  };
  providers: Record<string, boolean>;
  metrics: {
    model: string;
    provider: string;
    success: boolean;
    duration_ms: number;
    input_tokens: number;
    output_tokens: number;
    timestamp: number;
  }[];
};
type Hook = {
  id: number;
  name: string;
  url: string;
  dry_run: boolean;
  is_active: boolean;
};
type Delivery = {
  id: number;
  endpoint: string;
  event_type: string;
  status: string;
  attempts: number;
  response_status: number;
};
const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 min-w-0";
const input =
  "block mt-1 w-full rounded-xl border border-slate-300 p-2.5 bg-white font-normal";
const button =
  "bg-primary text-white font-semibold rounded-xl px-4 py-2.5 disabled:opacity-50 hover:brightness-95";
const secondary =
  "border border-teal-600 text-teal-800 rounded-xl px-4 py-2 bg-white hover:bg-teal-50";
const code =
  "max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-3 text-xs";
function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return rows.length ? (
    <div className="space-y-3">
      {rows.map(([name, n]) => (
        <div key={name}>
          <div className="flex justify-between gap-2">
            <span>{name.replaceAll("_", " ")}</span>
            <b>{n}</b>
          </div>
          <div className="mt-1 h-2 rounded bg-slate-100">
            <div
              className="h-2 bg-primary rounded"
              style={{ width: (100 * n) / max + "%" }}
            />
          </div>
        </div>
      ))}
    </div>
  ) : (
    <p>No observations yet.</p>
  );
}
function Runs({ runs }: { runs: Run[] }) {
  return (
    <section className={panel}>
      <h2>Latest ingestion runs</h2>
      {!runs.length && <p>No saved runs yet. Previews are temporary.</p>}
      {runs.map((r) => (
        <details key={r._id}>
          <summary className="cursor-pointer">
            <b>{r.source}</b> · {r.method} · {r.state} · {r.stats.valid || 0}{" "}
            staged · {r.stats.duplicates || 0} repeated ·{" "}
            {new Date(r.started).toLocaleString()}
          </summary>
          <pre className={code}>{JSON.stringify(r, null, 2)}</pre>
        </details>
      ))}
    </section>
  );
}
function Graph({ rows }: { rows: Award[] }) {
  const [id, setId] = useState("");
  const a = rows.find((x) => String(x.id) === id) || rows[0];
  if (!a) return <p>No active scholarships yet.</p>;
  return (
    <section className={panel}>
      <h2>Explore scholarship relationships</h2>
      <label>
        Active award · up to 500 records
        <select
          className={input}
          value={a.id}
          onChange={(e) => setId(e.target.value)}
        >
          {rows.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title}
            </option>
          ))}
        </select>
      </label>
      <div className="rounded-xl bg-teal-50 text-center p-5">
        <Link
          className="font-bold text-teal-900 underline"
          href={"/scholarships/" + a.id}
        >
          {a.title}
        </Link>
        <svg viewBox="0 0 600 60" aria-hidden="true">
          <path
            d="M300 0 L300 20 L100 60 M300 20 L300 60 M300 20 L500 60"
            fill="none"
            stroke="#2A9D8F"
            strokeWidth="2"
          />
        </svg>
        <div className="grid grid-cols-3 gap-2">
          {(["provider", "country", "level"] as const).map((k) => (
            <div key={k} className="rounded-xl bg-white p-2 break-words">
              <small>{k}</small>
              <p className="font-semibold">{a[k] || "Unknown"}</p>
              {rows
                .filter((r) => r[k] && r[k] === a[k] && r.id !== a.id)
                .slice(0, 6)
                .map((r) => (
                  <button
                    className="block text-xs text-teal-700 underline mt-3"
                    key={r.id}
                    onClick={() => setId(String(r.id))}
                  >
                    {r.title}
                  </button>
                ))}
            </div>
          ))}
        </div>
      </div>
      <p>
        Select another award under a shared attribute to follow that
        relationship.
      </p>
    </section>
  );
}
export default function DataPage() {
  const { section } = useParams<{ section: keyof typeof pages }>();
  const { user } = useAuth();
  const [data, setData] = useState<Data>();
  const [source, setSource] = useState<Source>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<Run>();
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [quality, setQuality] = useState(false);
  const refresh = useCallback(async () => {
    if (section === "webhooks") {
      setHooks(await (await request("webhooks/endpoints/")).json());
      setDeliveries(await (await request("webhooks/deliveries/")).json());
    }
    setData(await (await request("acquisition/")).json());
  }, [section]);
  useEffect(() => {
    if (!user?.is_staff) return;
    const timer = setTimeout(() => void refresh().catch((e) => setError(e.message)), 0);
    return () => clearTimeout(timer);
  }, [user, refresh]);
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void act(async () => {
      const values = Object.fromEntries(f.entries());
      const config = {
        ...values,
        selectors: JSON.parse(String(values.selectors)),
        listing: values.listing || null,
        next_page: values.next_page || null,
        load_more: values.load_more || null,
        terms_approved: f.has("terms_approved"),
        verified: f.has("verified"),
        enabled: f.has("enabled"),
        scheduled: f.has("scheduled"),
      };
      await post("acquisition/", { action: "register", source: config });
      setNotice("Source saved. URL and method identify each registration.");
      setSource(undefined);
    });
  }
  if (!user?.is_staff) return null;
  return (
    <main className="max-w-6xl mx-auto space-y-5 px-4 py-7 text-sm text-slate-700 [&_h2]:font-bold [&_h2]:text-base [&_h2]:text-slate-900 [&_label]:font-medium">
      <div className="flex justify-between items-center">
        <div>
          <p className="text-xs tracking-widest uppercase font-bold text-teal-700">
            Data operations
          </p>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">
            {pages[section] || "Select a tool"}
          </h1>
        </div>
        <button
          disabled={busy}
          className={secondary}
          onClick={() => act(async () => {})}
        >
          Refresh
        </button>
      </div>
      <nav className="flex flex-wrap gap-2">
        {Object.entries(pages).map(([id, title]) => (
          <Link
            aria-current={id === section ? "page" : undefined}
            className={section === id ? button : secondary}
            href={"/admin/data/" + id}
            key={id}
          >
            {title}
          </Link>
        ))}
      </nav>
      {error && (
        <p role="alert" className="bg-red-50 text-red-800 rounded-xl p-4">
          {error}
        </p>
      )}
      {(busy || (!data && !error)) && <p role="status">Working…</p>}
      {notice && (
        <p role="status" className="text-teal-800">
          {notice}
        </p>
      )}
      {data && (
        <fieldset disabled={busy} className="space-y-5 min-w-0">
          {section === "acquisition" && (
            <>
              <section className={panel}>
                <h2>Registered sources · {data.sources.length}</h2>
                {data.sources.map((s) => (
                  <form
                    className="border-t pt-3 space-y-2"
                    key={s._id}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const dry =
                        (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                          "value",
                        ) !== "write";
                      if (!dry && !confirm("Stage records for review?")) return;
                      f.set("action", "run");
                      f.set("id", s._id);
                      f.set("dry", String(dry));
                      void act(async () => {
                        setPreview(await post("acquisition/", f));
                      });
                    }}
                  >
                    <p>
                      <b>{s.name}</b> · {s.method} ·{" "}
                      {s.verified ? "Verified source" : "Unverified"} ·{" "}
                      {s.enabled
                        ? s.scheduled
                          ? "Scheduled"
                          : "Manual"
                        : "Paused"}
                    </p>
                    <p className="break-all">{s.url}</p>
                    {s.method === "document" && (
                      <input
                        type="file"
                        name="file"
                        accept=".csv,.json,.html,.md,.xlsx,.xml,.pdf"
                      />
                    )}
                    <div className="flex gap-2 flex-wrap">
                      <button
                        className={secondary}
                        type="button"
                        onClick={() => setSource(s)}
                      >
                        Edit
                      </button>
                      <button
                        disabled={!s.enabled}
                        className={secondary}
                        value="dry"
                      >
                        Dry run
                      </button>
                      <button
                        disabled={!s.enabled}
                        className={button}
                        value="write"
                      >
                        Stage for review
                      </button>
                    </div>
                  </form>
                ))}
                {!data.sources.length && (
                  <p>Register an authorized source below to start.</p>
                )}
              </section>
              {preview && (
                <section className={panel}>
                  <h2>
                    {preview.dry ? "Dry run" : "Ingestion"} · {preview.state}
                  </h2>
                  <Bars rows={Object.entries(preview.stats)} />
                  <pre className={code}>
                    {JSON.stringify(
                      { errors: preview.errors, preview: preview.preview },
                      null,
                      2,
                    )}
                  </pre>
                </section>
              )}
              <form
                key={source?._id || "new"}
                className={panel}
                onSubmit={save}
              >
                <h2>{source ? "Edit " + source.name : "Register a source"}</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <label>
                    Name
                    <input
                      required
                      className={input}
                      name="name"
                      defaultValue={source?.name}
                    />
                  </label>
                  <label>
                    HTTPS source URL
                    <input
                      required
                      readOnly={!!source}
                      type="url"
                      name="url"
                      className={input}
                      defaultValue={source?.url}
                    />
                  </label>
                  <label>
                    Method
                    <select
                      className={input}
                      name="method"
                      defaultValue={source?.method}
                    >
                      {(source
                        ? [source.method]
                        : [
                            "beautifulsoup",
                            "scrapy",
                            "playwright",
                            "llm",
                            "document",
                          ]
                      ).map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Preferred provider for LLM extraction
                    <select
                      className={input}
                      name="preferred"
                      defaultValue={source?.preferred}
                    >
                      {Object.keys(data.providers).map((m) => (
                        <option key={m}>{m}</option>
                      ))}
                    </select>
                  </label>
                  {(["listing", "next_page", "load_more"] as const).map((k) => (
                    <label key={k}>
                      {k.replace("_", " ")} CSS
                      <input
                        name={k}
                        className={input}
                        defaultValue={source?.[k] || ""}
                      />
                    </label>
                  ))}
                  {(["limit", "pages", "delay", "timeout"] as const).map(
                    (k) => (
                      <label key={k}>
                        {k}{" "}
                        {["delay", "timeout"].includes(k) ? "(seconds)" : ""}
                        <input
                          name={k}
                          type="number"
                          required
                          step="any"
                          className={input}
                          defaultValue={
                            source?.[k] ??
                            { limit: 10, pages: 2, delay: 1, timeout: 12 }[k]
                          }
                        />
                      </label>
                    ),
                  )}
                </div>
                <label>
                  Detail selectors (JSON)
                  <textarea
                    name="selectors"
                    className={input}
                    defaultValue={JSON.stringify(
                      source?.selectors || {
                        title: "h1",
                        description: "main p",
                      },
                    )}
                  />
                </label>
                <p>
                  Leave listing blank for a single page. Only use LLM mode if
                  the provider may process this public content.
                </p>
                {(
                  [
                    "enabled",
                    "scheduled",
                    "verified",
                    "terms_approved",
                  ] as const
                ).map((k) => (
                  <label className="block" key={k}>
                    <input
                      type="checkbox"
                      name={k}
                      required={k === "terms_approved"}
                      defaultChecked={
                        k === "terms_approved"
                          ? false
                          : (source?.[k] ?? k === "enabled")
                      }
                    />{" "}
                    {k === "terms_approved"
                      ? "I verified permission and the site terms"
                      : k}
                  </label>
                ))}
                <button className={button}>Save source</button>{" "}
                {source && (
                  <button
                    type="button"
                    className={secondary}
                    onClick={() => setSource(undefined)}
                  >
                    Cancel
                  </button>
                )}
              </form>
              <Runs runs={data.runs} />
            </>
          )}
          {section === "quality" && (
            <>
              <div className="grid sm:grid-cols-2 gap-4">
                <section className={panel}>
                  <h2>All observations</h2>
                  <Bars rows={Object.entries(data.states)} />
                </section>
                <section className={panel}>
                  <h2>Warnings in latest 50 pending records</h2>
                  <Bars rows={Object.entries(data.warnings)} />
                </section>
              </div>
              {!data.queue.length && <p>Review queue is empty.</p>}
              {data.queue.map((item) => (
                <section key={item._id} className={panel}>
                  <h2>
                    {item.record.title} ·{" "}
                    {Math.round(item.record.completeness * 100)}% complete
                  </h2>
                  <a
                    className="text-primary underline break-all"
                    href={item.record.source_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Check original source
                  </a>
                  <p className="text-amber-800">
                    {item.record.warnings.join(" · ")}
                  </p>
                  {item.match && (
                    <p>
                      Possible duplicate of {item.match.title} ({item.match.ref}
                      ). Changed fields:{" "}
                      {item.match.changes.join(", ") || "None"}
                    </p>
                  )}
                  <details>
                    <summary>Fields and source evidence</summary>
                    <pre className={code}>
                      {JSON.stringify(item.record, null, 2)}
                    </pre>
                  </details>
                  <button
                    className={secondary}
                    onClick={() => {
                      if (confirm("Reject this record?"))
                        void act(async () => {
                          await post("acquisition/", {
                            action: "review",
                            decision: "reject",
                            id: item._id,
                          });
                        });
                    }}
                  >
                    Reject
                  </button>{" "}
                  <button
                    className={button}
                    onClick={() => {
                      if (
                        confirm(
                          "I verified the source, eligibility, funding and deadline. Publish this distinct program?",
                        )
                      )
                        void act(async () => {
                          await post("acquisition/", {
                            action: "review",
                            decision: "approve",
                            id: item._id,
                            distinct: !!item.match,
                            verified: true,
                          });
                          setNotice("Published to scholarships.");
                        });
                    }}
                  >
                    Verify & publish
                  </button>
                </section>
              ))}
            </>
          )}
          {section === "workflows" && (
            <>
              <section className={panel}>
                <h2>Enabled for signed scheduled collection</h2>
                {data.sources
                  .filter((s) => s.scheduled && s.enabled)
                  .map((s) => (
                    <p key={s._id}>
                      {s.name} · {s.method}
                    </p>
                  ))}
                <p>
                  Runs are recorded by Django. Scheduling requires workflow 05
                  in n8n.
                </p>
              </section>
              <Runs runs={data.runs} />
            </>
          )}
          {section === "graph" && <Graph rows={data.analytics.graph} />}
          {section === "analytics" && (
            <>
              <section className={panel}>
                <h2>{data.analytics.active} active scholarships</h2>
                <p>
                  {data.analytics.missing_deadline} missing deadlines ·{" "}
                  {data.analytics.missing_link} missing links
                </p>
              </section>
              <div className="grid md:grid-cols-3 gap-4">
                {Object.entries(data.analytics.groups).map(([k, v]) => (
                  <section key={k} className={panel}>
                    <h2>By {k} · top 20</h2>
                    <Bars rows={v} />
                  </section>
                ))}
              </div>
            </>
          )}
          {section === "models" && (
            <>
              <section className={panel}>
                <h2>Extraction providers</h2>
                {Object.entries(data.providers).map(([k, v]) => (
                  <p key={k}>
                    {k} · {v ? "Key configured" : "No primary key"}
                  </p>
                ))}
                <Link
                  className="text-primary underline"
                  href="/admin/data/acquisition"
                >
                  Edit provider per LLM source
                </Link>
              </section>
              <section className={panel}>
                <h2>Recent provider calls · up to 100</h2>
                <Bars
                  rows={data.metrics
                    .slice(0, 12)
                    .map((r, i) => [
                      String(i + 1) +
                        " · " +
                        r.provider +
                        " · " +
                        r.model +
                        " · " +
                        (r.success ? "OK" : "failed") +
                        " · ms",
                      r.duration_ms,
                    ])}
                />
                {data.metrics.map((r, i) => (
                  <p key={i}>
                    {new Date(r.timestamp * 1000).toLocaleString()} · {r.model}{" "}
                    · {r.input_tokens + r.output_tokens || "Unknown"} tokens
                  </p>
                ))}
              </section>
            </>
          )}
          {section === "webhooks" && (
            <>
              <form
                className={panel}
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const f = new FormData(form);
                  void act(async () => {
                    await post("webhooks/endpoints/", {
                      name: f.get("name"),
                      url: f.get("url"),
                      secret: f.get("secret"),
                      dry_run: f.has("dry"),
                      events: [
                        "ingestion.validated",
                        "ingestion.duplicate",
                        "ingestion.completed",
                        "ingestion.failed",
                        "data_quality.alert",
                      ],
                    });
                    form.reset();
                  });
                }}
              >
                <h2>Subscribe to ingestion events</h2>
                <input
                  className={input}
                  name="name"
                  required
                  placeholder="Name"
                />
                <input
                  type="url"
                  pattern="https://.*"
                  name="url"
                  className={input}
                  required
                  placeholder="HTTPS receiver"
                />
                <input
                  className={input}
                  name="secret"
                  type="password"
                  required
                  minLength={24}
                  placeholder="Signing secret (24+ characters)"
                />
                <label>
                  <input type="checkbox" name="dry" defaultChecked /> Dry run
                </label>{" "}
                <button className={button}>Register</button>
              </form>
              <section className={panel}>
                <h2>Endpoints</h2>
                {hooks.map((h) => (
                  <p key={h.id}>
                    {h.name} · {h.dry_run ? "Dry run" : "Live"} ·{" "}
                    {h.is_active ? "Active" : "Paused"}{" "}
                    <button
                      className={secondary}
                      onClick={() =>
                        act(async () => {
                          await post("webhooks/endpoints/", { toggle: h.id });
                        })
                      }
                    >
                      {h.is_active ? "Pause" : "Resume"}
                    </button>
                  </p>
                ))}
                <h2>Delivery log</h2>
                {deliveries.map((d) => (
                  <p key={d.id}>
                    {d.endpoint} · {d.event_type} · {d.status} · {d.attempts}{" "}
                    attempts{" "}
                    {d.status === "FAILED" && (
                      <button
                        className={secondary}
                        onClick={() =>
                          act(async () => {
                            await post(
                              "webhooks/deliveries/" + d.id + "/retry/",
                              {},
                            );
                          })
                        }
                      >
                        Retry
                      </button>
                    )}
                  </p>
                ))}
              </section>
            </>
          )}
          {section === "exports" && (
            <form
              className={panel}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void act(async () => {
                  const fmt = String(f.get("export_format"));
                  const r = await request(
                    "scholarships/export/" +
                      (quality ? "data-quality/" : "") +
                      "?" +
                      new URLSearchParams(
                        f as unknown as Record<string, string>,
                      ),
                  );
                  const link = document.createElement("a");
                  link.href = URL.createObjectURL(await r.blob());
                  link.download =
                    (quality ? "quality" : "scholarships") + "." + fmt;
                  link.click();
                  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
                  setNotice("Download started.");
                });
              }}
            >
              <h2>Download up to 500 records</h2>
              <label>
                <input
                  type="checkbox"
                  checked={quality}
                  onChange={(e) => setQuality(e.target.checked)}
                />{" "}
                Data quality issues only
              </label>
              {!quality && (
                <>
                  <input
                    name="country"
                    className={input}
                    placeholder="Country"
                  />
                  <input name="level" className={input} placeholder="Level" />
                </>
              )}
              <select className={input} name="export_format">
                {["csv", "json", "xlsx", "pdf"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <p>
                Includes unpublished records. PDF shows a shortened summary.
              </p>
              <button className={button}>Download</button>
            </form>
          )}
        </fieldset>
      )}
    </main>
  );
}

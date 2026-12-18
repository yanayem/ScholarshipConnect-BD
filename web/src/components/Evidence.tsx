"use client";
import { useState } from "react";
import Link from "next/link";
import { request, type Citation } from "@/lib/operations";

export function Citations({ items }: { items: Citation[] }) {
  return (
    <div className="space-y-2 mt-3">
      {items.map((c) => (
        <Link
          key={c.id}
          href={"/scholarships/" + c.id}
          className="block rounded-xl border border-teal-100 p-3 text-xs text-slate-700 bg-teal-50"
        >
          <b className="text-teal-800">
            [{c.index}] {c.title} · {c.section} {c.retrieval && "· " + c.retrieval}
          </b>
          <p className="mt-1">{c.excerpt}</p>
        </Link>
      ))}
    </div>
  );
}
export default function Evidence({
  initial = "",
  id,
}: {
  initial?: string;
  id?: number | string;
}) {
  const [items, setItems] = useState<Citation[]>([]);
  const [status, setStatus] = useState("");
  return (
    <details
      onClick={(e) => e.stopPropagation()}
      className="max-w-7xl mx-auto my-3 p-3 rounded-xl border border-teal-100 bg-white text-sm"
    >
      <summary className="text-primary cursor-pointer font-semibold">
        Search supporting passages
      </summary>
      <form
        className="flex flex-wrap gap-2 mt-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const q = String(new FormData(e.currentTarget).get("query"));
          setItems([]);
          setStatus("Retrieving…");
          try {
            const r = await request(
              "acquisition/evidence/?q=" +
                encodeURIComponent(q) +
                (id ? "&id=" + id : ""),
            );
            const data = await r.json();
            setItems(data.citations);
            setStatus(
              data.citations.length ? (data.mode === "hybrid" ? "Semantic + keyword search" : "Keyword search") : "No matching evidence found.",
            );
          } catch (e) {
            setStatus(e instanceof Error ? e.message : "Search failed");
          }
        }}
      >
        <input
          name="query"
          required
          maxLength={500}
          className="rounded-xl border p-2 flex-1 min-w-0"
          defaultValue={initial}
          placeholder="Search in বাংলা or English"
        />
        <button className="bg-primary text-white rounded-xl px-3 py-2">
          Find evidence
        </button>
      </form>
      <p role="status">{status}</p>
      <Citations items={items} />
    </details>
  );
}

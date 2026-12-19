"use client";

import { useEffect, useState } from "react";
import { apiService } from "@/lib/api";

type Entry = { id?: number; title: string; provider?: string; official_link?: string; deadline?: string | null };
type Match = Entry & { reason: string; status: string; exact: boolean };

function Details({ item, heading }: { item: Entry; heading: string }) {
  return <div className="min-w-0 break-words">
    <p className="text-xs font-bold text-teal-800">{heading}</p>
    <p className="font-semibold">{item.title}</p>
    <p>{item.provider || "Provider unknown"}</p>
    <p>Deadline {item.deadline || "unknown"}</p>
    <p className="break-all">{item.official_link}</p>
  </div>;
}

export default function DuplicateCheck({ entry, review = false }: { entry: Entry; review?: boolean }) {
  const [open, setOpen] = useState(!review);
  const [result, setResult] = useState<{ key: string; message: string; matches: Match[] }>();
  const { id, title, provider, official_link, deadline } = entry;
  const key = JSON.stringify([id, title, provider, official_link, deadline]);
  const matches = result?.key === key ? result.matches : [];
  const message = result?.key === key ? result.message : "Checking existing scholarships…";
  useEffect(() => {
    let current = true;
    if (!open || !title?.trim()) return;
    const timer = setTimeout(async () => {
      try {
        const res = await apiService.checkDuplicates({ id, title, provider, official_link, deadline });
        if (!current) return;
        if (!res.ok) throw new Error();
        const mode = res.data.mode === "multilingual" ? "Multilingual + rules" : "Rule check";
        setResult({ key, matches: res.data.matches, message: mode + (res.data.matches.length ? " · Review possible duplicates" : " · No matches found") });
      } catch {
        if (current) setResult({ key, matches: [], message: "Comparison unavailable. Exact matches are checked again at submission." });
      }
    }, review ? 0 : 550);
    return () => { current = false; clearTimeout(timer); };
  }, [id, title, provider, official_link, deadline, open, review, key]);
  if (!title?.trim()) return null;

  return <div className="text-xs text-slate-700 whitespace-normal" aria-live="polite">
    {review && <button type="button" className="font-bold text-teal-700 py-2" onClick={() => setOpen(!open)}>
      {open ? "Hide comparison" : "Compare duplicates"}
    </button>}
    {open && message && <div className="rounded-xl p-3 bg-slate-50 space-y-3">
      <p className="font-semibold">{message}</p>
      {matches.map(match => <div key={match.id} className="border-t pt-2 space-y-2">
        <p className="text-amber-800">{match.reason} · {match.status}
          {match.exact && match.status === "active" ? " · Already published" : " · Check manually"}</p>
        <div className={review ? "grid grid-cols-2 gap-3" : ""}>
          {review && <Details heading="Submitted" item={entry} />}
          <Details heading="Existing" item={match} />
        </div>
        <a href={`/scholarships/${match.id}`} target="_blank" rel="noreferrer" className="inline-block underline">View listing</a>
      </div>)}
    </div>}
  </div>;
}

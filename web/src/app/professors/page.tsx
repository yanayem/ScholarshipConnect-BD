"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo, Suspense } from 'react';
import { Search, Users, ArrowLeft, ExternalLink, Mail, Building2, Send } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Header from '@/components/Header';

const API_BASE = '/api/professors';
const CACHE_KEY = 'scbd_loaded_professors_v2';

const RESEARCH_FIELDS = [
  { name: 'All', query: 'university professor', keywords: [] as string[] },
  { name: 'Computer Science', query: 'computer science', keywords: ['computer', 'software', 'machine learning', 'artificial intelligence', 'data', 'computing'] },
  { name: 'Engineering', query: 'electrical mechanical engineering', keywords: ['engineering', 'electrical', 'mechanical', 'civil', 'robotics', 'energy'] },
  { name: 'Medicine', query: 'medicine public health', keywords: ['medicine', 'medical', 'health', 'clinical', 'biology', 'surgery', 'cancer'] },
  { name: 'Business', query: 'economics finance management', keywords: ['economics', 'finance', 'business', 'management', 'marketing'] },
  { name: 'Science', query: 'physics chemistry mathematics', keywords: ['physics', 'chemistry', 'mathematics', 'quantum', 'materials'] },
  { name: 'Education', query: 'education pedagogy', keywords: ['education', 'teaching', 'learning', 'pedagogy'] },
  { name: 'Law', query: 'international law policy', keywords: ['law', 'legal', 'policy', 'governance', 'rights'] },
  { name: 'Arts', query: 'humanities literature history', keywords: ['humanities', 'literature', 'history', 'art', 'philosophy'] },
];

interface Professor {
  id: string;
  name: string;
  university: string;
  countryCode?: string;
  email?: string;
  topics: string[];
  worksCount: number;
  citedByCount: number;
  orcid?: string;
  profileUrl?: string;
}

function ProfessorsContent() {
  const searchParams = useSearchParams();
  const initialUni = searchParams.get('university') || '';

  const [professors, setProfessors] = useState<Professor[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(CACHE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState(initialUni);
  const [selectedField, setSelectedField] = useState('All');
  const [statusNote, setStatusNote] = useState('');
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  const mergeProfessors = useCallback((incoming: Professor[], existing: Professor[]) => {
    const seen = new Set<string>();
    const merged: Professor[] = [];
    for (const item of [...incoming, ...existing]) {
      if (!item?.name) continue;
      const key = `${item.name.toLowerCase()}__${(item.university || '').toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, []);

  const fetchProfessors = useCallback(async (queryText = 'computer science', uniName = '') => {
    setLoading(true);
    setStatusNote('');
    try {
      const params = new URLSearchParams({ limit: '30' });
      if (uniName.trim()) {
        params.set('university', uniName.trim());
      }
      if (queryText.trim()) {
        params.set('q', queryText.trim());
      }
      const response = await fetch(`${API_BASE}?${params.toString()}`);
      const data = await response.json();
      const incoming: Professor[] = Array.isArray(data) ? data : [];

      if (incoming.length > 0) {
        setProfessors((prev) => {
          const next = mergeProfessors(incoming, prev);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(next.slice(0, 400)));
          } catch {}
          return next;
        });
      } else {
        setStatusNote('No new professors matched — showing loaded list.');
      }
    } catch {
      setStatusNote('Could not fetch new professors right now — showing loaded list.');
    } finally {
      setLoading(false);
    }
  }, [mergeProfessors]);

  useEffect(() => {
    if (initialUni) {
      fetchProfessors('', initialUni);
    } else {
      fetchProfessors('computer science');
    }
  }, [initialUni, fetchProfessors]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (search.trim().length >= 2) {
      searchTimeout.current = setTimeout(() => {
        fetchProfessors(search);
      }, 450);
    }
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current); };
  }, [search, fetchProfessors]);

  const handleFieldSelect = (field: typeof RESEARCH_FIELDS[number]) => {
    setSelectedField(field.name);
    const combinedQuery = search.trim() ? `${search.trim()} ${field.query}` : field.query;
    fetchProfessors(combinedQuery);
  };

  const filteredProfessors = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fieldObj = RESEARCH_FIELDS.find((f) => f.name === selectedField);
    const fieldKeywords = fieldObj?.keywords || [];

    return professors.filter((prof) => {
      if (q) {
        const matchName = prof.name.toLowerCase().includes(q);
        const matchUni = (prof.university || '').toLowerCase().includes(q);
        const matchTopic = prof.topics.some((t) => t.toLowerCase().includes(q));
        if (!matchName && !matchUni && !matchTopic) return false;
      }
      if (selectedField !== 'All' && fieldKeywords.length > 0) {
        const topicText = prof.topics.join(' ').toLowerCase();
        if (!fieldKeywords.some((kw) => topicText.includes(kw))) return false;
      }
      return true;
    });
  }, [professors, search, selectedField]);

  const isShowingFallback = filteredProfessors.length === 0 && professors.length > 0 && !loading;
  const displayedProfessors = isShowingFallback ? professors : filteredProfessors;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Minimal Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7">
          <div className="flex items-center gap-3 mb-2">
            <Link href="/universities" className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition">
              <ArrowLeft size={18} />
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">Professors</h1>
          </div>
          <p className="text-slate-500 text-sm">
            Search university professors and supervisors by name, university, or research field.
          </p>

          <div className="mt-4 relative max-w-xl">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search professor, university, or topic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-teal-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {/* Minimal Field Filter Chips */}
        <div className="flex flex-wrap gap-2 mb-5">
          {RESEARCH_FIELDS.map((field) => {
            const active = selectedField === field.name;
            return (
              <button
                key={field.name}
                onClick={() => handleFieldSelect(field)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition border ${
                  active
                    ? 'bg-primary border-primary text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-primary/40'
                }`}
              >
                {field.name}
              </button>
            );
          })}
        </div>

        {/* Status Bar */}
        <div className="flex items-center justify-between text-xs text-slate-500 mb-4">
          <span>{displayedProfessors.length} professors</span>
          {loading && <span>Updating...</span>}
        </div>

        {(statusNote || isShowingFallback) && (
          <div className="mb-4 px-3.5 py-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
            {isShowingFallback
              ? 'No exact match for this filter — showing loaded professors.'
              : statusNote}
          </div>
        )}

        {/* Minimal Cards */}
        {loading && professors.length === 0 ? (
          <div className="py-16 text-center text-sm text-slate-500">Loading professors...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedProfessors.map((prof, idx) => {
              const scholarUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(`"${prof.name}" "${prof.university}"`)}`;
              const linkedinUrl = `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(`${prof.name} ${prof.university}`)}`;
              return (
                <div
                  key={`${prof.id}-${idx}`}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-3 mb-2.5">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-primary text-sm shrink-0">
                        {prof.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-slate-900 text-sm truncate">{prof.name}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                          <Building2 size={12} className="shrink-0" />
                          <span className="truncate">{prof.university}</span>
                        </p>
                      </div>
                    </div>

                    {prof.topics.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-2.5">
                        {prof.topics.slice(0, 2).map((topic) => (
                          <span key={topic} className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="text-[11px] text-slate-400">
                      {prof.worksCount.toLocaleString()} papers · {prof.citedByCount.toLocaleString()} citations
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      <a
                        href={scholarUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
                      >
                        <ExternalLink size={12} />
                        Scholar
                      </a>
                      <a
                        href={linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
                      >
                        <ExternalLink size={12} />
                        LinkedIn
                      </a>
                      {prof.orcid && (
                        <a
                          href={prof.orcid}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium rounded-lg transition"
                        >
                          <ExternalLink size={12} />
                          ORCID
                        </a>
                      )}
                    </div>

                    {prof.email && (
                      <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Mail size={13} className="text-primary shrink-0" />
                          <span className="text-xs text-slate-700 truncate">{prof.email}</span>
                        </div>
                        <a
                          href={`mailto:${prof.email}`}
                          title={`Send email to ${prof.name}`}
                          className="p-1.5 rounded-md bg-primary hover:bg-primary/90 text-white transition shrink-0"
                        >
                          <Send size={12} />
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProfessorsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <ProfessorsContent />
    </Suspense>
  );
}

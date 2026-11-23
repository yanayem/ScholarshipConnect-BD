"use client";

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search, Briefcase, GraduationCap, ArrowLeft,
  Code, Stethoscope, Building2, BookOpen, Scale, Palette, Beaker, Landmark
} from 'lucide-react';
import Link from 'next/link';
import Header from '@/components/Header';

const API_BASE = '/api/professions';
const CACHE_KEY = 'scbd_loaded_professions_v1';

const PROFESSION_CATEGORIES = [
  { name: 'Engineering', query: 'engineer', icon: Building2 },
  { name: 'Software & IT', query: 'software', icon: Code },
  { name: 'Healthcare', query: 'doctor', icon: Stethoscope },
  { name: 'Business & Finance', query: 'analyst', icon: Landmark },
  { name: 'Education & Research', query: 'teacher', icon: BookOpen },
  { name: 'Science', query: 'scientist', icon: Beaker },
  { name: 'Law & Policy', query: 'lawyer', icon: Scale },
  { name: 'Design & Arts', query: 'designer', icon: Palette },
];

interface Profession {
  id: string;
  title: string;
  uri?: string;
  code?: string;
}

export default function ProfessionsPage() {
  const [professions, setProfessions] = useState<Profession[]>(() => {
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
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Engineering');
  const [hasSearched, setHasSearched] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  const mergeProfessions = useCallback((incoming: Profession[], existing: Profession[]) => {
    const seen = new Set<string>();
    const merged: Profession[] = [];
    for (const item of [...incoming, ...existing]) {
      if (!item?.title) continue;
      const key = item.title.toLowerCase().trim();
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, []);

  const fetchProfessions = useCallback(async (queryText = 'engineer') => {
    setLoading(true);
    setStatusNote('');
    try {
      const q = queryText.trim() || 'engineer';
      const response = await fetch(`${API_BASE}?q=${encodeURIComponent(q)}&limit=30`);
      const data = await response.json();
      const incoming: Profession[] = Array.isArray(data) ? data : [];

      if (incoming.length > 0) {
        setProfessions((prev) => {
          const next = mergeProfessions(incoming, prev);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(next.slice(0, 500)));
          } catch {}
          return next;
        });
      } else {
        setStatusNote('No new professions matched that search — showing previously loaded list.');
      }
      setHasSearched(true);
    } catch (error) {
      console.error('Profession API Error:', error);
      setStatusNote('Could not fetch new professions right now — showing loaded list.');
    } finally {
      setLoading(false);
    }
  }, [mergeProfessions]);

  useEffect(() => {
    fetchProfessions('engineer');
  }, [fetchProfessions]);

  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (search.trim().length >= 2) {
      searchTimeout.current = setTimeout(() => {
        fetchProfessions(search);
      }, 500);
    }
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current); };
  }, [search, fetchProfessions]);

  const handleCategorySelect = (cat: typeof PROFESSION_CATEGORIES[number]) => {
    setSelectedCategory(cat.name);
    fetchProfessions(cat.query);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      {/* Top Banner */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex items-center gap-3 mb-3">
            <Link href="/home" className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 transition">
              <ArrowLeft size={18} />
            </Link>
            <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-3 py-1 rounded-full border border-teal-200">
              Career & Profession Directory
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Professions & Careers</h1>
          <p className="text-slate-600 mt-1 text-sm sm:text-base">
            Explore global professions and find scholarships tailored to your career path.
          </p>

          {/* Search Bar */}
          <div className="mt-5 relative max-w-2xl">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search profession (e.g. data scientist, architect, nurse)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-10 py-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Category Chips */}
        <div className="mb-6">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Browse by Field
          </h3>
          <div className="flex flex-wrap gap-2">
            {PROFESSION_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  onClick={() => handleCategorySelect(cat)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                    active
                      ? 'bg-teal-600 border-teal-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-teal-300 hover:bg-teal-50/50'
                  }`}
                >
                  <Icon size={15} />
                  {cat.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Count */}
        {(hasSearched || professions.length > 0) && (
          <div className="mb-4 px-4 py-3 bg-teal-50 border border-teal-100 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Briefcase size={16} className="text-teal-600" />
              <span className="text-sm font-semibold text-teal-800">
                {professions.length} professions loaded
              </span>
            </div>
            {loading && (
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <div className="w-3.5 h-3.5 border-2 border-teal-300 border-t-teal-600 rounded-full animate-spin" />
                <span>Loading new...</span>
              </div>
            )}
          </div>
        )}

        {statusNote && (
          <div className="mb-4 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-medium text-amber-800">
            {statusNote}
          </div>
        )}

        {/* List */}
        {loading && professions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
            <p className="text-slate-500 text-sm font-medium">Loading professions...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {professions.map((prof, idx) => (
              <div
                key={`${prof.id}-${idx}`}
                className="bg-white rounded-xl border border-slate-200 p-5 hover:border-teal-300 hover:shadow-sm transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
                    <Briefcase size={18} className="text-teal-600" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-semibold text-slate-900 capitalize leading-snug">
                      {prof.title}
                    </h3>
                    {prof.code && (
                      <p className="text-xs text-slate-400 mt-1">ESCO Code: {prof.code}</p>
                    )}
                  </div>
                </div>

                <Link
                  href={`/scholarships?search=${encodeURIComponent(prof.title)}`}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-teal-50 text-slate-700 hover:text-teal-700 text-xs font-semibold rounded-lg border border-slate-200 hover:border-teal-200 transition-colors"
                >
                  <GraduationCap size={14} />
                  Find Related Scholarships
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

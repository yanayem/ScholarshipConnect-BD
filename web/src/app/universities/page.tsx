"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Search, MapPin, Globe, ExternalLink, GraduationCap, Building2, ArrowLeft, Filter, BookOpen, Beaker, Scale, Palette, Computer, Stethoscope, Sprout, Landmark, Mail } from 'lucide-react';
import Link from 'next/link';
import Header from '@/components/Header';

const API_BASE = '/api/universities';
const CACHE_KEY = 'scbd_loaded_universities_v1';

// ─── Popular Countries ──────────────────────────────────────────────────────
const POPULAR_COUNTRIES = [
  { name: 'All', code: '', iso: '' },
  { name: 'United States', code: 'united states', iso: 'us' },
  { name: 'United Kingdom', code: 'united kingdom', iso: 'gb' },
  { name: 'Canada', code: 'canada', iso: 'ca' },
  { name: 'Australia', code: 'australia', iso: 'au' },
  { name: 'Germany', code: 'germany', iso: 'de' },
  { name: 'Japan', code: 'japan', iso: 'jp' },
  { name: 'Malaysia', code: 'malaysia', iso: 'my' },
  { name: 'India', code: 'india', iso: 'in' },
  { name: 'Turkey', code: 'turkey', iso: 'tr' },
  { name: 'South Korea', code: 'south korea', iso: 'kr' },
  { name: 'China', code: 'china', iso: 'cn' },
  { name: 'France', code: 'france', iso: 'fr' },
  { name: 'Netherlands', code: 'netherlands', iso: 'nl' },
  { name: 'Sweden', code: 'sweden', iso: 'se' },
  { name: 'Italy', code: 'italy', iso: 'it' },
  { name: 'Saudi Arabia', code: 'saudi arabia', iso: 'sa' },
];

// ─── Faculty / Department Categories ────────────────────────────────────────
const FACULTIES = [
  { name: 'All Fields', icon: Filter, color: '#2A9D8F' },
  { name: 'Engineering', icon: Building2, color: '#E76F51' },
  { name: 'Medicine', icon: Stethoscope, color: '#E63946' },
  { name: 'Business', icon: Landmark, color: '#457B9D' },
  { name: 'Computer Science', icon: Computer, color: '#6C63FF' },
  { name: 'Law', icon: Scale, color: '#2D6A4F' },
  { name: 'Arts', icon: Palette, color: '#F4A261' },
  { name: 'Science', icon: Beaker, color: '#264653' },
  { name: 'Agriculture', icon: Sprout, color: '#4CAF50' },
  { name: 'Education', icon: BookOpen, color: '#FF6B6B' },
];

const FACULTY_KEYWORDS: Record<string, string[]> = {
  Engineering: ['engineering', 'technology', 'technical', 'polytechnic'],
  Medicine: ['medical', 'medicine', 'health', 'hospital', 'nursing', 'dental'],
  Business: ['business', 'commerce', 'economics', 'management', 'finance'],
  'Computer Science': ['computer', 'technology', 'informatics', 'information', 'science'],
  Law: ['law', 'legal', 'justice'],
  Arts: ['art', 'arts', 'humanities', 'design', 'music', 'liberal'],
  Science: ['science', 'scientific', 'research', 'technology'],
  Agriculture: ['agricult', 'veterinary', 'forestry', 'fisheries'],
  Education: ['education', 'teacher', 'pedagog'],
};

const ITEMS_PER_PAGE = 51;

interface University {
  name: string;
  country: string;
  alpha_two_code: string;
  domains: string[];
  web_pages: string[];
  'state-province': string | null;
}

export default function UniversitiesPage() {
  const [universities, setUniversities] = useState<University[]>(() => {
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
  const [selectedCountry, setSelectedCountry] = useState('');
  const [selectedFaculty, setSelectedFaculty] = useState('All Fields');
  const [hasSearched, setHasSearched] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const fetchedCountries = useRef<Set<string>>(new Set());
  const searchTimeout = useRef<NodeJS.Timeout | null>(null);

  const mergeUniversities = useCallback((incoming: University[], existing: University[]) => {
    const seen = new Set<string>();
    const merged: University[] = [];
    // Put newly fetched results first so the user sees what they just searched/filtered,
    // followed by previously loaded universities so nothing is ever removed.
    for (const item of [...incoming, ...existing]) {
      if (!item?.name) continue;
      const key = `${item.name.toLowerCase()}__${(item.country || '').toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(item);
      }
    }
    return merged;
  }, []);

  // ── Fetch Universities (silent background merge, no visible spinner) ───────
  const fetchUniversities = useCallback(async (searchQuery = '', country = '') => {
    setLoading(true);
    try {
      let url = `${API_BASE}?`;
      const params: string[] = [];
      if (searchQuery.trim()) params.push(`name=${encodeURIComponent(searchQuery.trim())}`);
      if (country) params.push(`country=${encodeURIComponent(country)}`);
      if (params.length === 0) params.push('country=united states');

      url += params.join('&');
      const response = await fetch(url);
      if (!response.ok) return;
      const data = await response.json();
      const incoming: University[] = Array.isArray(data) ? data : [];

      if (incoming.length > 0) {
        setUniversities((prev) => {
          const next = mergeUniversities(incoming, prev);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(next.slice(0, 500)));
          } catch {}
          return next;
        });
        if (country) fetchedCountries.current.add(country.toLowerCase());
      }
      setHasSearched(true);
    } catch (error) {
      console.error('University API Error:', error);
    } finally {
      setLoading(false);
    }
  }, [mergeUniversities]);

  // ── Load United States on mount ───────────────────────────────────────────
  useEffect(() => {
    fetchUniversities('', 'united states');
  }, [fetchUniversities]);

  // ── Debounced Search (only when search text changes, not country) ─────────
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (!search.trim()) return;
    searchTimeout.current = setTimeout(() => {
      if (search.trim().length >= 2) {
        fetchUniversities(search, selectedCountry);
      }
    }, 400);
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const handleCountrySelect = (countryCode: string) => {
    setCurrentPage(1);
    setSelectedCountry(countryCode);
    // "All" — no fetch needed; just show the full cached pool sorted alphabetically
    if (!countryCode) return;
    // Skip fetch if we already loaded this country (unless there's a search query)
    if (!search.trim() && fetchedCountries.current.has(countryCode.toLowerCase())) return;
    fetchUniversities(search, countryCode);
  };

  // ── Client-side filtering on the persistent pool ──────────────────────────
  const filteredUniversities = useMemo(() => {
    const selectedCountryObj = POPULAR_COUNTRIES.find((c) => c.code === selectedCountry);
    const selectedIso = selectedCountryObj?.iso?.toLowerCase() || '';

    let result = universities.filter((uni) => {
      if (selectedCountry) {
        const matchesIso = selectedIso && (uni.alpha_two_code || '').toLowerCase() === selectedIso;
        const matchesName = (uni.country || '').toLowerCase().includes(selectedCountry.toLowerCase());
        if (!matchesIso && !matchesName) return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const matchesName = (uni.name || '').toLowerCase().includes(q);
        const matchesCountry = (uni.country || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCountry) return false;
      }
      if (selectedFaculty !== 'All Fields') {
        const keywords = FACULTY_KEYWORDS[selectedFaculty] || [];
        const nameLower = (uni.name || '').toLowerCase();
        if (keywords.length > 0 && !keywords.some((kw) => nameLower.includes(kw))) {
          return false;
        }
      }
      return true;
    });

    // "All" country → sort alphabetically by name
    if (!selectedCountry) {
      result = [...result].sort((a, b) => a.name.localeCompare(b.name));
    }

    return result;
  }, [universities, selectedCountry, search, selectedFaculty]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCountry, search, selectedFaculty]);

  // Never show an empty page if we already have loaded universities
  const isShowingFallback = filteredUniversities.length === 0 && universities.length > 0;
  const displayedUniversities = isShowingFallback ? [...universities].sort((a, b) => a.name.localeCompare(b.name)) : filteredUniversities;
  const totalPages = Math.max(1, Math.ceil(displayedUniversities.length / ITEMS_PER_PAGE));
  const paginatedUniversities = displayedUniversities.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Minimal Header */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7">
          <div className="flex items-center gap-3 mb-2">
            <Link href="/home" className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition">
              <ArrowLeft size={18} />
            </Link>
            <h1 className="text-2xl font-bold text-slate-900">Universities</h1>
          </div>
          <p className="text-slate-500 text-sm">
            Search 10,000+ universities worldwide by name, country, or field.
          </p>

          {/* Search Bar */}
          <div className="mt-4 relative max-w-xl">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search university name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-primary"
            />
            {search && (
              <button
                onClick={() => { setSearch(''); fetchUniversities('', selectedCountry); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {/* Country Filters */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
            <Globe size={14} className="text-teal-600" /> Filter by Country
          </h3>
          <div className="flex flex-wrap gap-2">
            {POPULAR_COUNTRIES.map((c) => (
              <button
                key={c.code + c.name}
                onClick={() => handleCountrySelect(c.code)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition border ${
                  selectedCountry === c.code
                    ? 'bg-primary border-primary text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-primary/40'
                }`}
              >
                {c.iso ? (
                  <img
                    src={`https://flagcdn.com/w40/${c.iso}.png`}
                    alt={c.name}
                    className="w-4 h-3 rounded-[2px] object-cover shrink-0"
                  />
                ) : (
                  <Globe size={13} className="shrink-0" />
                )}
                {c.name}
              </button>
            ))}
          </div>
        </div>

        {/* Faculty Filters */}
        <div className="mb-6">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-2">
            <BookOpen size={14} className="text-teal-600" /> Faculties & Fields
          </h3>
          <div className="flex flex-wrap gap-2">
            {FACULTIES.map((f) => {
              const Icon = f.icon;
              return (
                <button
                  key={f.name}
                  onClick={() => setSelectedFaculty(f.name)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                    selectedFaculty === f.name
                      ? 'text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:shadow-sm'
                  }`}
                  style={selectedFaculty === f.name ? { backgroundColor: f.color, borderColor: f.color } : {}}
                >
                  <Icon size={14} style={selectedFaculty !== f.name ? { color: f.color } : {}} />
                  {f.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Results Count */}
        {(hasSearched || universities.length > 0) && (
          <div className="mb-4 px-4 py-3 bg-teal-50 border border-teal-100 rounded-xl flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 size={16} className="text-teal-600" />
              <span className="text-sm font-semibold text-teal-700">
                {displayedUniversities.length} universities shown
              </span>
              {selectedCountry && (
                <span className="text-sm text-teal-600">
                  • {POPULAR_COUNTRIES.find(c => c.code === selectedCountry)?.name || selectedCountry}
                </span>
              )}
              {selectedFaculty !== 'All Fields' && (
                <span className="text-sm text-teal-600">• {selectedFaculty}</span>
              )}
            </div>
          </div>
        )}

        {/* Loading (only when nothing loaded yet — first visit with empty cache) */}
        {loading && universities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
            <p className="text-slate-500 font-medium">Searching universities...</p>
          </div>
        ) : (
          /* University Grid */
          <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {paginatedUniversities.map((uni, idx) => {
              const officialEmail = uni.domains?.[0] ? `admissions@${uni.domains[0]}` : '';
              return (
              <div
                key={`${uni.name}-${uni.country}-${idx}`}
                className="bg-white rounded-xl border border-slate-200 p-4 hover:border-primary/40 transition-colors flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-start gap-3 mb-2.5">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Building2 size={18} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-slate-900 text-sm leading-snug line-clamp-2">
                        {uni.name}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-1 truncate">
                        <MapPin size={12} className="shrink-0" />
                        <span>{uni.country}</span>
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-slate-600 pl-0.5">
                    {officialEmail && (
                      <a
                        href={`mailto:${officialEmail}`}
                        className="flex items-center gap-1.5 text-primary hover:underline truncate"
                      >
                        <Mail size={12} className="shrink-0" />
                        <span className="truncate">{officialEmail}</span>
                      </a>
                    )}
                    {uni.domains?.[0] && (
                      <div className="flex items-center gap-1.5 text-slate-400 truncate">
                        <Globe size={12} className="shrink-0" />
                        <span className="truncate">{uni.domains[0]}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-1.5 pt-2.5 border-t border-slate-100">
                  {uni.web_pages?.length > 0 && (
                    <a
                      href={uni.web_pages[0]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary/90 transition"
                    >
                      <ExternalLink size={12} />
                      Website
                    </a>
                  )}
                  <Link
                    href={`/professors?university=${encodeURIComponent(uni.name)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-200 transition"
                  >
                    <BookOpen size={12} />
                    Professors
                  </Link>
                  <Link
                    href={`/scholarships?search=${encodeURIComponent(uni.name)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-primary/10 text-primary text-xs font-medium rounded-lg hover:bg-primary/15 transition"
                  >
                    <GraduationCap size={12} />
                    Scholarships
                  </Link>
                </div>
              </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                onClick={() => { setCurrentPage((p) => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                disabled={currentPage === 1}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                Previous
              </button>
              <span className="text-xs font-medium text-slate-600">
                Page {currentPage} of {totalPages}
              </span>
              <button
                onClick={() => { setCurrentPage((p) => Math.min(totalPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
                disabled={currentPage === totalPages}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 disabled:opacity-40 hover:bg-slate-50"
              >
                Next
              </button>
            </div>
          )}
          </>
        )}
      </div>
    </div>
  );
}

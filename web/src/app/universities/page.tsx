"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Search, MapPin, Globe, ExternalLink, GraduationCap, Building2, ArrowLeft, Filter, BookOpen, Beaker, Scale, Palette, Computer, Stethoscope, Sprout, Landmark, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import Header from '@/components/Header';

const API_BASE = '/api/universities';
const CACHE_KEY = 'scbd_loaded_universities_v1';

// ─── Popular Countries ──────────────────────────────────────────────────────
const POPULAR_COUNTRIES = [
  { name: 'All', code: '', iso: '' },
  { name: 'Bangladesh', code: 'bangladesh', iso: 'bd' },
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
  const [selectedCountry, setSelectedCountry] = useState('bangladesh');
  const [selectedFaculty, setSelectedFaculty] = useState('All Fields');
  const [hasSearched, setHasSearched] = useState(false);
  const [statusNote, setStatusNote] = useState('');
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

  // ── Fetch Universities ────────────────────────────────────────────────────
  const fetchUniversities = useCallback(async (searchQuery = '', country = '') => {
    setLoading(true);
    setStatusNote('');
    try {
      let url = `${API_BASE}?`;
      const params: string[] = [];
      if (searchQuery.trim()) params.push(`name=${encodeURIComponent(searchQuery.trim())}`);
      if (country) params.push(`country=${encodeURIComponent(country)}`);
      if (params.length === 0) params.push('country=bangladesh');

      url += params.join('&');
      const response = await fetch(url);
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
      } else {
        setStatusNote('No new universities matched that query — showing previously loaded universities.');
      }
      setHasSearched(true);
    } catch (error) {
      console.error('University API Error:', error);
      setStatusNote('Could not fetch new universities right now — showing loaded list.');
    } finally {
      setLoading(false);
    }
  }, [mergeUniversities]);

  // ── Load Bangladesh on mount ──────────────────────────────────────────────
  useEffect(() => {
    fetchUniversities('', 'bangladesh');
  }, [fetchUniversities]);

  // ── Debounced Search / Country Fetch ──────────────────────────────────────
  useEffect(() => {
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      if (search.trim().length >= 2 || selectedCountry) {
        fetchUniversities(search, selectedCountry);
      }
    }, 400);
    return () => { if (searchTimeout.current) clearTimeout(searchTimeout.current); };
  }, [search, selectedCountry, fetchUniversities]);

  const handleCountrySelect = (countryCode: string) => {
    setSelectedCountry(countryCode);
    setStatusNote('');
  };

  // ── Client-side filtering on the persistent pool ──────────────────────────
  const filteredUniversities = useMemo(() => {
    return universities.filter((uni) => {
      if (selectedCountry && (uni.country || '').toLowerCase() !== selectedCountry.toLowerCase()) {
        return false;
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
  }, [universities, selectedCountry, search, selectedFaculty]);

  // Never show an empty page if we already have loaded universities
  const isShowingFallback = filteredUniversities.length === 0 && universities.length > 0 && !loading;
  const displayedUniversities = isShowingFallback ? universities : filteredUniversities;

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
            {loading && (
              <div className="flex items-center gap-2 text-xs font-medium text-teal-700">
                <div className="w-3.5 h-3.5 border-2 border-teal-300 border-t-teal-600 rounded-full animate-spin" />
                <span>Loading new...</span>
              </div>
            )}
          </div>
        )}

        {(statusNote || isShowingFallback) && (
          <div className="mb-4 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-medium text-amber-800">
            {isShowingFallback
              ? 'No exact match for this filter yet — showing previously loaded universities.'
              : statusNote}
          </div>
        )}

        {/* Loading (only when nothing loaded yet) */}
        {loading && universities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
            <p className="text-slate-500 font-medium">Searching universities...</p>
          </div>
        ) : (
          /* University Grid */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedUniversities.map((uni, idx) => (
              <div
                key={`${uni.name}-${uni.country}-${idx}`}
                className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-lg hover:border-teal-200 transition-all duration-300 group"
              >
                {/* Header */}
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-teal-50 to-teal-100 flex items-center justify-center flex-shrink-0 group-hover:from-teal-100 group-hover:to-teal-200 transition">
                    <Building2 size={22} className="text-teal-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-slate-800 leading-tight line-clamp-2 group-hover:text-teal-700 transition">
                      {uni.name}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <MapPin size={13} className="text-slate-400" />
                      <span className="text-sm text-slate-500">{uni.country}</span>
                      {uni.alpha_two_code && (
                        <span className="text-[10px] font-bold bg-teal-50 text-teal-700 px-1.5 py-0.5 rounded ml-1">
                          {uni.alpha_two_code}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Domain */}
                {uni.domains?.length > 0 && (
                  <div className="flex items-center gap-2 text-sm text-slate-500 mb-4 bg-slate-50 px-3 py-2 rounded-lg">
                    <Globe size={14} className="text-teal-500 flex-shrink-0" />
                    <span className="truncate">{uni.domains[0]}</span>
                  </div>
                )}

                {/* State/Province */}
                {uni['state-province'] && (
                  <div className="flex items-center gap-2 text-sm text-slate-500 mb-4">
                    <MapPin size={14} className="text-slate-400" />
                    <span>{uni['state-province']}</span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-2 mt-auto">
                  {uni.web_pages?.length > 0 && (
                    <a
                      href={uni.web_pages[0]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary/90 transition"
                    >
                      <ExternalLink size={14} />
                      Website
                    </a>
                  )}
                  <Link
                    href={`/professors?university=${encodeURIComponent(uni.name)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl border border-slate-200 hover:bg-slate-200 transition"
                  >
                    <BookOpen size={14} />
                    Professors
                  </Link>
                  <Link
                    href={`/scholarships?search=${encodeURIComponent(uni.name)}`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 bg-teal-50 text-teal-700 text-xs sm:text-sm font-semibold rounded-xl border border-teal-200 hover:bg-teal-100 transition"
                  >
                    <GraduationCap size={14} />
                    Scholarships
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

"use client";

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { apiService } from '@/lib/api';
import { useScholarships } from '@/lib/hooks';
import { Scholarship } from '@/types';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search, MapPin, ArrowRight, GraduationCap, Plus, Sparkles, AlertCircle, X, SlidersHorizontal, RotateCcw, Bot, BookOpen } from 'lucide-react';
import Evidence from '@/components/Evidence';
import Header from '@/components/Header';
import { PageSkeleton } from '@/components/SkeletonLoader';

type Listing = Omit<Scholarship,'deadline'|'min_ielts'> & {
  deadline?:string|{date?:string;type?:string};
  min_ielts?:number|string;
  is_external?:boolean;
  funding_type?:'Full Funded'|'Partial Funded'|'Self Funded'|'Other';
};
function ScholarshipListContent() {
  const searchParams = useSearchParams();
  const countryParam = searchParams.get('country') || '';
  const searchParam = searchParams.get('search') || '';

  const [search, setSearch] = useState(searchParam);
  const [appliedSearch, setAppliedSearch] = useState(searchParam);
  const [selectedCountry, setSelectedCountry] = useState(countryParam);
  const [activeCategory, setActiveCategory] = useState('All');
  const [minCgpa, setMinCgpa] = useState('');
  const [appliedMinCgpa, setAppliedMinCgpa] = useState('');
  const [minIelts, setMinIelts] = useState('');
  const [appliedMinIelts, setAppliedMinIelts] = useState('');
  const [nlpQuery, setNlpQuery] = useState('');
  const [appliedNlpQuery, setAppliedNlpQuery] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [matchScores] = useState<Record<number, number>>({});
  const [showMatchScores] = useState(false);
  const [profileIncomplete] = useState(false);
  const [fundingFilter, setFundingFilter] = useState<'All' | 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other'>('All');
  const [liveScholarships, setLiveScholarships] = useState<Listing[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('scbd_live_scholarships_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });

  const categories = ['All', 'Undergraduate', 'Postgraduate', 'Ph.D.', 'Postdoc'];
  const fundingTypes: Array<'All' | 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other'> = [
    'All', 'Full Funded', 'Partial Funded', 'Self Funded', 'Other',
  ];

  const queryParams = useMemo(() => {
    let params = appliedSearch ? `search=${encodeURIComponent(appliedSearch)}` : '';
    if (activeCategory !== 'All') params += (params ? '&' : '') + `category=${encodeURIComponent(activeCategory)}`;
    if (selectedCountry && selectedCountry.toLowerCase() !== 'all') params += (params ? '&' : '') + `country=${encodeURIComponent(selectedCountry)}`;
    if (appliedMinCgpa !== '') params += (params ? '&' : '') + `min_cgpa=${encodeURIComponent(appliedMinCgpa)}`;
    if (appliedMinIelts !== '') params += (params ? '&' : '') + `min_ielts=${encodeURIComponent(appliedMinIelts)}`;
    if (appliedNlpQuery !== '') params += (params ? '&' : '') + `nlp=${encodeURIComponent(appliedNlpQuery)}`;
    return params;
  }, [appliedSearch, activeCategory, selectedCountry, appliedMinCgpa, appliedMinIelts, appliedNlpQuery]);

  const { data, error, isLoading, isValidating } = useScholarships(queryParams);
  const backendScholarships = useMemo(() => data?.scholarships || [], [data]);

  useEffect(() => {
    if (backendScholarships.length > 0 && typeof window !== 'undefined') {
      try {
        localStorage.setItem('scbd_scholarships_list_v1', JSON.stringify(backendScholarships));
      } catch {}
    }
  }, [backendScholarships]);

  useEffect(() => {
    fetch('/api/live-scholarships')
      .then((res) => res.json())
      .then((resData) => {
        const incoming = Array.isArray(resData?.scholarships) ? resData.scholarships : [];
        if (incoming.length > 0) {
          setLiveScholarships(incoming);
          try { localStorage.setItem('scbd_live_scholarships_v1', JSON.stringify(incoming)); } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const detectFundingType = (item: Listing): 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other' => {
    if (item?.funding_type) return item.funding_type;
    const text = `${item?.amount || ''} ${item?.title || ''} ${item?.description || ''}`.toLowerCase();
    if (text.includes('fully funded') || text.includes('full funded') || text.includes('full-funded') || text.includes('full fund') || text.includes('full tuition') || text.includes('100%')) return 'Full Funded';
    if (text.includes('self funded') || text.includes('self-funded')) return 'Self Funded';
    if (text.includes('partial') || text.includes('stipend') || text.includes('waiver') || text.includes('up to $') || text.includes('grant')) return 'Partial Funded';
    return 'Other';
  };

  const extractIelts = (item: Listing): number | null => {
    if (item?.min_ielts !== undefined && item?.min_ielts !== null && item?.min_ielts !== '') {
      const n = parseFloat(String(item.min_ielts));
      if (!Number.isNaN(n)) return n;
    }
    const text = `${item?.eligibility || ''} ${item?.description || ''} ${item?.title || ''}`;
    const match = text.match(/ielts[^\d]{0,15}(\d(?:\.\d)?)/i);
    if (match) {
      const n = parseFloat(match[1]);
      if (!Number.isNaN(n) && n >= 0 && n <= 9) return n;
    }
    return null;
  };

  const scholarships = useMemo(() => {
    const userIelts = appliedMinIelts ? parseFloat(appliedMinIelts) : null;
    const isIeltsInvalid =
      Boolean(appliedMinIelts.trim()) &&
      (userIelts === null || Number.isNaN(userIelts) || userIelts < 0 || userIelts > 9);
    if (isIeltsInvalid) return [];

    const userCgpa = appliedMinCgpa ? parseFloat(appliedMinCgpa) : null;
    const isCgpaInvalid =
      Boolean(appliedMinCgpa.trim()) &&
      (userCgpa === null || Number.isNaN(userCgpa) || userCgpa < 0 || userCgpa > 4);
    if (isCgpaInvalid) return [];

    const seen = new Set<string>();
    const combined: Listing[] = [];
    const hasValidIelts = userIelts !== null && !Number.isNaN(userIelts) && userIelts >= 0 && userIelts <= 9;

    for (const s of backendScholarships) {
      const key = (s.title || '').toLowerCase().trim();
      if (key && !seen.has(key)) { seen.add(key); combined.push(s); }
    }
    for (const s of liveScholarships) {
      const key = (s.title || '').toLowerCase().trim();
      if (!key || seen.has(key)) continue;
      if (appliedSearch) {
        const q = appliedSearch.toLowerCase();
        const matches = (s.title || '').toLowerCase().includes(q) || (s.provider || '').toLowerCase().includes(q) || (s.country || '').toLowerCase().includes(q) || (s.description || '').toLowerCase().includes(q);
        if (!matches) continue;
      }
      if (selectedCountry && selectedCountry.toLowerCase() !== 'all') {
        if (!(s.country || '').toLowerCase().includes(selectedCountry.toLowerCase())) continue;
      }
      if (activeCategory !== 'All') {
        const catText = `${s.category || ''} ${s.level || ''} ${s.title || ''}`.toLowerCase();
        if (!catText.includes(activeCategory.toLowerCase().replace('.', ''))) continue;
      }
      if (hasValidIelts && userIelts !== null) {
        const reqIelts = extractIelts(s);
        if (reqIelts !== null && reqIelts > userIelts) continue;
      }
      seen.add(key);
      combined.push(s);
    }

    const result = fundingFilter === 'All' ? combined : combined.filter((s) => detectFundingType(s) === fundingFilter);
    if (hasValidIelts) {
      return [...result].sort((a, b) => {
        const aReq = extractIelts(a);
        const bReq = extractIelts(b);
        if (aReq !== null && bReq === null) return -1;
        if (aReq === null && bReq !== null) return 1;
        if (aReq !== null && bReq !== null) return bReq - aReq;
        return 0;
      });
    }
    return result;
  }, [backendScholarships, liveScholarships, fundingFilter, appliedSearch, selectedCountry, activeCategory, appliedMinIelts, appliedMinCgpa]);

  const localFilterError = useMemo(() => {
    if (appliedMinIelts.trim()) {
      const n = parseFloat(appliedMinIelts);
      if (Number.isNaN(n) || n < 0 || n > 9) return 'IELTS score must be between 0.0 and 9.0.';
    }
    if (appliedMinCgpa.trim()) {
      const n = parseFloat(appliedMinCgpa);
      if (Number.isNaN(n) || n < 0 || n > 4) return 'Min CGPA must be a valid number between 0.00 and 4.00.';
    }
    return '';
  }, [appliedMinIelts, appliedMinCgpa]);

  const filterError = localFilterError || (error ? (
    error.status === 400 && error.data?.min_cgpa
      ? 'Min CGPA must be a valid number between 0.00 and 4.00.'
      : error.status === 400 && error.data?.min_ielts
      ? 'IELTS score must be between 0.0 and 9.0.'
      : (error.message || 'Failed to load scholarships.')
  ) : '');

  useEffect(() => {
    const sync = setTimeout(() => {
    if (countryParam) setSelectedCountry(countryParam);
    if (searchParam) { setSearch(searchParam); setAppliedSearch(searchParam); }
    }, 0);
    return () => clearTimeout(sync);
  }, [countryParam, searchParam]);

  // Auto-apply IELTS filter with a short debounce so typing works immediately
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedMinIelts(minIelts.trim());
    }, 400);
    return () => clearTimeout(timer);
  }, [minIelts]);

  const handleCategoryChange = (cat: string) => setActiveCategory(cat);
  const handleClearCountry = () => setSelectedCountry('');
  const handleApplyFilters = () => {
    setAppliedSearch(search);
    setAppliedMinCgpa(minCgpa);
    setAppliedMinIelts(minIelts);
    setAppliedNlpQuery(nlpQuery);
    setSidebarOpen(false);
  };
  const handleClearAll = () => {
    setSearch(''); setAppliedSearch('');
    setMinCgpa(''); setAppliedMinCgpa('');
    setMinIelts(''); setAppliedMinIelts('');
    setNlpQuery(''); setAppliedNlpQuery('');
    setSelectedCountry(''); setActiveCategory('All'); setFundingFilter('All');
  };

  const activeFilterCount = [appliedSearch, activeCategory !== 'All' ? activeCategory : '', selectedCountry, appliedMinCgpa, appliedMinIelts, appliedNlpQuery].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <Evidence initial={appliedNlpQuery || appliedSearch} key={appliedNlpQuery || appliedSearch} />

      {/* ── Page Header ───────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl font-bold text-slate-900">Scholarships</h1>
                {isValidating && !isLoading && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-primary/10 text-primary">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                    Live
                  </span>
                )}
              </div>
              <p className="text-slate-500 text-sm">Find and apply for verified international opportunities.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 bg-white text-slate-700 hover:border-primary/40 transition"
              >
                <SlidersHorizontal size={15} />
                Filters
                {activeFilterCount > 0 && (
                  <span className="bg-primary text-white text-[10px] font-bold w-5 h-5 rounded-full flex items-center justify-center">{activeFilterCount}</span>
                )}
              </button>
              <Link href="/scholarships/add" className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition">
                <Plus size={15} /> Add Scholarship
              </Link>
            </div>
          </div>

          {/* Search bar */}
          <div className="mt-5 flex gap-2 max-w-2xl">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
              <input
                type="text"
                placeholder="Search degree, country, field… e.g. Masters Germany, IELTS 6.5"
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-primary"
                value={nlpQuery}
                onChange={(e) => setNlpQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
              />
            </div>
            <button
              onClick={handleApplyFilters}
              className="px-5 py-2.5 bg-primary text-white rounded-xl text-xs font-semibold hover:bg-primary/90 transition flex items-center gap-1.5"
            >
              <Bot size={15} /> Search
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Incomplete Profile Alert */}
        {profileIncomplete && (
          <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div className="flex items-center gap-3">
              <AlertCircle size={20} className="text-amber-600 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-900">Your profile is incomplete</p>
                <p className="text-xs text-amber-700 mt-0.5">Update CGPA, Major, and Target Countries to see Match Scores.</p>
              </div>
            </div>
            <Link href="/profile/edit" className="shrink-0 px-4 py-2 bg-amber-700 text-white rounded-lg text-xs font-semibold hover:bg-amber-800 transition">
              Complete Profile
            </Link>
          </div>
        )}

        <div className="flex gap-6">
          {/* Sidebar overlay */}
          {sidebarOpen && <div className="fixed inset-0 bg-black/30 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

          {/* ── SIDEBAR ─────────────────────────────────────────── */}
          <aside className={`
            ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
            lg:translate-x-0 fixed lg:static top-0 left-0 h-full lg:h-auto
            w-72 z-50 lg:z-auto bg-white border-r lg:border border-slate-200
            lg:rounded-xl p-5 overflow-y-auto transition-transform duration-300
            lg:transition-none flex-shrink-0 shadow-xl lg:shadow-none
            lg:sticky lg:top-6 lg:self-start
          `}>
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                <SlidersHorizontal size={14} className="text-primary" /> Filters
              </h2>
              <button onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 hover:bg-slate-100 rounded-lg">
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            {/* Keyword */}
            <div className="mb-4">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Keyword</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input type="text" placeholder="e.g. DAAD, Fulbright…"
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm focus:outline-none focus:border-primary focus:bg-white transition"
                  value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
                />
              </div>
            </div>

            {/* Category */}
            <div className="mb-4">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Category</label>
              <div className="space-y-1">
                {categories.map((cat) => (
                  <button key={cat} onClick={() => handleCategoryChange(cat)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition ${activeCategory === cat ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-slate-50'}`}
                  >{cat}</button>
                ))}
              </div>
            </div>

            {/* IELTS */}
            <div className="mb-4">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Your IELTS Score</label>
              <div className="relative">
                <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input type="text" placeholder="e.g. 6.5"
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm focus:outline-none focus:border-primary focus:bg-white transition"
                  value={minIelts} onChange={(e) => setMinIelts(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
                />
              </div>
            </div>

            {/* CGPA */}
            <div className="mb-4">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Your CGPA</label>
              <input type="text" placeholder="0.00 – 4.00"
                className="w-full px-3 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm focus:outline-none focus:border-primary focus:bg-white transition"
                value={minCgpa} onChange={(e) => setMinCgpa(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
              />
            </div>

            {/* Country */}
            <div className="mb-5">
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Country</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                <input type="text" placeholder="e.g. Japan, Germany…"
                  className="w-full pl-9 pr-8 py-2 border border-slate-200 bg-slate-50 rounded-lg text-sm focus:outline-none focus:border-primary focus:bg-white transition"
                  value={selectedCountry} onChange={(e) => setSelectedCountry(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
                />
                {selectedCountry && (
                  <button onClick={handleClearCountry} className="absolute right-2.5 top-1/2 -translate-y-1/2">
                    <X size={14} className="text-slate-400 hover:text-slate-600" />
                  </button>
                )}
              </div>
            </div>

            {filterError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-600 flex items-center gap-2">
                <AlertCircle size={13} className="shrink-0" /> {filterError}
              </div>
            )}

            <button onClick={handleApplyFilters} className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 transition mb-2">
              Apply Filters
            </button>
            <button onClick={handleClearAll} className="w-full py-2.5 bg-slate-100 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-200 transition flex items-center justify-center gap-1.5">
              <RotateCcw size={13} /> Clear All
            </button>
          </aside>

          {/* ── MAIN CONTENT ─────────────────────────────────────── */}
          <div className="flex-1 min-w-0">
            {/* Active filter tags */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-4">
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active:</span>
                {appliedNlpQuery && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-full text-xs font-medium">
                    <Search size={10} /> &ldquo;{appliedNlpQuery}&rdquo;
                    <button onClick={() => { setNlpQuery(''); setAppliedNlpQuery(''); }}><X size={10} className="ml-0.5" /></button>
                  </span>
                )}
                {appliedSearch && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-medium">
                    &ldquo;{appliedSearch}&rdquo;
                    <button onClick={() => { setSearch(''); setAppliedSearch(''); }}><X size={10} className="ml-0.5" /></button>
                  </span>
                )}
                {activeCategory !== 'All' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-full text-xs font-medium">
                    {activeCategory}
                    <button onClick={() => handleCategoryChange('All')}><X size={10} className="ml-0.5" /></button>
                  </span>
                )}
                {selectedCountry && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-medium">
                    <MapPin size={10} /> {selectedCountry}
                    <button onClick={handleClearCountry}><X size={10} className="ml-0.5" /></button>
                  </span>
                )}
                {appliedMinIelts && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full text-xs font-medium">
                    IELTS ≥ {appliedMinIelts}
                    <button onClick={() => { setMinIelts(''); setAppliedMinIelts(''); }}><X size={10} className="ml-0.5" /></button>
                  </span>
                )}
                {appliedMinCgpa && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-orange-50 text-orange-700 border border-orange-200 rounded-full text-xs font-medium">
                    CGPA ≥ {appliedMinCgpa}
                    <button onClick={() => { setMinCgpa(''); setAppliedMinCgpa(''); }}><X size={10} className="ml-0.5" /></button>
                  </span>
                )}
              </div>
            )}

            {/* Funding Type Chips */}
            <div className="flex flex-wrap gap-2 mb-4">
              {fundingTypes.map((ft) => (
                <button key={ft} onClick={() => setFundingFilter(ft)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition border ${
                    fundingFilter === ft ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-200 hover:border-primary/40'
                  }`}
                >{ft}</button>
              ))}
            </div>

            {/* Results bar */}
            {!isLoading && (
              <div className="mb-4 px-4 py-3 bg-teal-50 border border-teal-100 rounded-xl flex items-center gap-2">
                <GraduationCap size={16} className="text-teal-600" />
                <span className="text-sm font-semibold text-teal-700">
                  {scholarships.length} scholarship{scholarships.length !== 1 ? 's' : ''} found
                </span>
                {fundingFilter !== 'All' && <span className="text-sm text-teal-600">• {fundingFilter}</span>}
              </div>
            )}

            {/* Skeleton only on first load */}
            {!data && liveScholarships.length === 0 && isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-20 border border-slate-100 rounded-xl animate-pulse bg-slate-50" />
                ))}
              </div>
            ) : (
              <div className="space-y-2.5">
                {scholarships.length > 0 ? scholarships.map((item) => {
                  const score = matchScores[item.id];
                  const isExternal = Boolean(item.is_external);
                  const deadlineText =
                    typeof item.deadline === 'object' && item.deadline !== null
                      ? (item.deadline.date || item.deadline.type || 'Ongoing')
                      : (item.deadline || 'Ongoing');

                  const cardContent = (
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          <h4 className="font-semibold text-slate-900 group-hover:text-primary transition-colors text-sm leading-snug">
                            {item.title}
                          </h4>
                          {isExternal && (
                            <span className="shrink-0 text-[10px] bg-teal-50 text-teal-700 px-2 py-0.5 rounded-md font-medium border border-teal-200">Live</span>
                          )}
                          {item.amount && (
                            <span className="shrink-0 text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md font-medium border border-emerald-200">{item.amount}</span>
                          )}
                          {item.min_ielts && (
                            <span className="shrink-0 text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md font-medium border border-indigo-200">IELTS {item.min_ielts}</span>
                          )}
                          {showMatchScores && score !== undefined && (
                            <span className={`shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                              score >= 70 ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : score >= 40 ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-slate-100 text-slate-500 border-slate-200'
                            }`}>
                              <Sparkles size={10} /> {score}% Match
                            </span>
                          )}
                          {item.is_applied && (
                            <span className="shrink-0 text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md font-medium border border-blue-200">Applied</span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <MapPin size={11} className="text-primary shrink-0" /> {item.country}
                          </span>
                          <span className="flex items-center gap-1">
                            <GraduationCap size={11} className="text-primary shrink-0" /> {item.level}
                          </span>
                          <span className="text-slate-400">Deadline: {deadlineText}</span>
                        </div>
                      </div>
                      <ArrowRight size={16} className="text-slate-300 group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0 mt-0.5" />
                    </div>
                  );

                  const cardClass = "group bg-white border border-slate-200 rounded-xl px-4 py-3.5 flex hover:border-primary/40 hover:shadow-sm transition-all w-full text-left";

                  return isExternal ? (
                    <a key={item.id} href={item.official_link || '#'} target="_blank" rel="noopener noreferrer" className={cardClass}>
                      {cardContent}
                    </a>
                  ) : (
                    <Link
                      key={item.id}
                      href={`/scholarships/${item.id}`}
                      prefetch={true}
                      onMouseEnter={() => { apiService.getScholarshipDetail(item.id).catch(() => {}); }}
                      className={cardClass}
                    >
                      {cardContent}
                    </Link>
                  );
                }) : (
                  <div className="text-center py-20 border border-dashed border-slate-200 rounded-xl bg-slate-50/40">
                    <GraduationCap size={32} className="text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm font-medium">No scholarships found</p>
                    <button onClick={handleClearAll} className="mt-4 text-primary text-xs font-semibold hover:underline">
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-10 border-t border-slate-200 mt-10 mb-20 lg:mb-0">
        <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-4">
          <p className="text-slate-400 text-xs">© 2026 ScholarshipConnectBD</p>
          <div className="flex gap-8">
            <Link href="/privacy" className="text-slate-400 hover:text-primary text-xs transition-colors">Privacy</Link>
            <Link href="/terms" className="text-slate-400 hover:text-primary text-xs transition-colors">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function ScholarshipList() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ScholarshipListContent />
    </Suspense>
  );
}

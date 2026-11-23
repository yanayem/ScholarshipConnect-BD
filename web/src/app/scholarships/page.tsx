"use client";

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { apiService } from '@/lib/api';
import { useScholarships } from '@/lib/hooks';
import { Scholarship } from '@/types';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search, MapPin, ArrowRight, GraduationCap, Plus, Sparkles, AlertCircle, X, SlidersHorizontal, RotateCcw, Bot, BookOpen } from 'lucide-react';
import Header from '@/components/Header';
import { PageSkeleton } from '@/components/SkeletonLoader';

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

  // Mobile sidebar toggle
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Matchmaker States
  const [matchScores, setMatchScores] = useState<Record<number, number>>({});
  const [showMatchScores, setShowMatchScores] = useState(false);
  const [profileIncomplete, setProfileIncomplete] = useState(false);

  // Funding type & live feed states
  const [fundingFilter, setFundingFilter] = useState<'All' | 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other'>('All');
  const [liveScholarships, setLiveScholarships] = useState<any[]>(() => {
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

  // Category Filter options
  const categories = ['All', 'Undergraduate', 'Postgraduate', 'Ph.D.', 'Postdoc'];
  const fundingTypes: Array<'All' | 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other'> = [
    'All',
    'Full Funded',
    'Partial Funded',
    'Self Funded',
    'Other',
  ];

  // Construct query parameters string for SWR key
  const queryParams = useMemo(() => {
    let params = appliedSearch ? `search=${encodeURIComponent(appliedSearch)}` : '';
    if (activeCategory !== 'All') {
      params += (params ? '&' : '') + `category=${encodeURIComponent(activeCategory)}`;
    }
    if (selectedCountry && selectedCountry.toLowerCase() !== 'all') {
      params += (params ? '&' : '') + `country=${encodeURIComponent(selectedCountry)}`;
    }
    if (appliedMinCgpa !== '') {
      params += (params ? '&' : '') + `min_cgpa=${encodeURIComponent(appliedMinCgpa)}`;
    }
    if (appliedMinIelts !== '') {
      params += (params ? '&' : '') + `min_ielts=${encodeURIComponent(appliedMinIelts)}`;
    }
    if (appliedNlpQuery !== '') {
      params += (params ? '&' : '') + `nlp=${encodeURIComponent(appliedNlpQuery)}`;
    }
    return params;
  }, [appliedSearch, activeCategory, selectedCountry, appliedMinCgpa, appliedMinIelts, appliedNlpQuery]);

  // SWR Hook with silent background auto-refresh & stale-while-revalidate caching
  const { data, error, isLoading, isValidating } = useScholarships(queryParams);

  const backendScholarships = data?.scholarships || [];

  // Auto-load real international scholarships from live feed on mount
  useEffect(() => {
    fetch('/api/live-scholarships')
      .then((res) => res.json())
      .then((resData) => {
        const incoming = Array.isArray(resData?.scholarships) ? resData.scholarships : [];
        if (incoming.length > 0) {
          setLiveScholarships(incoming);
          try {
            localStorage.setItem('scbd_live_scholarships_v1', JSON.stringify(incoming));
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  const detectFundingType = (item: any): 'Full Funded' | 'Partial Funded' | 'Self Funded' | 'Other' => {
    if (item?.funding_type) return item.funding_type;
    const text = `${item?.amount || ''} ${item?.title || ''} ${item?.description || ''}`.toLowerCase();
    if (
      text.includes('fully funded') ||
      text.includes('full funded') ||
      text.includes('full-funded') ||
      text.includes('full fund') ||
      text.includes('full tuition') ||
      text.includes('100%')
    ) {
      return 'Full Funded';
    }
    if (text.includes('self funded') || text.includes('self-funded')) {
      return 'Self Funded';
    }
    if (text.includes('partial') || text.includes('stipend') || text.includes('waiver') || text.includes('up to $') || text.includes('grant')) {
      return 'Partial Funded';
    }
    return 'Other';
  };

  // Merge backend + live scholarships, then filter by funding type & active filters
  const scholarships = useMemo(() => {
    const seen = new Set<string>();
    const combined: any[] = [];

    for (const s of backendScholarships) {
      const key = (s.title || '').toLowerCase().trim();
      if (key && !seen.has(key)) {
        seen.add(key);
        combined.push(s);
      }
    }

    // Filter live scholarships by current search/country/category if any
    for (const s of liveScholarships) {
      const key = (s.title || '').toLowerCase().trim();
      if (!key || seen.has(key)) continue;

      if (appliedSearch) {
        const q = appliedSearch.toLowerCase();
        const matches =
          (s.title || '').toLowerCase().includes(q) ||
          (s.provider || '').toLowerCase().includes(q) ||
          (s.country || '').toLowerCase().includes(q) ||
          (s.description || '').toLowerCase().includes(q);
        if (!matches) continue;
      }
      if (selectedCountry && selectedCountry.toLowerCase() !== 'all') {
        if (!(s.country || '').toLowerCase().includes(selectedCountry.toLowerCase())) continue;
      }
      if (activeCategory !== 'All') {
        const catText = `${s.category || ''} ${s.level || ''} ${s.title || ''}`.toLowerCase();
        if (!catText.includes(activeCategory.toLowerCase().replace('.', ''))) continue;
      }

      seen.add(key);
      combined.push(s);
    }

    if (fundingFilter === 'All') return combined;
    return combined.filter((s) => detectFundingType(s) === fundingFilter);
  }, [backendScholarships, liveScholarships, fundingFilter, appliedSearch, selectedCountry, activeCategory]);
  const filterError = error ? (
    error.status === 400 && error.data?.min_cgpa 
      ? 'Min CGPA must be a valid number between 0.00 and 4.00.' 
      : error.status === 400 && error.data?.min_ielts
      ? 'IELTS score must be between 0.0 and 9.0.'
      : (error.message || 'Failed to load scholarships.')
  ) : '';

  useEffect(() => {
    if (countryParam) {
      setSelectedCountry(countryParam);
    }
    if (searchParam) {
      setSearch(searchParam);
      setAppliedSearch(searchParam);
    }
  }, [countryParam, searchParam]);

  const handleCategoryChange = (cat: string) => {
    setActiveCategory(cat);
  };

  const handleClearCountry = () => {
    setSelectedCountry('');
  };

  const handleApplyFilters = () => {
    setAppliedSearch(search);
    setAppliedMinCgpa(minCgpa);
    setAppliedMinIelts(minIelts);
    setAppliedNlpQuery(nlpQuery);
    setSidebarOpen(false); // Close on mobile after applying
  };

  const handleClearAll = () => {
    setSearch('');
    setAppliedSearch('');
    setMinCgpa('');
    setAppliedMinCgpa('');
    setMinIelts('');
    setAppliedMinIelts('');
    setNlpQuery('');
    setAppliedNlpQuery('');
    setSelectedCountry('');
    setActiveCategory('All');
    setFundingFilter('All');
  };

  // Count active filters for the badge
  const activeFilterCount = [
    appliedSearch,
    activeCategory !== 'All' ? activeCategory : '',
    selectedCountry,
    appliedMinCgpa,
    appliedMinIelts,
    appliedNlpQuery,
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-6 sm:py-10 lg:py-12">
        {/* Page Header */}
        <header className="mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl sm:text-3xl font-bold text-slate-900 mb-1">Scholarships</h1>
              {isValidating && !isLoading && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary animate-pulse">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping"></span>
                  Live Updating
                </span>
              )}
            </div>
            <p className="text-slate-500 text-sm font-medium">Find and apply for verified international opportunities.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Mobile filter toggle button */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="lg:hidden bg-white text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider border border-slate-200 hover:border-primary/30 transition-all flex items-center gap-2 shadow-sm"
            >
              <SlidersHorizontal size={16} />
              Filters
              {activeFilterCount > 0 && (
                <span className="bg-primary text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <Link href="/scholarships/add" className="bg-slate-900 text-white px-5 py-2.5 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-slate-800 transition-all flex items-center gap-2 shadow-lg shadow-slate-200">
               <Plus size={16} />
               Add Scholarship
            </Link>
          </div>
        </header>

        {/* Smart Search Banner */}
        <div className="mb-8 p-4 sm:p-5 bg-gradient-to-r from-primary/10 via-teal-50 to-emerald-50/50 border border-primary/20 rounded-2xl shadow-xs">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Bot className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary" size={20} />
              <input
                type="text"
                placeholder="Search by degree, country, field, or IELTS (e.g. Masters in Germany, IELTS 6.5)..."
                className="w-full pl-11 pr-4 py-3 bg-white border border-primary/20 rounded-xl outline-none focus:ring-2 focus:ring-primary/30 text-sm font-medium text-slate-900 placeholder:text-slate-400 shadow-xs"
                value={nlpQuery}
                onChange={(e) => setNlpQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleApplyFilters();
                  }
                }}
              />
            </div>
            <button
              onClick={handleApplyFilters}
              className="px-6 py-3 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-sm flex items-center justify-center gap-2"
            >
              <Search size={16} />
              Search
            </button>
          </div>
        </div>

        {/* Incomplete Profile Alert Banner */}
        {profileIncomplete && (
          <div className="mb-6 p-5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 animate-in fade-in duration-300">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-100 text-amber-800 rounded-xl">
                <AlertCircle size={22} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900">Your profile is incomplete</h4>
                <p className="text-xs text-amber-700 mt-0.5">Please update your CGPA, Major, and Target Countries to view Match Scores.</p>
              </div>
            </div>
            <Link href="/profile/edit" className="px-5 py-2.5 bg-amber-800 text-white rounded-xl text-xs font-black uppercase tracking-wider whitespace-nowrap hover:bg-amber-900 transition-colors shadow-sm">
              Complete Profile
            </Link>
          </div>
        )}

        {/* Two-column layout: Sidebar + Content */}
        <div className="flex gap-6">
          {/* ============ SIDEBAR FILTERS ============ */}
          {sidebarOpen && (
            <div
              className="fixed inset-0 bg-black/30 z-40 lg:hidden"
              onClick={() => setSidebarOpen(false)}
            />
          )}

          <aside
            className={`
              ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
              lg:translate-x-0
              fixed lg:static
              top-0 left-0
              h-full lg:h-auto
              w-80 lg:w-72
              z-50 lg:z-auto
              bg-white lg:bg-white
              border-r lg:border
              border-slate-200
              lg:rounded-2xl
              p-6 lg:p-5
              overflow-y-auto
              transition-transform duration-300 ease-in-out
              lg:transition-none
              flex-shrink-0
              shadow-xl lg:shadow-sm
              lg:sticky lg:top-6 lg:self-start
            `}
          >
            {/* Sidebar header */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-widest flex items-center gap-2">
                <SlidersHorizontal size={16} className="text-primary" />
                Filters
              </h2>
              <button
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1.5 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X size={18} className="text-slate-500" />
              </button>
            </div>

            {/* Keyword Search */}
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                Search Keyword
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  type="text"
                  placeholder="e.g., DAAD, Fulbright..."
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
                />
              </div>
            </div>

            {/* Category */}
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                Category
              </label>
              <div className="space-y-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => handleCategoryChange(cat)}
                    className={`w-full text-left px-3 py-2 rounded-xl text-sm font-semibold transition-all ${
                      activeCategory === cat
                        ? 'bg-primary/10 text-primary border border-primary/20'
                        : 'text-slate-600 hover:bg-slate-50 border border-transparent'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* IELTS Score Filter */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                  Your IELTS Score
                </label>
              </div>
              <div className="relative">
                <BookOpen className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  type="text"
                  placeholder="e.g., 6.0, 6.5, 7.0, 7.5"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                  value={minIelts}
                  onChange={(e) => setMinIelts(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Filters scholarships matching your IELTS requirement.</p>
            </div>

            {/* Min CGPA */}
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                Your CGPA
              </label>
              <input
                type="text"
                placeholder="0.00 - 4.00"
                className="w-full px-3 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                value={minCgpa}
                onChange={(e) => setMinCgpa(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
              />
            </div>

            {/* Country Filter */}
            <div className="mb-6">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-widest mb-2">
                Country
              </label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                <input
                  type="text"
                  placeholder="e.g., Japan, Germany..."
                  className="w-full pl-9 pr-8 py-2.5 border border-slate-200 bg-slate-50/50 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleApplyFilters()}
                />
                {selectedCountry && (
                  <button
                    onClick={handleClearCountry}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 hover:bg-slate-200 p-0.5 rounded-full transition-colors"
                    title="Clear country"
                  >
                    <X size={14} className="text-slate-400" />
                  </button>
                )}
              </div>
            </div>

            {/* Filter Error */}
            {filterError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-bold text-red-600 flex items-center gap-2">
                <AlertCircle size={14} className="shrink-0" />
                <span>{filterError}</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                onClick={handleApplyFilters}
                className="w-full py-2.5 bg-primary text-white rounded-xl text-xs font-black uppercase tracking-wider hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
              >
                Apply Filters
              </button>
              <button
                onClick={handleClearAll}
                className="w-full py-2.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-slate-200 transition-all flex items-center justify-center gap-2"
              >
                <RotateCcw size={13} />
                Clear All
              </button>
            </div>
          </aside>

          {/* ============ MAIN SCHOLARSHIP LIST ============ */}
          <div className="flex-1 min-w-0">
            {/* Active filter tags summary */}
            {activeFilterCount > 0 && (
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">Active:</span>
                {appliedNlpQuery && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded-lg text-[11px] font-bold">
                    <Search size={11} /> &ldquo;{appliedNlpQuery}&rdquo;
                    <button onClick={() => { setNlpQuery(''); setAppliedNlpQuery(''); }} className="hover:bg-teal-200 p-0.5 rounded-full ml-0.5"><X size={11} /></button>
                  </span>
                )}
                {appliedSearch && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-lg text-[11px] font-bold">
                    &ldquo;{appliedSearch}&rdquo;
                    <button onClick={() => { setSearch(''); setAppliedSearch(''); }} className="hover:bg-blue-200 p-0.5 rounded-full ml-0.5"><X size={11} /></button>
                  </span>
                )}
                {activeCategory !== 'All' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded-lg text-[11px] font-bold">
                    {activeCategory}
                    <button onClick={() => handleCategoryChange('All')} className="hover:bg-purple-200 p-0.5 rounded-full ml-0.5"><X size={11} /></button>
                  </span>
                )}
                {selectedCountry && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-[11px] font-bold">
                    <MapPin size={11} /> {selectedCountry}
                    <button onClick={handleClearCountry} className="hover:bg-emerald-200 p-0.5 rounded-full ml-0.5"><X size={11} /></button>
                  </span>
                )}
                {appliedMinIelts && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-lg text-[11px] font-bold">
                    <BookOpen size={11} /> IELTS ≥ {appliedMinIelts}
                    <button onClick={() => { setMinIelts(''); setAppliedMinIelts(''); }} className="hover:bg-indigo-200 p-0.5 rounded-full ml-0.5"><X size={11} /></button>
                  </span>
                )}
                {appliedMinCgpa && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-orange-50 text-orange-700 border border-orange-200 rounded-lg text-[11px] font-bold">
                    CGPA ≥ {appliedMinCgpa}
                    <button onClick={() => { setMinCgpa(''); setAppliedMinCgpa(''); }} className="hover:bg-orange-200 p-0.5 rounded-full ml-0.5"><X size={11} /></button>
                  </span>
                )}
              </div>
            )}

            {/* Funding Type Filter Chips */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {fundingTypes.map((ft) => (
                <button
                  key={ft}
                  onClick={() => setFundingFilter(ft)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all border ${
                    fundingFilter === ft
                      ? 'bg-teal-600 text-white border-teal-600 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-teal-300 hover:bg-teal-50/50'
                  }`}
                >
                  {ft}
                </button>
              ))}
            </div>

            {/* Results count */}
            {!isLoading && (
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">
                {scholarships.length} scholarship{scholarships.length !== 1 ? 's' : ''} found
              </p>
            )}

            {/* Scholarship Cards: Show skeleton only when truly no cached data available */}
            {!data && liveScholarships.length === 0 && isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-28 border border-slate-100 rounded-2xl animate-pulse bg-slate-50/50"></div>
                ))}
              </div>
            ) : (
              <div className="space-y-4 transition-opacity duration-300">
                {scholarships.length > 0 ? scholarships.map((item) => {
                  const score = matchScores[item.id];
                  const isExternal = Boolean(item.is_external);
                  const cardContent = (
                    <>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                           <h4 className="font-bold text-slate-900 group-hover:text-primary transition-colors text-base sm:text-lg truncate">{item.title}</h4>
                           {item.amount && <span className="text-[9px] bg-emerald-50 text-emerald-600 px-2.5 py-0.5 rounded-lg font-black uppercase tracking-widest border border-emerald-100">{item.amount}</span>}
                           {isExternal && (
                             <span className="text-[9px] bg-teal-50 text-teal-700 px-2 py-0.5 rounded-lg font-bold uppercase tracking-wider border border-teal-200">
                               Live Feed
                             </span>
                           )}

                           {/* IELTS badge if available */}
                           {item.min_ielts && (
                             <span className="text-[9px] bg-indigo-50 text-indigo-700 px-2.5 py-0.5 rounded-lg font-black uppercase tracking-widest border border-indigo-100 flex items-center gap-1">
                               IELTS: {item.min_ielts}
                             </span>
                           )}

                           {/* AI Match Score Badge */}
                           {showMatchScores && score !== undefined && (
                             <span className={`text-[10px] font-black px-2.5 py-1 rounded-xl border uppercase tracking-wider flex items-center gap-1 shadow-sm ${
                               score >= 70
                                 ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                 : score >= 40
                                 ? 'bg-amber-50 text-amber-700 border-amber-200'
                                 : 'bg-slate-100 text-slate-600 border-slate-200'
                             }`}>
                               <Sparkles size={12} />
                               {score}% Match
                             </span>
                           )}

                           {item.is_applied && (
                             <span className="text-[9px] bg-blue-50 text-blue-600 px-2.5 py-0.5 rounded-lg font-black uppercase tracking-widest border border-blue-100 flex items-center gap-0.5">
                               Applied
                             </span>
                           )}
                        </div>
                        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-slate-500 text-xs font-bold uppercase tracking-tight opacity-70">
                          <span className="flex items-center gap-1.5"><MapPin size={14} className="text-primary" /> {item.country}</span>
                          <span className="flex items-center gap-1.5"><GraduationCap size={14} className="text-primary" /> {item.level}</span>
                          <span className="flex items-center gap-1.5 text-slate-400">
                            Deadline: {typeof item.deadline === 'object' && item.deadline !== null ? (item.deadline.date || item.deadline.type || 'Ongoing') : (item.deadline || 'Ongoing')}
                          </span>
                        </div>
                      </div>
                      <div className="text-slate-300 group-hover:text-primary group-hover:translate-x-1 transition-all self-end sm:self-center">
                        <ArrowRight size={20} />
                      </div>
                    </>
                  );

                  const cardClass = "group border border-slate-100/80 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 hover:border-primary/30 transition-all bg-white hover:bg-slate-50/50 shadow-sm hover:shadow-md w-full max-w-full overflow-hidden";

                  return isExternal ? (
                    <a
                      key={item.id}
                      href={item.official_link || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cardClass}
                    >
                      {cardContent}
                    </a>
                  ) : (
                    <Link
                      key={item.id}
                      href={`/scholarships/${item.id}`}
                      prefetch={true}
                      onMouseEnter={() => {
                        apiService.getScholarshipDetail(item.id).catch(() => {});
                      }}
                      className={cardClass}
                    >
                      {cardContent}
                    </Link>
                  );
                }) : (
                  <div className="text-center py-24 border border-slate-200 rounded-2xl border-dashed bg-slate-50/30">
                     <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">No scholarships found</p>
                     <button
                       onClick={handleClearAll}
                       className="mt-6 text-primary font-black text-xs uppercase tracking-[0.2em] hover:underline"
                     >
                       Clear Filters
                     </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      <footer className="py-12 border-t border-slate-200 mb-20 lg:mb-0">
        <div className="max-w-6xl mx-auto px-8 flex flex-col sm:flex-row justify-between items-center gap-6">
           <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em]">© 2026 ScholarshipConnectBD</p>
           <div className="flex gap-10">
             <Link href="/privacy" className="text-slate-400 hover:text-primary text-[10px] font-black uppercase tracking-[0.2em] transition-colors">Privacy</Link>
             <Link href="/terms" className="text-slate-400 hover:text-primary text-[10px] font-black uppercase tracking-[0.2em] transition-colors">Terms</Link>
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

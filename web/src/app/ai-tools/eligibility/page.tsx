"use client";

import React, { useState, useEffect } from 'react';
import Header from '@/components/Header';
import {
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Loader2,
  GraduationCap,
  BookOpen,
  MapPin,
  RefreshCw,
  AlertCircle,
  User,
  Sliders,
  ExternalLink,
  Cpu,
  Globe
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { apiService } from '@/lib/api';
import { Scholarship } from '@/types';
import Link from 'next/link';

const DEFAULT_MAJORS = [
  'Computer Science', 'Engineering', 'Software Engineering',
  'Business & Management', 'Data Science & Artificial Intelligence',
  'Public Health & Medicine', 'Environmental Science',
  'Physics & Mathematics', 'Law & International Relations',
  'Economics & Finance', 'Electrical Engineering', 'Biotechnology'
];

const DEFAULT_COUNTRIES = [
  'USA', 'United States', 'United Kingdom', 'Canada', 'Germany',
  'Australia', 'Japan', 'South Korea', 'Netherlands', 'Sweden',
  'Switzerland', 'France', 'Hungary', 'Norway', 'Finland'
];

export default function EligibilityPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [scholarships, setScholarships] = useState<Scholarship[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('scbd_scholarships_list_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) return parsed;
        }
      } catch {}
    }
    return [];
  });
  const [selectedScholarshipId, setSelectedScholarshipId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('scbd_scholarships_list_v1');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return String(parsed[0].id);
        }
      } catch {}
    }
    return '';
  });
  const [customIelts, setCustomIelts] = useState<string>('');
  const [customLevel, setCustomLevel] = useState<string>('');
  const [customMajor, setCustomMajor] = useState<string>('');
  const [suggestedMajors, setSuggestedMajors] = useState<string[]>([...DEFAULT_MAJORS].sort());
  const [customTargetCountries, setCustomTargetCountries] = useState<string>('');
  const [suggestedCountries, setSuggestedCountries] = useState<string[]>([...DEFAULT_COUNTRIES].sort());
  const normalizeAcademicLevel = (val: string): string => {
    if (!val) return '';
    const clean = val.trim().toLowerCase();
    if (clean.includes('hsc') || clean.includes('high school') || clean.includes('a-level')) return 'Bachelors';
    if (clean.includes('bachelor') || clean.includes('undergrad')) return 'Bachelors';
    if (clean.includes('master') || clean.includes('grad')) return 'Masters';
    if (clean.includes('phd') || clean.includes('doctor')) return 'PhD';
    if (clean.includes('postdoc')) return 'Postdoc';
    return val;
  };
  const [savedProfile, setSavedProfile] = useState<any>(null);

  const [toastMsg, setToastMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToastMsg({ text, type });
    setTimeout(() => setToastMsg(null), 3500);
  };

  const [checking, setChecking] = useState<boolean>(false);
  const [nlpAnalysis, setNlpAnalysis] = useState<string | null>(null);
  const [quickResult, setQuickResult] = useState<{
    score: number;
    ieltsPass: boolean;
    ieltsInvalid: boolean;
    levelPass: boolean;
    fieldPass: boolean;
    countryPass: boolean;
    minIeltsReq: number;
  } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
      return;
    }

    if (user) {
      loadInitialData();
    }
  }, [user, authLoading]);

  const loadInitialData = async () => {
    try {
      const [scholarRes, profileRes, autocompleteRes, countryAutocompleteRes] = await Promise.all([
        apiService.getScholarships(),
        apiService.getProfile(),
        apiService.getAutocomplete('field'),
        apiService.getAutocomplete('country')
      ]);

      const majorsSet = new Set<string>(DEFAULT_MAJORS);
      const countriesSet = new Set<string>(DEFAULT_COUNTRIES);

      if (autocompleteRes.ok && Array.isArray(autocompleteRes.data)) {
        autocompleteRes.data.forEach((m: string) => {
          if (m && m.trim()) majorsSet.add(m.trim());
        });
      }

      if (countryAutocompleteRes.ok && Array.isArray(countryAutocompleteRes.data)) {
        countryAutocompleteRes.data.forEach((c: string) => {
          if (c && c.trim()) countriesSet.add(c.trim());
        });
      }

      if (scholarRes.ok && scholarRes.data) {
        const list = Array.isArray(scholarRes.data)
          ? scholarRes.data
          : ((scholarRes.data as any)?.results || []);
        if (Array.isArray(list) && list.length > 0) {
          setScholarships(list);
          setSelectedScholarshipId((prev) => prev || list[0].id.toString());
          try {
            localStorage.setItem('scbd_scholarships_list_v1', JSON.stringify(list));
          } catch {}

          list.forEach((s: any) => {
            if (s.field && s.field.trim() && s.field !== 'General' && s.field !== 'Any') {
              s.field.split(',').forEach((f: string) => {
                const clean = f.trim();
                if (clean) majorsSet.add(clean);
              });
            }
            if (s.country && s.country.trim()) {
              s.country.split(',').forEach((c: string) => {
                const clean = c.replace(/[\(\)]/g, '').trim();
                if (clean && clean.length > 1) countriesSet.add(clean);
              });
            }
          });
        }
      }

      setSuggestedMajors(Array.from(majorsSet).sort());
      setSuggestedCountries(Array.from(countriesSet).sort());

      if (profileRes.ok && profileRes.data) {
        setSavedProfile(profileRes.data);
      }
    } catch (err) {
      console.error('[EligibilityPage] Error loading data:', err);
    }
  };

  const selectedScholarship = scholarships.find(
    s => s.id.toString() === selectedScholarshipId
  );

  const handleRunAnalysis = async () => {
    if (!selectedScholarship) return;

    setChecking(true);
    setNlpAnalysis(null);
    setQuickResult(null);

    // 1. Rule-Based NLP Threshold Match
    const parsedIelts = parseFloat(customIelts);
    const hasIelts: boolean = Boolean(customIelts && !isNaN(parsedIelts) && parsedIelts > 0);
    const ieltsInvalid: boolean = Boolean(hasIelts && (parsedIelts > 9.0 || parsedIelts < 0));
    const userIeltsNum = hasIelts ? parsedIelts : 0;

    const eligText = selectedScholarship.eligibility || selectedScholarship.description || '';
    const matchIelts = eligText.match(/IELTS\s*[:>=]?\s*(\d+(\.\d+)?)/i);
    const minIeltsReq = matchIelts ? parseFloat(matchIelts[1]) : (selectedScholarship.min_ielts || 6.5);

    // IELTS pass is only true if valid and meets threshold
    const ieltsPass: boolean = hasIelts && !ieltsInvalid && userIeltsNum >= minIeltsReq;
    const levelPass: boolean = Boolean(
      customLevel && selectedScholarship.level && (
        selectedScholarship.level.toLowerCase().includes(customLevel.toLowerCase()) ||
        customLevel.toLowerCase().includes(selectedScholarship.level.toLowerCase())
      )
    );
    const fieldPass: boolean = Boolean(
      customMajor && selectedScholarship.field && (
        selectedScholarship.field.toLowerCase().includes(customMajor.toLowerCase()) ||
        customMajor.toLowerCase().includes(selectedScholarship.field.toLowerCase())
      )
    );

    // Country criteria match
    const userCountries = customTargetCountries
      .split(',')
      .map(c => c.trim().toLowerCase())
      .filter(Boolean);
    const schCountry = (selectedScholarship.country || '').toLowerCase();

    const countryPass: boolean = Boolean(
      userCountries.length > 0 && schCountry && (
        userCountries.some(uc => schCountry.includes(uc) || uc.includes(schCountry))
      )
    );

    // Calculate realistic score based on filled criteria
    let matchScore = 0;
    if (!hasIelts && !customLevel && !customMajor && userCountries.length === 0) {
      matchScore = 0; // Profile is completely empty
    } else {
      let totalCriteria = 0;
      let matchedCriteria = 0;

      if (hasIelts) {
        totalCriteria += 30;
        if (ieltsPass) matchedCriteria += 30;
      }
      if (customLevel) {
        totalCriteria += 25;
        if (levelPass) matchedCriteria += 25;
      }
      if (customMajor) {
        totalCriteria += 25;
        if (fieldPass) matchedCriteria += 25;
      }
      if (userCountries.length > 0) {
        totalCriteria += 20;
        if (countryPass) matchedCriteria += 20;
      }

      matchScore = totalCriteria > 0 ? Math.round((matchedCriteria / totalCriteria) * 100) : 0;
    }

    setQuickResult({
      score: matchScore,
      ieltsPass,
      ieltsInvalid,
      levelPass,
      fieldPass,
      countryPass,
      minIeltsReq
    });

    // 2. Pure NLP Model Analysis Call
    try {
      const res = await apiService.aiCheckEligibility(selectedScholarship.id, {
        ielts_score: customIelts || undefined,
        academic_level: customLevel || undefined,
        major_course: customMajor || undefined,
      });
      if (res.ok && res.data) {
        const analysisText = res.data.analysis || res.data.result || res.data.feedback || '';
        setNlpAnalysis(analysisText);
      } else {
        const errMsg = res.data?.error || res.data?.message || 'Daily AI limit reached (5/day). Upgrade to Pro for unlimited access.';
        setNlpAnalysis(`⚠️ ${errMsg}\n\nNote: Basic criteria evaluation above is calculated locally and remains functional.`);
        showToast(errMsg, 'error');
      }
    } catch (err: any) {
      console.error('[EligibilityPage] NLP evaluation error:', err);
      const errMsg = err?.message || 'Failed to complete NLP analysis.';
      setNlpAnalysis(`⚠️ ${errMsg}`);
      showToast(errMsg, 'error');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Header />

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-5 py-3 rounded-2xl shadow-xl text-white text-xs font-bold transition-all animate-in fade-in slide-in-from-top-4 duration-200 ${
          toastMsg.type === 'success' ? 'bg-emerald-600' : toastMsg.type === 'error' ? 'bg-red-600' : 'bg-slate-900'
        }`}>
          {toastMsg.type === 'success' ? (
            <CheckCircle2 size={18} className="shrink-0" />
          ) : (
            <AlertCircle size={18} className="shrink-0" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 sm:px-3 sm:px-6 py-5 sm:py-8 sm:py-12">
        {/* Page Banner Header */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-6 sm:p-10 mb-8 shadow-sm">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center shrink-0 border border-emerald-100 shadow-sm">
                <ShieldCheck size={28} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                    ScholarConnect NLP Engine
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">NLP Eligibility Checker</h1>
                <p className="text-slate-500 text-xs sm:text-sm font-medium mt-1">
                  Evaluate your IELTS score, major, and degree against real scholarship criteria.
                </p>
              </div>
            </div>

            <Link
              href="/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-all border border-slate-200 shadow-sm shrink-0"
            >
              <User size={14} />
              Edit Profile Criteria
            </Link>
          </div>
        </div>

        {/* Input Form & Selection Section */}
        <div className="grid lg:grid-cols-3 gap-8">

          {/* Left Column: Form Settings */}
          <div className="lg:col-span-1 space-y-6">

            {/* Profile Info Summary Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                  <Sliders size={14} className="text-emerald-600" />
                  Candidate Criteria
                </h3>
                {savedProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      if (savedProfile.ielts_score) setCustomIelts(savedProfile.ielts_score.toString());
                      const lvl = savedProfile.academic_level || savedProfile.current_level || savedProfile.degree_level;
                      if (lvl) {
                        setCustomLevel(normalizeAcademicLevel(lvl));
                      }
                      if (savedProfile.major_course) setCustomMajor(savedProfile.major_course);
                      if (savedProfile.target_countries) setCustomTargetCountries(savedProfile.target_countries);
                      showToast('Filled criteria from your profile!', 'success');
                    }}
                    className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-all"
                  >
                    Load My Profile
                  </button>
                )}
              </div>

              <div className="space-y-4 text-xs font-medium">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-slate-400 font-bold">IELTS Score (out of 9.0)</label>
                    {customIelts && (parseFloat(customIelts) > 9.0 || parseFloat(customIelts) < 0) && (
                      <span className="text-[10px] text-red-500 font-bold flex items-center gap-1">
                        <AlertCircle size={10} /> Max 9.0
                      </span>
                    )}
                  </div>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="9.0"
                    placeholder="e.g. 6.5"
                    value={customIelts}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCustomIelts(val);
                      const num = parseFloat(val);
                      if (val && !isNaN(num) && (num > 9.0 || num < 0)) {
                        showToast('Invalid IELTS score! IELTS must be between 0.0 and 9.0', 'error');
                      }
                    }}
                    className={`w-full px-4 py-2.5 bg-slate-50 border rounded-xl outline-none font-bold text-slate-900 transition-all ${
                      customIelts && (parseFloat(customIelts) > 9.0 || parseFloat(customIelts) < 0)
                        ? 'border-red-400 focus:ring-2 focus:ring-red-400/20 focus:border-red-500 bg-red-50/30'
                        : 'border-slate-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500'
                    }`}
                  />
                  {customIelts && (parseFloat(customIelts) > 9.0 || parseFloat(customIelts) < 0) && (
                    <p className="text-[10px] text-red-500 font-medium mt-1">
                      ⚠️ Invalid IELTS score entered ({customIelts}). Please enter a valid score between 0.0 and 9.0.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">Academic Level</label>
                  <select
                    value={customLevel}
                    onChange={(e) => setCustomLevel(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-slate-900 shadow-sm"
                  >
                    <option value="">Select Level...</option>
                    <option value="HSC">HSC / A-Level / High School</option>
                    <option value="Bachelors">Bachelors (Undergraduate)</option>
                    <option value="Masters">Masters (Graduate)</option>
                    <option value="PhD">PhD (Doctorate)</option>
                    <option value="Postdoc">Postdoctoral Research</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1">
                    Major / Field of Study
                  </label>

                  {/* Database Dropdown Suggestion Select */}
                  <select
                    value={customMajor}
                    onChange={(e) => setCustomMajor(e.target.value)}
                    className="w-full px-4 py-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-slate-900 shadow-sm transition-all mb-2"
                  >
                    <option value="">-- Choose Major from Database --</option>
                    {suggestedMajors.map((m, idx) => (
                      <option key={idx} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>

                  {/* Manual Type / Search Input */}
                  <div className="relative">
                    <input
                      type="text"
                      list="major-suggestions-list"
                      placeholder="Or type custom major..."
                      value={customMajor}
                      onChange={(e) => setCustomMajor(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-slate-900"
                    />
                    <datalist id="major-suggestions-list">
                      {suggestedMajors.map((m, i) => (
                        <option key={i} value={m} />
                      ))}
                    </datalist>
                  </div>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">
                    Pick from the database dropdown or type your major above.
                  </p>
                </div>

                <div>
                  <label className="block text-slate-400 font-bold mb-1 flex items-center gap-1.5">
                    <Globe size={13} className="text-emerald-600" />
                    Target Countries
                  </label>

                  {/* Quick Select from Available Countries */}
                  <select
                    value=""
                    onChange={(e) => {
                      const selectedVal = e.target.value;
                      if (!selectedVal) return;
                      const existing = customTargetCountries
                        ? customTargetCountries.split(',').map(c => c.trim()).filter(Boolean)
                        : [];
                      if (!existing.includes(selectedVal)) {
                        const updated = [...existing, selectedVal].join(', ');
                        setCustomTargetCountries(updated);
                      }
                    }}
                    className="w-full px-4 py-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-slate-900 shadow-sm transition-all mb-2"
                  >
                    <option value="">+ Add Country from Database...</option>
                    {suggestedCountries.map((c, idx) => (
                      <option key={idx} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  {/* Manual Type / Comma-separated Input */}
                  <div className="relative">
                    <input
                      type="text"
                      list="country-suggestions-list"
                      placeholder="e.g. USA, Canada, Germany, UK"
                      value={customTargetCountries}
                      onChange={(e) => setCustomTargetCountries(e.target.value)}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 font-bold text-slate-900"
                    />
                    <datalist id="country-suggestions-list">
                      {suggestedCountries.map((c, i) => (
                        <option key={i} value={c} />
                      ))}
                    </datalist>
                  </div>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">
                    Select countries above or type comma-separated target countries.
                  </p>
                </div>
              </div>
            </div>

            {/* Target Scholarship Selection */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                <BookOpen size={14} className="text-emerald-600" />
                Select Scholarship
              </h3>

              {scholarships.length > 0 ? (
                <div className="space-y-3">
                  <select
                    value={selectedScholarshipId}
                    onChange={(e) => setSelectedScholarshipId(e.target.value)}
                    className="w-full p-3.5 border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-xs font-bold bg-white text-slate-900 shadow-sm"
                  >
                    {scholarships.map((sch) => (
                      <option key={sch.id} value={sch.id.toString()}>
                        {sch.title} ({sch.country})
                      </option>
                    ))}
                  </select>

                  {selectedScholarship && (
                    <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-xs space-y-2">
                      <p className="font-bold text-slate-900">{selectedScholarship.title}</p>
                      <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 font-bold">
                        <span className="flex items-center gap-1 bg-white px-2 py-1 rounded border border-slate-200">
                          <MapPin size={10} className="text-emerald-600" /> {selectedScholarship.country}
                        </span>
                        <span className="flex items-center gap-1 bg-white px-2 py-1 rounded border border-slate-200">
                          <GraduationCap size={10} className="text-emerald-600" /> {selectedScholarship.level}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400 font-medium">No active scholarships found to check.</p>
              )}

              <button
                onClick={handleRunAnalysis}
                disabled={checking || !selectedScholarship}
                className="w-full mt-6 bg-slate-900 text-white py-4 rounded-xl font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center gap-2 shadow-lg shadow-slate-900/10 disabled:opacity-50"
              >
                {checking ? (
                  <>
                    <Loader2 size={16} className="animate-spin text-emerald-400" />
                    Running NLP Matcher...
                  </>
                ) : (
                  <>
                    Run NLP Analysis
                    <Cpu size={16} className="text-emerald-400" />
                  </>
                )}
              </button>
            </div>

          </div>

          {/* Right Column: Analysis Results Display */}
          <div className="lg:col-span-2">
            {quickResult ? (
              <div className="space-y-6">

                {/* Score Header Card */}
                <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 relative z-10">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400 block mb-1">Overall Compatibility</span>
                      <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                        {selectedScholarship?.title}
                      </h2>
                      <p className="text-xs text-slate-500 font-medium mt-1">
                        Country: <span className="font-bold text-slate-800">{selectedScholarship?.country}</span> | Field: <span className="font-bold text-slate-800">{selectedScholarship?.field}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-4 bg-emerald-50 border border-emerald-100 p-4 rounded-2xl shrink-0">
                      <div className="text-center">
                        <p className="text-4xl font-black text-emerald-600 leading-none">{quickResult.score}%</p>
                        <p className="text-[9px] font-black uppercase tracking-wider text-emerald-700 mt-1">
                          {quickResult.score >= 75 ? 'Strong Match' : quickResult.score >= 50 ? 'Moderate Match' : 'Potential Gap'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Breakdown Grid */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className={`p-5 rounded-2xl border ${
                    quickResult.ieltsInvalid
                      ? 'bg-red-50/70 border-red-200 text-red-950'
                      : quickResult.ieltsPass
                      ? 'bg-emerald-50/50 border-emerald-100 text-emerald-900'
                      : 'bg-red-50/50 border-red-100 text-red-900'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-70">IELTS Requirement</span>
                      {quickResult.ieltsInvalid ? (
                        <span className="text-[9px] font-black bg-red-100 text-red-700 px-2 py-0.5 rounded-full uppercase">Invalid</span>
                      ) : quickResult.ieltsPass ? (
                        <CheckCircle2 size={18} className="text-emerald-600" />
                      ) : (
                        <XCircle size={18} className="text-red-500" />
                      )}
                    </div>
                    <p className={`text-base font-bold ${quickResult.ieltsInvalid ? 'text-red-600' : ''}`}>
                      {customIelts || '0.0'} / 9.0
                    </p>
                    <p className="text-[10px] opacity-80 mt-1 font-medium">
                      {quickResult.ieltsInvalid
                        ? '⚠️ IELTS must be ≤ 9.0'
                        : `Req: ~${quickResult.minIeltsReq.toFixed(1)}+ IELTS`}
                    </p>
                  </div>

                  <div className={`p-5 rounded-2xl border ${
                    !customLevel
                      ? 'bg-slate-50 border-slate-200 text-slate-700'
                      : quickResult.levelPass
                      ? 'bg-emerald-50/50 border-emerald-100 text-emerald-900'
                      : 'bg-amber-50/50 border-amber-100 text-amber-900'
                  }`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Academic Level</span>
                      {!customLevel ? (
                        <span className="text-[9px] font-bold bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full uppercase">Not Selected</span>
                      ) : quickResult.levelPass ? (
                        <CheckCircle2 size={18} className="text-emerald-600" />
                      ) : (
                        <AlertCircle size={18} className="text-amber-500" />
                      )}
                    </div>
                    <p className="text-base font-bold capitalize">{customLevel || 'Not Selected'}</p>
                    <p className="text-[10px] opacity-80 mt-1 font-medium">Target: {selectedScholarship?.level || 'All'}</p>
                  </div>

                  <div className={`p-5 rounded-2xl border ${quickResult.fieldPass ? 'bg-emerald-50/50 border-emerald-100 text-emerald-900' : 'bg-amber-50/50 border-amber-100 text-amber-900'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Field Alignment</span>
                      {quickResult.fieldPass ? <CheckCircle2 size={18} className="text-emerald-600" /> : <AlertCircle size={18} className="text-amber-500" />}
                    </div>
                    <p className="text-base font-bold truncate capitalize">{customMajor || 'General'}</p>
                    <p className="text-[10px] opacity-80 mt-1 font-medium truncate">Field: {selectedScholarship?.field || 'General'}</p>
                  </div>

                  <div className={`p-5 rounded-2xl border ${quickResult.countryPass ? 'bg-emerald-50/50 border-emerald-100 text-emerald-900' : 'bg-amber-50/50 border-amber-100 text-amber-900'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest opacity-70">Target Country</span>
                      {quickResult.countryPass ? <CheckCircle2 size={18} className="text-emerald-600" /> : <AlertCircle size={18} className="text-amber-500" />}
                    </div>
                    <p className="text-base font-bold truncate">{customTargetCountries || 'Any Destination'}</p>
                    <p className="text-[10px] opacity-80 mt-1 font-medium truncate">Scholarship: {selectedScholarship?.country || 'Global'}</p>
                  </div>
                </div>

                {/* NLP Analysis Section */}
                {nlpAnalysis && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
                    <div className="flex items-center gap-3 mb-4 pb-4 border-b border-slate-100">
                      <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                        <Cpu size={18} />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">ScholarConnect NLP Evaluation Report</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Deterministic NLP Keyword & Criteria Analysis</p>
                      </div>
                    </div>

                    <div className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium whitespace-pre-line bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
                      {nlpAnalysis}
                    </div>
                  </div>
                )}

                {/* Footer Action Bar */}
                <div className="flex flex-col sm:flex-row gap-4 pt-2">
                  {selectedScholarship && (
                    <Link
                      href={`/scholarships/${selectedScholarship.id}`}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
                    >
                      View Scholarship Details
                      <ExternalLink size={16} />
                    </Link>
                  )}

                  <button
                    onClick={handleRunAnalysis}
                    className="px-6 py-4 border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-2xl font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={14} />
                    Re-Analyze
                  </button>
                </div>

              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center flex flex-col items-center justify-center min-h-[420px] shadow-sm">
                <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mb-6 border border-emerald-100">
                  <ShieldCheck size={36} />
                </div>
                <h2 className="text-lg font-bold text-slate-900 mb-2">Ready to Verify Eligibility</h2>
                <p className="text-slate-500 text-xs sm:text-sm max-w-md font-medium leading-relaxed mb-6">
                  Select a major from the database dropdown, pick a target scholarship, and click &ldquo;Run NLP Analysis&rdquo; to evaluate your profile parameters.
                </p>
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest">
                  <Cpu size={12} className="text-emerald-600" />
                  Powered by ScholarConnect NLP Match Engine
                </div>
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}

"use client";

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { apiService } from '@/lib/api';
import { Scholarship } from '@/types';
import {
  Calendar, Briefcase, Heart, ArrowLeft, Globe, ShieldCheck,
  Brain, DollarSign, GraduationCap, Link as LinkIcon, Mail, Share2, CheckCircle2
} from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import Header from '@/components/Header';

function getCachedScholarship(id: string | string[] | undefined): Scholarship | null {
  if (typeof window === 'undefined' || !id) return null;
  try {
    const detailSaved = localStorage.getItem(`scbd_scholarship_detail_${id}`);
    if (detailSaved) return JSON.parse(detailSaved);
    const listSaved = localStorage.getItem('scbd_scholarships_list_v1');
    if (listSaved) {
      const list = JSON.parse(listSaved);
      if (Array.isArray(list)) {
        const found = list.find((item: any) => String(item.id) === String(id));
        if (found) return found;
      }
    }
  } catch {}
  return null;
}

export default function ScholarshipDetail() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [scholarship, setScholarship] = useState<Scholarship | null>(() => getCachedScholarship(id));
  const [fetchDone, setFetchDone] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [saveId, setSaveId] = useState<number | null>(null);
  const [aiSop, setAiSop] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    const cached = getCachedScholarship(id);
    if (cached && !scholarship) {
      setScholarship(cached);
    }

    const loadDetail = async () => {
      try {
        const res = await apiService.getScholarshipDetail(id as string);
        if (res.ok && res.data) {
          setScholarship(res.data);
          setIsSaved(!!res.data.is_saved);
          setSaveId(res.data.save_id || null);
          try {
            localStorage.setItem(`scbd_scholarship_detail_${id}`, JSON.stringify(res.data));
          } catch {}
        }
      } catch {}
      setFetchDone(true);
    };
    loadDetail();
  }, [id]);

  const handleApply = () => {
    if (scholarship?.official_link) {
      window.open(scholarship.official_link, '_blank');
      return;
    }
    window.open(
      'https://www.google.com/search?q=' + encodeURIComponent((scholarship?.title || '') + ' official application link'),
      '_blank'
    );
  };

  const handleSave = async () => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (isSaved && saveId) {
      const res = await apiService.unsaveScholarship(saveId);
      if (res.ok) {
        setIsSaved(false);
        setSaveId(null);
      }
    } else if (scholarship?.id) {
      const res = await apiService.saveScholarship(scholarship.id as number);
      if (res.ok) {
        setIsSaved(true);
        setSaveId(res.data.id);
      }
    }
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: scholarship?.title,
        text: `Check out this scholarship: ${scholarship?.title}`,
        url: window.location.href,
      }).catch(console.error);
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Link copied to clipboard!');
    }
  };

  const handleAgencyApply = () => {
    if (!user) {
      router.push('/login');
      return;
    }
    router.push(`/scholarships/apply/agency/${id}?title=${encodeURIComponent(scholarship?.title || '')}`);
  };

  const handleGenerateSOP = () => {
    if (!user) {
      router.push('/login');
      return;
    }
    router.push(`/ai-tools/sop-helper?scholarshipId=${scholarship?.id}&scholarshipTitle=${encodeURIComponent(scholarship?.title || '')}`);
  };

  if (!scholarship && !fetchDone) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
      </div>
    );
  }

  if (!scholarship) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="max-w-3xl mx-auto px-4 py-16 text-center">
          <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 space-y-4">
            <div className="w-14 h-14 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mx-auto border border-amber-100">
              <GraduationCap size={28} />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Scholarship Not Found</h1>
            <p className="text-slate-500 text-sm max-w-md mx-auto">
              The scholarship you requested (ID: {id}) could not be found. It may have expired or been removed.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row justify-center gap-3">
              <button
                onClick={() => router.push('/scholarships')}
                className="px-5 py-2.5 bg-primary hover:bg-primary/90 text-white font-semibold text-xs rounded-xl transition flex items-center justify-center gap-2"
              >
                <ArrowLeft size={15} />
                Browse Scholarships
              </button>
              <button
                onClick={() => router.back()}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition"
              >
                Go Back
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const deadlineText =
    typeof scholarship.deadline === 'object' && scholarship.deadline !== null
      ? ((scholarship.deadline as any).date || (scholarship.deadline as any).type || 'Ongoing')
      : (scholarship.deadline || 'Ongoing');

  const daysLeft =
    typeof scholarship.deadline === 'string' && scholarship.deadline
      ? Math.ceil((new Date(scholarship.deadline).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))
      : null;

  const dailyLimit = user?.ai_daily_limit ?? 5;
  const usedCount = user?.ai_usage_count ?? 0;
  const remainingCount = Math.max(0, dailyLimit - usedCount);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      {/* Top Header Strip */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 text-slate-500 hover:text-primary transition-colors text-xs font-semibold mb-4"
          >
            <ArrowLeft size={15} />
            Back to Scholarships
          </button>

          <div className="flex flex-wrap items-center gap-2 mb-3">
            {scholarship.level && (
              <span className="text-[11px] bg-primary/10 text-primary px-2.5 py-0.5 rounded-md font-semibold">
                {scholarship.level}
              </span>
            )}
            {scholarship.field && (
              <span className="text-[11px] bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-md font-semibold border border-blue-100">
                {scholarship.field}
              </span>
            )}
            {scholarship.is_applied && (
              <span className="text-[11px] bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-md font-semibold border border-emerald-200 inline-flex items-center gap-1">
                <CheckCircle2 size={12} />
                Applied: {scholarship.application_status}
              </span>
            )}
            {user && scholarship.min_cgpa && (
              <span className={`text-[11px] px-2.5 py-0.5 rounded-md font-semibold border inline-flex items-center gap-1 ${
                (user.cgpa || 0) >= scholarship.min_cgpa
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}>
                <ShieldCheck size={12} />
                {(user.cgpa || 0) >= scholarship.min_cgpa ? 'GPA Eligible' : 'GPA Below Target'}
              </span>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug mb-2">
            {scholarship.title}
          </h1>
          <p className="text-sm text-slate-500">
            Provided by <span className="font-semibold text-slate-800">{scholarship.provider}</span>
          </p>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Content */}
          <div className="lg:col-span-2 space-y-5">
            {(scholarship.image || scholarship.image_url) && (
              <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-200 bg-white">
                <img src={scholarship.image || scholarship.image_url} alt={scholarship.title} className="w-full h-full object-cover" />
              </div>
            )}

            {/* Overview */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Overview</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {scholarship.description || `The ${scholarship.title} is an opportunity for international students to pursue higher education abroad with financial support and academic resources.`}
              </p>
            </section>

            {/* AI Tools (right after Overview) */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                onClick={handleGenerateSOP}
                className="flex items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-xl hover:border-primary/40 transition text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Brain size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-900">SOP Helper</p>
                      {!user?.is_pro && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                          PRO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">Draft your Statement of Purpose</p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-semibold px-2 py-1 rounded-md bg-slate-100 text-slate-600">
                  {user?.is_pro ? 'Unlimited' : `${remainingCount}/${dailyLimit} left`}
                </span>
              </button>

              <button
                onClick={() => router.push(user?.is_pro ? '/ai-tools/eligibility' : '/upgrade-pro')}
                className="flex items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-xl hover:border-primary/40 transition text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <ShieldCheck size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-slate-900">Eligibility Check</p>
                      {!user?.is_pro && (
                        <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                          PRO
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">Verify your profile match</p>
                  </div>
                </div>
                <span className="shrink-0 text-[11px] font-semibold px-2 py-1 rounded-md bg-slate-100 text-slate-600">
                  {user?.is_pro ? 'Unlimited' : `${remainingCount}/${dailyLimit} left`}
                </span>
              </button>
            </section>

            {/* What's Covered */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">What&apos;s Covered</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(scholarship.amount?.toLowerCase().includes('full') || !scholarship.amount) ? (
                  ['Full Tuition Fees', 'Living Allowance', 'Airfare Coverage', 'Health Insurance'].map((item) => (
                    <div key={item} className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-100">
                      <ShieldCheck size={16} className="text-primary shrink-0" />
                      {item}
                    </div>
                  ))
                ) : (
                  <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 bg-slate-50 px-3.5 py-2.5 rounded-lg border border-slate-100 sm:col-span-2">
                    <DollarSign size={16} className="text-primary shrink-0" />
                    Award Amount: {scholarship.amount}
                  </div>
                )}
              </div>
            </section>

            {/* Requirements */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Requirements &amp; Eligibility</h2>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {scholarship.min_cgpa && (
                  <li className="flex items-center gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                    Minimum GPA {scholarship.min_cgpa} or equivalent
                  </li>
                )}
                {scholarship.eligibility ? (
                  scholarship.eligibility.split('\n').filter((line) => line.trim()).map((line, idx) => (
                    <li key={idx} className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      {line}
                    </li>
                  ))
                ) : (
                  <>
                    <li className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      English Proficiency (IELTS 6.5+ or TOEFL 90+)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      Statement of Purpose (SOP)
                    </li>
                    <li className="flex items-center gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      Recommendation Letters
                    </li>
                  </>
                )}
              </ul>
            </section>

            {/* Required Documents */}
            <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Required Documents</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { icon: <Mail size={15} />, label: 'SOP' },
                  { icon: <Briefcase size={15} />, label: 'CV / Resume' },
                  { icon: <GraduationCap size={15} />, label: 'Transcripts' },
                  { icon: <Globe size={15} />, label: 'Passport' },
                ].map((doc, i) => (
                  <div key={i} className="flex items-center gap-2 p-3 rounded-lg border border-slate-100 bg-slate-50">
                    <span className="text-primary">{doc.icon}</span>
                    <span className="text-xs font-semibold text-slate-700">{doc.label}</span>
                  </div>
                ))}
              </div>
            </section>

            {aiSop && (
              <section className="bg-primary/5 border border-primary/20 rounded-xl p-5">
                <h3 className="text-xs font-bold text-primary uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Brain size={15} />
                  Generated SOP Draft
                </h3>
                <div className="whitespace-pre-wrap text-slate-700 text-sm leading-relaxed">
                  {aiSop}
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(aiSop);
                    alert('SOP copied to clipboard!');
                  }}
                  className="mt-4 text-xs font-semibold text-primary hover:underline"
                >
                  Copy to Clipboard
                </button>
              </section>
            )}
          </div>

          {/* Right Sidebar */}
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5 lg:sticky lg:top-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center shrink-0 border border-emerald-100">
                    <DollarSign size={18} />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase">Benefit</p>
                    <p className="text-sm font-semibold text-slate-900">{scholarship.amount || 'Fully Funded'}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-red-50 text-red-500 rounded-lg flex items-center justify-center shrink-0 border border-red-100">
                    <Calendar size={18} />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase">Deadline</p>
                    <p className="text-sm font-semibold text-slate-900">{deadlineText}</p>
                    {daysLeft !== null && !Number.isNaN(daysLeft) && (
                      <p className="text-[11px] font-medium text-red-500">
                        {daysLeft > 0 ? `${daysLeft} days left` : 'Passed'}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center shrink-0 border border-blue-100">
                    <Globe size={18} />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold text-slate-400 uppercase">Location</p>
                    <p className="text-sm font-semibold text-slate-900">{scholarship.country}</p>
                  </div>
                </div>

                {scholarship.field && (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-purple-50 text-purple-600 rounded-lg flex items-center justify-center shrink-0 border border-purple-100">
                      <Briefcase size={18} />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400 uppercase">Field of Study</p>
                      <p className="text-sm font-semibold text-slate-900">{scholarship.field}</p>
                    </div>
                  </div>
                )}

                {scholarship.category && (
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center shrink-0 border border-amber-100">
                      <GraduationCap size={18} />
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-400 uppercase">Category</p>
                      <p className="text-sm font-semibold text-slate-900">{scholarship.category}</p>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <button
                  onClick={handleApply}
                  className="w-full bg-primary text-white py-2.5 rounded-xl font-semibold text-xs hover:bg-primary/90 transition flex items-center justify-center gap-2"
                >
                  {scholarship.official_link && <LinkIcon size={14} />}
                  {scholarship.official_link ? 'Apply Officially' : 'Apply Externally'}
                </button>
                <button
                  onClick={handleAgencyApply}
                  className="w-full bg-slate-900 text-white py-2.5 rounded-xl font-semibold text-xs hover:bg-slate-800 transition flex items-center justify-center gap-2"
                >
                  <Briefcase size={14} />
                  Agency Application
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={handleSave}
                    className={`py-2.5 rounded-xl font-semibold text-xs transition flex items-center justify-center gap-1.5 border ${
                      isSaved
                        ? 'bg-red-50 text-red-600 border-red-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Heart size={14} className={isSaved ? 'fill-current' : ''} />
                    {isSaved ? 'Saved' : 'Save'}
                  </button>
                  <button
                    onClick={handleShare}
                    className="py-2.5 rounded-xl font-semibold text-xs transition flex items-center justify-center gap-1.5 border bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  >
                    <Share2 size={14} />
                    Share
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-primary/5 border border-primary/15 rounded-xl p-5 text-center">
              <h4 className="font-semibold text-sm text-slate-900 mb-1">Need a Mentor?</h4>
              <p className="text-slate-500 text-xs mb-3">Get your application reviewed</p>
              <Link
                href="/mentorship"
                className="block w-full py-2.5 bg-primary text-white text-xs font-semibold rounded-xl hover:bg-primary/90 transition"
              >
                Connect Now
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

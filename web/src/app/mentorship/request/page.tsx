"use client";

import React, { useState, useEffect, Suspense } from 'react';
import Header from '@/components/Header';
import { apiService, getAvatarUrl } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  Clock,
  GraduationCap,
  MessageSquare,
  CheckCircle,
  AlertCircle,
  Sparkles,
  Send
} from 'lucide-react';

const SUGGESTED_TOPICS = [
  'SOP & Motivation Letter Review',
  'University & Professor Outreach',
  'Visa & Embassy Interview Guidance',
  'GRE/IELTS Preparation Strategy',
  'Scholarship Application Proofreading',
];

const TIME_SLOTS = [
  '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
  '02:00 PM', '03:00 PM', '04:00 PM', '05:00 PM',
  '07:00 PM', '08:00 PM', '09:00 PM'
];

function BookSessionContent() {
  const searchParams = useSearchParams();
  const mentorId = searchParams.get('mentorId') || searchParams.get('id') || '';
  const queryMentorName = searchParams.get('mentorName') || '';

  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [mentor, setMentor] = useState<any>(null);
  const [loadingMentor, setLoadingMentor] = useState(true);

  // Form State
  const [topic, setTopic] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('03:00 PM');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push(`/login?redirect=/mentorship/request?mentorId=${mentorId}`);
    }
  }, [user, authLoading, router, mentorId]);

  useEffect(() => {
    const fetchMentor = async () => {
      if (!mentorId) {
        setLoadingMentor(false);
        return;
      }
      setLoadingMentor(true);
      try {
        const res = await apiService.getPublicProfile(mentorId);
        if (res.ok && res.data) {
          const userData = res.data;
          setMentor({
            ...userData.profile,
            user_id: userData.id,
            username: userData.username,
            full_name: userData.profile?.full_name || queryMentorName || userData.username,
          });
        }
      } catch (e) {
        console.error('Failed to fetch mentor for booking', e);
      } finally {
        setLoadingMentor(false);
      }
    };
    fetchMentor();
  }, [mentorId, queryMentorName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!mentorId) {
      setErrorMsg('No mentor selected. Please select a mentor from the mentorship page.');
      return;
    }
    if (!topic.trim()) {
      setErrorMsg('Please enter or select a session topic.');
      return;
    }
    if (!scheduledDate) {
      setErrorMsg('Please choose a preferred date for your session.');
      return;
    }
    if (!message.trim()) {
      setErrorMsg('Please write a short note about what you would like to discuss.');
      return;
    }

    let time24 = '15:00:00';
    if (selectedTimeSlot) {
      const [tStr, modifier] = selectedTimeSlot.split(' ');
      let [hours, minutes] = tStr.split(':');
      let hNum = parseInt(hours, 10);
      if (hNum === 12) hNum = 0;
      if (modifier === 'PM') hNum += 12;
      time24 = `${hNum.toString().padStart(2, '0')}:${minutes.padStart(2, '0')}:00`;
    }

    setSubmitting(true);
    try {
      const res = await apiService.requestMentorship(mentorId, topic.trim(), message.trim(), scheduledDate, time24);
      if (res.ok) {
        setSuccess(true);
      } else {
        let errDetails = 'Failed to submit booking request.';
        if (res.data && typeof res.data === 'object') {
          errDetails = Object.entries(res.data)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
            .join(' | ');
        }
        setErrorMsg(errDetails);
      }
    } catch (err) {
      setErrorMsg('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || !user) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6">
        <Link
          href={mentorId ? `/mentorship/${mentorId}` : '/mentorship'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft size={16} />
          {mentorId ? 'Back to Mentor Profile' : 'Back to Mentors'}
        </Link>
      </div>

      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
          Book 1-on-1 Mentorship Session
        </h1>
        <p className="text-slate-600 text-sm mt-1">
          Schedule a personalized coaching session with a verified scholar.
        </p>
      </div>

      {success ? (
        <div className="bg-white border border-emerald-200 rounded-3xl p-8 text-center shadow-lg animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <CheckCircle size={36} />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Booking Request Sent!</h2>
          <p className="text-slate-600 text-sm max-w-md mx-auto mb-6">
            Your mentorship request has been submitted. The mentor will review your details and confirm the slot.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/mentorship/sessions"
              className="px-6 py-3 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary/90 transition-all shadow-md shadow-primary/20"
            >
              View My Sessions
            </Link>
            <Link
              href="/mentorship"
              className="px-6 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold text-sm hover:bg-slate-200 transition-colors"
            >
              Explore More Mentors
            </Link>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
          {loadingMentor ? (
            <div className="h-20 bg-slate-100 rounded-2xl animate-pulse mb-8" />
          ) : mentor ? (
            <div className="flex items-center gap-4 p-4 bg-slate-50 border border-slate-100 rounded-2xl mb-8">
              <div className="w-14 h-14 rounded-full bg-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-lg font-bold text-slate-600">
                {getAvatarUrl(mentor) ? (
                  <img src={getAvatarUrl(mentor)!} alt="" className="w-full h-full object-cover" />
                ) : (
                  (mentor?.full_name || queryMentorName || 'M')[0]
                )}
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Session Mentor
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  {mentor?.full_name || queryMentorName || 'Scholar Mentor'}
                </h3>
                <p className="text-xs text-primary font-medium flex items-center gap-1 mt-0.5">
                  <GraduationCap size={14} />
                  {mentor?.is_staff
                    ? 'Official Administrator'
                    : (mentor?.major_course || mentor?.university || 'Verified Mentor')}
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 bg-amber-50 border border-amber-200 text-amber-800 rounded-2xl text-xs font-semibold mb-6 flex items-center justify-between">
              <span>No mentor selected. Please choose a mentor from the list.</span>
              <Link href="/mentorship" className="underline font-bold">Browse Mentors</Link>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Session Topic / Subject *
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., SOP Review, Visa Prep, University Application..."
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary mb-3"
                required
              />
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_TOPICS.map((t, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setTopic(t)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                      topic === t
                        ? 'bg-primary text-white border-primary'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Calendar size={14} className="text-primary" />
                  Preferred Date *
                </label>
                <input
                  type="date"
                  min={todayStr}
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Clock size={14} className="text-primary" />
                  Preferred Time Slot *
                </label>
                <select
                  value={selectedTimeSlot}
                  onChange={(e) => setSelectedTimeSlot(e.target.value)}
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary font-medium"
                >
                  {TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <MessageSquare size={14} className="text-primary" />
                Specific Questions & Message *
              </label>
              <textarea
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share details about your academic background, target degree/scholarship, and specific questions for the mentor..."
                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary leading-relaxed"
                required
              />
            </div>

            {errorMsg && (
              <div className="p-4 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-semibold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-4 bg-primary text-white rounded-xl font-bold text-sm shadow-lg shadow-primary/20 hover:bg-primary/90 transition-all flex items-center justify-center gap-2"
              >
                {submitting ? (
                  'Submitting Request...'
                ) : (
                  <>
                    <Send size={18} />
                    Confirm Booking Request
                  </>
                )}
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-500 text-center flex items-center justify-center gap-1.5">
              <Sparkles size={14} className="text-amber-500" />
              <span>Mentors respond promptly. You will see status updates in your Mentorship Sessions dashboard.</span>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

export default function BookSessionPageWrapper() {
  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Header />
      <Suspense fallback={
        <div className="max-w-3xl mx-auto px-4 py-12">
          <div className="h-40 bg-slate-100 rounded-2xl animate-pulse" />
        </div>
      }>
        <BookSessionContent />
      </Suspense>
    </div>
  );
}

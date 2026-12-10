"use client";

import React, { useState, useEffect, use } from 'react';
import Header from '@/components/Header';
import { apiService, getAvatarUrl } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import {
  ArrowLeft,
  GraduationCap,
  MapPin,
  Star,
  CheckCircle,
  MessageSquare,
  Calendar,
  Globe,
  Code2,
  LinkIcon,
  BookOpen,
  Award,
  Send,
  X,
  UserCheck
} from 'lucide-react';

export default function MentorProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const mentorId = resolvedParams.id;
  const { user: currentUser } = useAuth();

  const [mentor, setMentor] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Review Modal State
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [userRating, setUserRating] = useState(5);
  const [userComment, setUserComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccessMsg, setReviewSuccessMsg] = useState('');
  const [reviewErrorMsg, setReviewErrorMsg] = useState('');

  const fetchProfileData = async () => {
    setLoading(true);
    try {
      const res = await apiService.getPublicProfile(mentorId);
      if (res.ok && res.data) {
        const userData = res.data;
        const combined = {
          ...userData.profile,
          user_id: userData.id,
          username: userData.username,
          email: userData.email,
          is_staff: userData.is_staff
        };
        setMentor(combined);

        if (combined.is_mentor || userData.is_mentor) {
          const reviewsRes = await apiService.getMentorReviews(mentorId);
          if (reviewsRes.ok) {
            setReviews(Array.isArray(reviewsRes.data) ? reviewsRes.data : []);
          }
        }
      }
    } catch (e) {
      console.error("Failed to load mentor profile:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mentorId) {
      fetchProfileData();
    }
  }, [mentorId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewErrorMsg('');
    setReviewSuccessMsg('');

    if (!currentUser) {
      setReviewErrorMsg('Please log in to submit a review.');
      return;
    }

    setSubmittingReview(true);
    try {
      const res = await apiService.submitMentorReview(mentorId, userRating, userComment.trim());
      if (res.ok) {
        setReviewSuccessMsg('Thank you! Your review has been published.');
        setUserComment('');
        setTimeout(() => {
          setShowReviewModal(false);
          setReviewSuccessMsg('');
          fetchProfileData();
        }, 1200);
      } else {
        setReviewErrorMsg(res.data?.error || 'Failed to submit review.');
      }
    } catch (err) {
      setReviewErrorMsg('Network error. Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const isOwnProfile = currentUser && (String(currentUser.id) === String(mentorId) || String(currentUser.user_id) === String(mentorId));

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <main className="max-w-4xl mx-auto px-4 py-12">
          <div className="h-8 w-36 bg-slate-200 rounded-lg animate-pulse mb-8" />
          <div className="bg-white rounded-2xl border border-slate-200 p-8 space-y-6 animate-pulse">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 bg-slate-200 rounded-full" />
              <div className="space-y-3 flex-1">
                <div className="h-6 bg-slate-200 rounded w-1/3" />
                <div className="h-4 bg-slate-200 rounded w-1/4" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!mentor) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Header />
        <main className="max-w-2xl mx-auto px-4 py-16 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-400">
            <GraduationCap size={32} />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Mentor Profile Not Found</h2>
          <p className="text-slate-500 text-sm mb-6">
            The profile you are looking for does not exist or may have been set to private.
          </p>
          <Link
            href="/mentorship"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 text-white rounded-xl font-semibold text-sm hover:bg-slate-800 transition-colors"
          >
            <ArrowLeft size={16} />
            Back to Mentors
          </Link>
        </main>
      </div>
    );
  }

  const avatar = getAvatarUrl(mentor) || getAvatarUrl(mentor.user);
  const mentorName = mentor.full_name || mentor.username || 'Mentor';
  const averageRating = reviews.length > 0
    ? (reviews.reduce((acc, r) => acc + (r.rating || 0), 0) / reviews.length).toFixed(1)
    : (mentor.rating && parseFloat(mentor.rating) > 0 ? parseFloat(mentor.rating).toFixed(1) : '0.0');
  const expertiseTags = mentor.expertise_areas || mentor.research_interests ? (mentor.expertise_areas || mentor.research_interests).split(',').map((t: string) => t.trim()) : [];

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Header />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        {/* Navigation */}
        <div className="mb-6">
          <Link
            href="/mentorship"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft size={16} />
            Back to Mentors List
          </Link>
        </div>

        {/* Profile Card Header */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 mb-8 shadow-sm">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            {/* Avatar */}
            <div className="relative shrink-0">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-slate-100 overflow-hidden bg-slate-100 flex items-center justify-center text-3xl font-bold text-slate-600">
                {avatar ? (
                  <img src={avatar} alt={mentorName} className="w-full h-full object-cover" />
                ) : (
                  mentorName[0]
                )}
              </div>
              {mentor.is_mentor && (
                <div className="absolute bottom-1 right-1 bg-emerald-500 text-white p-1.5 rounded-full border-2 border-white shadow-sm" title="Verified Mentor">
                  <CheckCircle size={18} />
                </div>
              )}
            </div>

            {/* Profile Main Info */}
            <div className="flex-1 text-center sm:text-left">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center justify-center sm:justify-start gap-2">
                    {mentorName}
                    {mentor.is_staff && (
                      <span className="text-xs bg-indigo-50 text-indigo-600 border border-indigo-200 px-2.5 py-0.5 rounded-full font-semibold">
                        Staff Admin
                      </span>
                    )}
                  </h1>
                  <p className="text-sm font-medium text-primary mt-1 flex items-center justify-center sm:justify-start gap-1.5">
                    <GraduationCap size={16} />
                    {mentor.is_staff ? 'Official Administrator' : (mentor.major_course || mentor.university || 'Verified Mentor')}
                  </p>
                </div>

                {/* Rating Badge */}
                <div className="flex items-center justify-center sm:justify-end gap-1.5 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-2xl w-fit mx-auto sm:mx-0">
                  <Star size={18} className="text-amber-500 fill-amber-500" />
                  <span className="font-bold text-amber-900 text-sm">{averageRating}</span>
                  <span className="text-xs text-amber-700 font-medium">({reviews.length} reviews)</span>
                </div>
              </div>

              {/* Badges / Stats */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 mt-4 text-xs font-semibold text-slate-600">
                {mentor.university && (
                  <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl">
                    <GraduationCap size={14} className="text-slate-500" />
                    <span>{mentor.university}</span>
                  </div>
                )}
                {mentor.target_countries && (
                  <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl">
                    <MapPin size={14} className="text-slate-500" />
                    <span>{mentor.target_countries}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-3 py-1.5 rounded-xl">
                  <UserCheck size={14} />
                  <span>Available for 1-on-1 Sessions</span>
                </div>
              </div>

              {/* Primary Actions */}
              {!isOwnProfile && (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 mt-6">
                  <Link
                    href={`/mentorship/${mentor.user_id || mentorId}/request?mentorName=${encodeURIComponent(mentorName)}`}
                    className="flex-1 sm:flex-initial px-6 py-3 bg-primary text-white rounded-xl font-bold text-sm shadow-md shadow-primary/20 hover:bg-primary/90 transition-all flex items-center justify-center gap-2"
                  >
                    <Calendar size={18} />
                    Book Mentorship Session
                  </Link>

                  <Link
                    href={`/messages?user=${mentor.user_id || mentorId}`}
                    className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2"
                  >
                    <MessageSquare size={18} />
                    Send Message
                  </Link>

                  <button
                    onClick={() => setShowReviewModal(true)}
                    className="px-4 py-3 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Star size={16} className="text-amber-500 fill-amber-500" />
                    Rate Mentor
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Column */}
          <div className="lg:col-span-2 space-y-8">
            {/* About / Bio */}
            <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2">
                <BookOpen size={20} className="text-primary" />
                About Mentor
              </h2>
              <p className="text-slate-700 text-sm leading-relaxed whitespace-pre-line">
                {mentor.mentorship_bio || mentor.bio || "Hello! I am a verified mentor on ScholarshipConnectBD, dedicated to guiding prospective Bangladeshi students through international scholarship applications, SOP editing, and admissions."}
              </p>

              {/* Expertise Tags */}
              {expertiseTags.length > 0 && (
                <div className="mt-6 pt-6 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
                    Areas of Expertise & Focus
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {expertiseTags.map((tag: string, idx: number) => (
                      <span
                        key={idx}
                        className="px-3 py-1 bg-primary/10 text-primary border border-primary/20 text-xs font-semibold rounded-xl"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Student Reviews & Feedback */}
            <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Star size={20} className="text-amber-500 fill-amber-500" />
                  Student Reviews ({reviews.length})
                </h2>
                {!isOwnProfile && (
                  <button
                    onClick={() => setShowReviewModal(true)}
                    className="text-xs font-bold text-primary hover:underline flex items-center gap-1"
                  >
                    + Write Feedback
                  </button>
                )}
              </div>

              {reviews.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  <Star size={32} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-slate-600 font-semibold text-sm">No reviews yet</p>
                  <p className="text-slate-400 text-xs mt-1">
                    Be the first student to complete a session and leave feedback for {mentorName}!
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {reviews.map((rev, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700 text-sm overflow-hidden">
                            {rev.user_avatar ? (
                              <img src={rev.user_avatar} alt="" className="w-full h-full object-cover" />
                            ) : (
                              (rev.user_name || 'S')[0]
                            )}
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-900">{rev.user_name || 'Student'}</h4>
                            <div className="flex items-center gap-0.5 mt-0.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  size={12}
                                  className={star <= rev.rating ? "text-amber-500 fill-amber-500" : "text-slate-200"}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400">
                          {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : 'Recently'}
                        </span>
                      </div>
                      {rev.comment && (
                        <p className="text-xs text-slate-700 leading-relaxed pl-13 pt-1">
                          "{rev.comment}"
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Sidebar Column */}
          <div className="space-y-6">
            {/* Academic Highlights */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
              <h3 className="text-sm font-bold text-slate-900 mb-4 uppercase tracking-wider text-xs flex items-center gap-2">
                <Award size={16} className="text-primary" />
                Academic Background
              </h3>

              <div className="space-y-4 text-xs">
                <div className="flex items-start gap-3">
                  <div className="p-2 bg-slate-100 text-slate-600 rounded-xl">
                    <GraduationCap size={16} />
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">University / Institution</span>
                    <span className="text-slate-800 font-bold text-sm">{mentor.university || 'Not specified'}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2 bg-slate-100 text-slate-600 rounded-xl">
                    <MapPin size={16} />
                  </div>
                  <div>
                    <span className="text-slate-400 block font-semibold">Target Countries / Region</span>
                    <span className="text-slate-800 font-bold text-sm">{mentor.target_countries || 'Global'}</span>
                  </div>
                </div>

                {mentor.major_course && (
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-slate-100 text-slate-600 rounded-xl">
                      <BookOpen size={16} />
                    </div>
                    <div>
                      <span className="text-slate-400 block font-semibold">Degree / Major</span>
                      <span className="text-slate-800 font-bold text-sm">{mentor.major_course}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Social / External Verification Links */}
            {(mentor.linkedin_url || mentor.github_url || mentor.google_scholar_url) && (
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
                  Verified Academic Links
                </h3>
                <div className="space-y-2">
                  {mentor.linkedin_url && (
                    <a
                      href={mentor.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-100 text-xs font-bold text-slate-700 transition-colors"
                    >
                      <div className="flex items-center gap-2 text-blue-600">
                        <Globe size={16} />
                        <span>LinkedIn Profile</span>
                      </div>
                      <ArrowLeft size={14} className="rotate-180 text-slate-400" />
                    </a>
                  )}

                  {mentor.github_url && (
                    <a
                      href={mentor.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-100 text-xs font-bold text-slate-700 transition-colors"
                    >
                      <div className="flex items-center gap-2 text-slate-900">
                        <Code2 size={16} />
                        <span>GitHub Profile</span>
                      </div>
                      <ArrowLeft size={14} className="rotate-180 text-slate-400" />
                    </a>
                  )}

                  {mentor.google_scholar_url && (
                    <a
                      href={mentor.google_scholar_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-100 text-xs font-bold text-slate-700 transition-colors"
                    >
                      <div className="flex items-center gap-2 text-blue-500">
                        <GraduationCap size={16} />
                        <span>Google Scholar</span>
                      </div>
                      <ArrowLeft size={14} className="rotate-180 text-slate-400" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Write Review Modal */}
      {showReviewModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl relative border border-slate-100 animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setShowReviewModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 p-1"
            >
              <X size={20} />
            </button>

            <h3 className="text-lg font-bold text-slate-900 mb-1 text-center">
              Rate {mentorName}
            </h3>
            <p className="text-xs text-slate-500 text-center mb-6">
              Share your feedback to help other Bangladeshi applicants find top mentors.
            </p>

            <form onSubmit={handleSubmitReview} className="space-y-5">
              {/* Star Rating Picker */}
              <div className="flex items-center justify-center gap-2 py-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setUserRating(star)}
                    className="p-1 transition-transform hover:scale-110 focus:outline-none"
                  >
                    <Star
                      size={32}
                      className={star <= userRating ? "text-amber-500 fill-amber-500" : "text-slate-200"}
                    />
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Feedback & Comments (Optional)
                </label>
                <textarea
                  rows={4}
                  value={userComment}
                  onChange={(e) => setUserComment(e.target.value)}
                  placeholder="How was your consultation? What specific guidance helped you?"
                  className="w-full px-4 py-3 border border-slate-200 rounded-xl text-xs text-slate-800 outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                />
              </div>

              {reviewErrorMsg && (
                <div className="p-3 bg-red-50 text-red-600 text-xs rounded-xl font-medium">
                  {reviewErrorMsg}
                </div>
              )}

              {reviewSuccessMsg && (
                <div className="p-3 bg-emerald-50 text-emerald-600 text-xs rounded-xl font-medium">
                  {reviewSuccessMsg}
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="flex-1 py-3 bg-slate-100 text-slate-700 font-bold text-xs rounded-xl hover:bg-slate-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="flex-1 py-3 bg-primary text-white font-bold text-xs rounded-xl hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 shadow-md shadow-primary/20"
                >
                  {submittingReview ? 'Submitting...' : 'Submit Feedback'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

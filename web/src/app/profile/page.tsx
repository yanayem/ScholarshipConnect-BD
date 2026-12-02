"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { apiService, getAvatarUrl } from '@/lib/api';
import { PageSkeleton } from '@/components/SkeletonLoader';
import {
  MapPin,
  GraduationCap,
  Trophy,
  Bookmark,
  Send,
  FileText,
  Settings,
  Edit3,
  Camera,
  Loader2,
  Upload,
  Trash2,
  Video,
  X,
  BookOpen,
  Award,
  ShieldCheck,
  Lock,
  Repeat,
  Users,
  Mail,
  Phone,
  Link as LinkIcon,
  LogOut
} from 'lucide-react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Header from '@/components/Header';
import { useMentorMode } from '@/context/MentorModeContext';

export default function ProfilePage() {
  const { user, refreshProfile, loading: authLoading } = useAuth();
  const { isMentorMode, toggleMentorMode } = useMentorMode();
  const [stats, setStats] = useState({ saved: 0, applied: 0, documents: 0 });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);
  const [showWebcamModal, setShowWebcamModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    setImageError(false);
  }, [(user as any)?.avatar_url, (user as any)?.profile_picture, (user as any)?.profile_picture_url]);

  const stopWebcam = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
  };

  const handleOpenWebcam = async () => {
    setShowPhotoOptions(false);
    setShowWebcamModal(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: "user" },
        audio: false,
      });
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error("Camera access failed", err);
      alert("Unable to access camera. Please verify camera permissions or upload an image file.");
      setShowWebcamModal(false);
    }
  };

  const handleCaptureWebcam = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 400;
    canvas.height = video.videoHeight || 400;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(async (blob) => {
      if (!blob) return;
      stopWebcam();
      setShowWebcamModal(false);
      const file = new File([blob], `profile_${Date.now()}.jpg`, { type: "image/jpeg" });
      await uploadProfilePicture(file);
    }, "image/jpeg", 0.9);
  };

  const handleCloseWebcam = () => {
    stopWebcam();
    setShowWebcamModal(false);
  };

  const uploadProfilePicture = async (file: File) => {
    try {
      setUploadingPhoto(true);
      const formData = new FormData();
      formData.append("profile_picture", file);
      const res = await apiService.updateProfile(formData);
      if (res.ok) {
        setImageError(false);
        await refreshProfile();
      } else {
        const errorMsg = (res.data as any)?.profile_picture || (res.data as any)?.error || "Failed to update profile picture";
        alert(Array.isArray(errorMsg) ? errorMsg[0] : errorMsg);
      }
    } catch (err) {
      console.error("Upload error", err);
      alert("Connection error occurred while updating profile photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setShowPhotoOptions(false);
      await uploadProfilePicture(file);
    }
  };

  const handleRemovePhoto = async () => {
    if (!window.confirm("Are you sure you want to remove your profile photo?")) return;
    setShowPhotoOptions(false);
    try {
      setUploadingPhoto(true);
      const res = await apiService.updateProfile({ profile_picture: null });
      if (res.ok) {
        await refreshProfile();
      } else {
        alert("Failed to remove profile photo");
      }
    } catch (err) {
      alert("Failed to remove photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    setImageError(false);
  }, [user]);

  useEffect(() => {
    const normalizeStatus = (rawStatus: string) => {
      if (!rawStatus) return 'Applied';
      const s = String(rawStatus).trim();
      const lower = s.toLowerCase();
      if (lower === 'submitted' || lower === 'applied') return 'Applied';
      if (lower === 'saved') return 'Saved';
      if (lower === 'processing') return 'Processing';
      if (lower === 'under review' || lower === 'under_review') return 'Under Review';
      if (lower === 'shortlisted') return 'Shortlisted';
      if (lower === 'accepted') return 'Accepted';
      if (lower === 'rejected') return 'Rejected';
      return s.charAt(0).toUpperCase() + s.slice(1);
    };

    const loadStats = async () => {
      try {
        const [savedRes, appRes, docsRes] = await Promise.all([
          apiService.getSavedScholarships(),
          apiService.getApplications(),
          apiService.getDocuments()
        ]);

        let data: any[] = [];

        if (appRes?.ok) {
          const appList = Array.isArray(appRes.data) ? appRes.data : (appRes.data?.results || []);
          data = data.concat(appList.map((item: any) => ({
            id: 'a' + item.id,
            scholarship_id: item.scholarship?.id || item.scholarship,
            title: item.scholarship_title || item.scholarship_details?.title || 'N/A',
            status: normalizeStatus(item.status),
            is_application: true
          })));
        }

        if (savedRes?.ok) {
          const savedList = Array.isArray(savedRes.data) ? savedRes.data : (savedRes.data?.results || []);
          data = data.concat(savedList.map((item: any) => ({
            id: 's' + item.id,
            scholarship_id: item.scholarship_details?.id || item.scholarship,
            title: item.scholarship_details?.title || 'N/A',
            status: 'Saved',
            is_application: false
          })));
        }

        const scholarshipMap = new Map();
        data.filter(item => item.is_application).forEach(item => {
          const key = String(item.scholarship_id || item.title).toLowerCase().trim();
          if (key && key !== 'n/a') scholarshipMap.set(key, item);
          else scholarshipMap.set(item.id, item);
        });
        data.filter(item => !item.is_application).forEach(item => {
          const key = String(item.scholarship_id || item.title).toLowerCase().trim();
          if (key && key !== 'n/a') {
            if (!scholarshipMap.has(key)) scholarshipMap.set(key, item);
          } else {
            scholarshipMap.set(item.id, item);
          }
        });

        const allItems = Array.from(scholarshipMap.values());
        const savedCount = allItems.filter(i => i.status === 'Saved').length;
        const appliedCount = allItems.filter(i => i.status !== 'Saved').length;
        const docsList = Array.isArray(docsRes?.data) ? docsRes.data : (docsRes?.data?.results || []);

        setStats({
          saved: savedCount,
          applied: appliedCount,
          documents: docsList.length
        });
      } catch (e) {
        console.error("Failed to load stats", e);
      }
    };

    if (user) loadStats();
  }, [user]);

  if (authLoading || !user) return <PageSkeleton />;

  const initials = user.full_name?.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'U';
  const u = user as any;
  const avatarSrc = getAvatarUrl(user);

  const renderTags = (text: string | undefined) => {
    if (!text) return <span className="text-slate-400 text-xs italic">Not specified</span>;
    return (
      <div className="flex flex-wrap gap-1.5 mt-2">
        {text.split(',').filter(t => t.trim()).map((tag, idx) => (
          <span key={idx} className="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-md text-xs font-medium border border-slate-200">
            {tag.trim()}
          </span>
        ))}
      </div>
    );
  };

  const navItems = [
    { name: 'Dashboard', icon: Trophy, href: '/profile' },
    ...(u.is_staff ? [{ name: 'Admin Console', icon: ShieldCheck, href: '/admin' }] : []),
    { name: 'My Applications', icon: Send, href: '/profile/applications' },
    { name: 'Document Vault', icon: FileText, href: '/profile/documents' },
    { name: 'Find Mentors', icon: Users, href: '/mentorship' },
    { name: 'Account Settings', icon: Settings, href: '/settings' },
    { name: 'Privacy Policy', icon: Lock, href: '/privacy' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col lg:flex-row gap-6">
        {/* Left Sidebar Navigation */}
        <aside className="w-full lg:w-68 shrink-0">
          <div className="bg-white border border-slate-200 rounded-xl p-5 lg:sticky lg:top-6">
            <div className="flex items-center gap-3 pb-4 mb-4 border-b border-slate-100">
              <div className="w-11 h-11 bg-primary/10 border border-primary/20 text-primary rounded-xl flex items-center justify-center font-bold text-sm overflow-hidden shrink-0">
                {!imageError && avatarSrc ? (
                  <img
                    src={avatarSrc}
                    className="w-full h-full object-cover"
                    alt="Avatar"
                    onError={() => setImageError(true)}
                  />
                ) : initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-semibold text-sm text-slate-900 truncate">{user.full_name}</p>
                  {user.is_staff && (
                    <span className="bg-slate-900 text-white text-[9px] font-bold uppercase px-1.5 py-0.5 rounded">Staff</span>
                  )}
                </div>
                {user.is_pro ? (
                  <p className="text-[11px] font-semibold text-primary">Scholar Pro</p>
                ) : (
                  <p className="text-[11px] text-slate-400 truncate">{user.email}</p>
                )}
              </div>
            </div>

            {(user.is_mentor || user.is_staff) && (
              <div className="px-3 py-2.5 flex items-center justify-between bg-primary/5 rounded-xl mb-3 border border-primary/15">
                <div className="flex items-center gap-2">
                  <Repeat size={15} className="text-primary" />
                  <span className="text-xs font-semibold text-slate-700">
                    {isMentorMode ? 'Mentor Mode' : 'Student Mode'}
                  </span>
                </div>
                <button
                  onClick={toggleMentorMode}
                  className={`w-9 h-5 rounded-full relative transition-colors ${isMentorMode ? 'bg-primary' : 'bg-slate-300'}`}
                >
                  <div className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${isMentorMode ? 'right-1' : 'left-1'}`} />
                </button>
              </div>
            )}

            <nav className="space-y-1">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-white'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-primary'
                    }`}
                  >
                    <item.icon size={15} />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </nav>

            <button
              onClick={() => apiService.logout().then(() => router.push('/'))}
              className="w-full flex items-center justify-center gap-2 py-2 mt-4 bg-red-50 text-red-600 rounded-lg text-xs font-semibold hover:bg-red-100 transition-colors"
            >
              <LogOut size={14} />
              Log Out
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 min-w-0 space-y-5">
          {/* Profile Hero Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
              {/* Avatar with Camera Menu */}
              <div className="relative shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 bg-primary/10 border border-slate-200 rounded-2xl flex items-center justify-center text-primary text-2xl sm:text-3xl font-bold overflow-hidden">
                  {!imageError && avatarSrc ? (
                    <img
                      src={avatarSrc}
                      className="w-full h-full object-cover"
                      alt="Avatar"
                      onError={() => setImageError(true)}
                    />
                  ) : initials}
                </div>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  type="button"
                  onClick={() => setShowPhotoOptions(prev => !prev)}
                  disabled={uploadingPhoto}
                  title="Change profile picture"
                  className="absolute -bottom-2 -right-2 bg-white border border-slate-200 p-2 rounded-lg shadow-sm text-slate-600 hover:text-primary hover:border-primary transition-colors z-10 disabled:opacity-50"
                >
                  {uploadingPhoto ? (
                    <Loader2 size={15} className="animate-spin text-primary" />
                  ) : (
                    <Camera size={15} />
                  )}
                </button>

                {showPhotoOptions && (
                  <div className="absolute top-full mt-2 left-0 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 overflow-hidden text-left">
                    <button
                      type="button"
                      onClick={handleOpenWebcam}
                      className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary flex items-center gap-2 transition-colors"
                    >
                      <Video size={14} className="text-primary" />
                      Take Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowPhotoOptions(false);
                        fileInputRef.current?.click();
                      }}
                      className="w-full px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-primary flex items-center gap-2 transition-colors"
                    >
                      <Upload size={14} className="text-primary" />
                      Upload Image
                    </button>
                    {avatarSrc && (
                      <button
                        type="button"
                        onClick={handleRemovePhoto}
                        className="w-full px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors border-t border-slate-100"
                      >
                        <Trash2 size={14} />
                        Remove Photo
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Name, Email, Bio, Edit Button */}
              <div className="flex-1 min-w-0 text-center sm:text-left">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center justify-center sm:justify-start gap-2 flex-wrap">
                      <h1 className="text-xl sm:text-2xl font-bold text-slate-900 truncate">
                        {user.full_name}
                      </h1>
                      {u.is_pro && (
                        <span title="Verified Pro Account" className="inline-flex items-center text-[#1DA1F2]" aria-label="Verified Pro">
                          <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                          </svg>
                        </span>
                      )}
                      {u.is_mentor && !u.is_pro && (
                        <span title="Verified Mentor" className="inline-flex items-center text-primary" aria-label="Verified Mentor">
                          <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                          </svg>
                        </span>
                      )}
                    </div>
                    <p className="text-slate-500 text-xs mt-0.5">{user.email}</p>
                  </div>

                  <Link
                    href="/profile/edit"
                    className="inline-flex items-center justify-center gap-1.5 bg-primary text-white px-4 py-2 rounded-xl text-xs font-semibold hover:bg-primary/90 transition-colors shrink-0"
                  >
                    <Edit3 size={14} />
                    Edit Profile
                  </Link>
                </div>

                <p className="text-slate-600 text-sm mt-3 leading-relaxed">
                  {u.bio || "Passionate scholar looking for global education opportunities and mentorship."}
                </p>

                {/* Social Links */}
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-4">
                  {[
                    { name: 'LinkedIn', icon: LinkIcon, href: u.linkedin_url },
                    { name: 'GitHub', icon: LinkIcon, href: u.github_url },
                    { name: 'Facebook', icon: LinkIcon, href: u.facebook_url },
                    { name: 'Scholar', icon: GraduationCap, href: u.google_scholar_url },
                  ].map((social) =>
                    social.href ? (
                      <a
                        key={social.name}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 text-xs font-medium text-slate-700 hover:border-primary hover:text-primary transition-colors"
                      >
                        <social.icon size={13} />
                        {social.name}
                      </a>
                    ) : (
                      <span
                        key={social.name}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-100 text-xs font-medium text-slate-300 cursor-not-allowed"
                      >
                        <social.icon size={13} />
                        {social.name}
                      </span>
                    )
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Activity Overview */}
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'Saved Scholarships', val: stats.saved, icon: Bookmark, iconBg: 'bg-blue-50 text-blue-600', href: '/scholarships?filter=saved' },
              { label: 'Applications', val: stats.applied, icon: Send, iconBg: 'bg-emerald-50 text-emerald-600', href: '/profile/applications' },
              { label: 'Documents', val: stats.documents, icon: FileText, iconBg: 'bg-amber-50 text-amber-600', href: '/profile/documents' },
            ].map((stat, i) => (
              <Link
                key={i}
                href={stat.href}
                className="bg-white border border-slate-200 rounded-xl p-4 flex items-center gap-3.5 hover:border-primary/40 transition-colors"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${stat.iconBg}`}>
                  <stat.icon size={20} />
                </div>
                <div>
                  <p className="text-xl font-bold text-slate-900 leading-none">{stat.val}</p>
                  <p className="text-xs text-slate-500 mt-1">{stat.label}</p>
                </div>
              </Link>
            ))}
          </section>

          {/* Personal Information */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Personal Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <MapPin size={17} className="text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">Location</p>
                  <p className="text-sm font-semibold text-slate-800 truncate">{u.current_location || 'Not set'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <Phone size={17} className="text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">Phone</p>
                  <p className="text-sm font-semibold text-slate-800 truncate">{u.phone_number || 'Not set'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                <Mail size={17} className="text-primary shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">Email</p>
                  <p className="text-sm font-semibold text-slate-800 truncate">{user.email}</p>
                </div>
              </div>
            </div>
          </section>

          {/* Academic Profile */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Academic Profile</h2>
              <Link href="/profile/edit" className="text-primary text-xs font-semibold hover:underline">Manage</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex items-center gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="w-9 h-9 bg-white border border-slate-200 rounded-lg flex items-center justify-center shrink-0">
                  <GraduationCap className="text-primary" size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">University</p>
                  <p className="text-sm font-semibold text-slate-900 truncate">{u.university || 'Not Specified'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="w-9 h-9 bg-white border border-slate-200 rounded-lg flex items-center justify-center shrink-0">
                  <BookOpen className="text-primary" size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">Degree Level</p>
                  <p className="text-sm font-semibold text-slate-900 truncate">{u.current_level || 'Not Specified'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="w-9 h-9 bg-white border border-slate-200 rounded-lg flex items-center justify-center shrink-0">
                  <FileText className="text-primary" size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">Department / Major</p>
                  <p className="text-sm font-semibold text-slate-900 truncate">{u.department || u.major_course || 'Not Specified'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-100">
                <div className="w-9 h-9 bg-white border border-slate-200 rounded-lg flex items-center justify-center shrink-0">
                  <Award className="text-primary" size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-slate-400">CGPA</p>
                  <p className="text-sm font-semibold text-slate-900">{u.cgpa || 'Not Specified'}</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-5 pt-5 border-t border-slate-100">
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Skills &amp; Expertise</h3>
                {renderTags(u.skills)}
              </div>
              <div>
                <h3 className="text-xs font-semibold text-slate-500">Research Interests</h3>
                {renderTags(u.research_interests)}
              </div>
            </div>
          </section>

          {/* Test Scores */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">Test Scores</h2>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'IELTS', score: u.ielts_score },
                { label: 'GRE', score: u.gre_score },
                { label: 'SAT / Other', score: u.sat_score }
              ].map((test, i) => (
                <div key={i} className="p-4 border border-slate-200 rounded-xl bg-slate-50 text-center">
                  <p className="text-[11px] font-semibold text-slate-400 uppercase mb-1">{test.label}</p>
                  <p className="text-xl sm:text-2xl font-bold text-primary">{test.score || '--'}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      {/* Live Web Camera Capture Modal */}
      {showWebcamModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Camera className="text-primary" size={18} />
                <h3 className="font-semibold text-sm text-slate-900">Take Profile Photo</h3>
              </div>
              <button
                type="button"
                onClick={handleCloseWebcam}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-5 flex flex-col items-center">
              <div className="w-64 h-64 rounded-full overflow-hidden border-4 border-primary/20 bg-black flex items-center justify-center">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover -scale-x-100"
                />
              </div>
              <p className="text-xs text-slate-500 mt-4 text-center">
                Center your face and click Capture when ready.
              </p>
              <div className="flex gap-3 mt-5 w-full">
                <button
                  type="button"
                  onClick={handleCloseWebcam}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleCaptureWebcam}
                  className="flex-1 py-2.5 px-4 text-xs font-semibold text-white bg-primary hover:bg-primary/90 rounded-xl flex items-center justify-center gap-2 transition-colors"
                >
                  <Camera size={15} />
                  Capture &amp; Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <footer className="py-8 border-t border-slate-200 text-center mt-8">
        <p className="text-xs text-slate-400">© 2026 ScholarshipConnectBD</p>
      </footer>
    </div>
  );
}

"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Header from '@/components/Header';
import { apiService, getAvatarUrl } from '@/lib/api';
import { GraduationCap, Users, ArrowRight, MapPin, Search, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function MentorshipPage() {
  const [mentors, setMentors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState('All');

  useEffect(() => {
    const fetchMentors = async () => {
      setLoading(true);
      try {
        const res = await apiService.getMentors();
        if (res.ok) {
          setMentors(Array.isArray(res.data) ? res.data : []);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchMentors();
  }, []);

  const countries = useMemo(() => {
    const list = mentors
      .map((m) => m.country)
      .filter((c): c is string => Boolean(c && c.trim()));
    return ['All', ...Array.from(new Set(list))];
  }, [mentors]);

  const filteredMentors = useMemo(() => {
    return mentors.filter((m) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        (m.full_name || m.username || '').toLowerCase().includes(q) ||
        (m.university || '').toLowerCase().includes(q) ||
        (m.country || '').toLowerCase().includes(q) ||
        (m.expertise_areas || m.major_course || m.bio || '').toLowerCase().includes(q);
      const matchesCountry =
        countryFilter === 'All' || (m.country || '').toLowerCase() === countryFilter.toLowerCase();
      return matchesSearch && matchesCountry;
    });
  }, [mentors, search, countryFilter]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Header />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="mb-6">
          <Link
            href="/community"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 font-medium mb-4"
          >
            <ArrowLeft size={16} />
            Back to Community
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Mentors</h1>
          <p className="text-slate-600 text-sm mt-1">
            Ask seniors and Bangladeshi scholars studying abroad about applications, SOPs, and university life.
          </p>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3 mb-8">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, university, or field..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm text-slate-900"
            />
          </div>
          <select
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 text-sm font-medium text-slate-700"
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? 'All Countries' : c}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : filteredMentors.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <Users size={40} className="mx-auto text-slate-300 mb-3" />
            <h3 className="font-semibold text-slate-800 text-base">No mentors found</h3>
            <p className="text-slate-500 text-sm mt-1">Try adjusting your search or country filter.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMentors.map((mentor) => {
              const avatar = getAvatarUrl(mentor) || getAvatarUrl(mentor.user);
              return (
                <div
                  key={mentor.id || mentor.user_id}
                  className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-3.5 mb-3.5">
                      <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center text-slate-700 font-semibold text-base shrink-0">
                        {avatar ? (
                          <img src={avatar} className="w-full h-full object-cover" alt="" />
                        ) : (
                          (mentor.full_name || mentor.username || 'M')[0]
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 truncate">
                          {mentor.full_name || mentor.username}
                        </h3>
                        {mentor.university && (
                          <p className="text-xs text-slate-500 flex items-center gap-1 truncate mt-0.5">
                            <GraduationCap size={14} className="text-primary shrink-0" />
                            <span className="truncate">{mentor.university}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {mentor.country && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-2.5">
                        <MapPin size={13} className="text-slate-400 shrink-0" />
                        <span>{mentor.country}</span>
                      </div>
                    )}

                    <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed mb-4">
                      {mentor.expertise_areas || mentor.major_course || mentor.bio || 'Happy to help with scholarship applications and study abroad questions.'}
                    </p>
                  </div>

                  <Link
                    href={`/mentorship/${mentor.user_id || mentor.id}`}
                    className="w-full py-2.5 px-4 bg-slate-900 text-white rounded-lg text-xs font-semibold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                  >
                    View Profile
                    <ArrowRight size={15} />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

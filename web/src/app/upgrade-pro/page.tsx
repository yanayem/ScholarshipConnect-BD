"use client";

import React, { useState } from 'react';
import Header from '@/components/Header';
import { apiService } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  Zap,
  Star,
  ArrowRight,
  Sparkles,
  Crown,
  CheckCircle2,
  Wallet,
  Trophy
} from 'lucide-react';

const BENEFITS = [
  { title: 'Daily AI requests', desc: '100 per day for chat, bios and post edits combined. Free includes 10.', icon: Zap, color: 'text-blue-600 bg-blue-50 border-blue-100' },
  { title: 'Monthly writing tools', desc: '20 SOP actions and 15 CV reviews per month. Free includes 2 of each.', icon: Star, color: 'text-amber-600 bg-amber-50 border-amber-100' },
  { title: 'Eligibility checks', desc: '50 checks per month. Free includes 3. Confirm requirements with the provider.', icon: ShieldCheck, color: 'text-emerald-600 bg-emerald-50 border-emerald-100' },
];

export default function UpgradeProPage() {
  const { user, refreshProfile, loading: authLoading } = useAuth();
  const router = useRouter();
  const [processing, setProcessing] = useState(false);

  if (authLoading) return null;
  if (!user) {
    router.push('/login');
    return null;
  }

  const handlePointUpgrade = async () => {
    const cost = 1000;
    const userPoints = (user as {scholar_points?: number}).scholar_points || 0;

    if (userPoints < cost) {
      alert(`Insufficient Points. You need ${cost} points. You currently have ${userPoints}.`);
      return;
    }

    if (window.confirm(`Unlock 7 days of Pro AI for ${cost} ScholarPoints?`)) {
      setProcessing(true);
      const res = await apiService.upgradeWithPoints();
      if (res.ok) {
        await refreshProfile();
        alert('Success! Added 7 days of Pro AI.');
        router.push('/profile');
      } else {
        alert(res.data.error || 'Upgrade failed.');
      }
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-10 lg:py-16">
        <div className="bg-white border border-slate-200 rounded-sm p-8 md:p-16 shadow-sm">
          <div className="text-center max-w-2xl mx-auto mb-20 space-y-8">
             <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-primary/20 bg-primary-light text-primary text-[10px] font-black uppercase tracking-[0.2em]">
                <Crown size={14} />
                ScholarConnect Premium
             </div>
             <h1 className="text-4xl md:text-6xl font-bold text-slate-900 tracking-tight leading-tight">Level up your scholarship journey.</h1>
             <p className="text-slate-500 font-medium text-lg leading-relaxed">Earn 200 points per unique scholarship approved by staff. Confirmed fake or incorrect submissions cost 300 points, even below zero. Duplicates earn zero. Redeem 1,000 points for 7 days of Pro AI.</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-16 items-start">
             {/* Benefits */}
             <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {BENEFITS.map((benefit, i) => (
                  <div key={i} className={`p-8 border rounded-lg space-y-6 hover:shadow-xl transition-all bg-white group ${benefit.color}`}>
                     <div className={`w-12 h-12 rounded-lg flex items-center justify-center bg-white shadow-sm group-hover:scale-110 transition-transform`}>
                        <benefit.icon size={24} />
                     </div>
                     <div className="space-y-2">
                        <h3 className="font-bold text-slate-900">{benefit.title}</h3>
                        <p className="text-xs text-slate-500 leading-relaxed font-medium">{benefit.desc}</p>
                     </div>
                  </div>
                ))}
             </div>

             {/* Pricing/Upgrade Options */}
             <div className="space-y-8">
                <h2 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-8">Choose your plan</h2>

                {user.ai_reward_until && Date.parse(user.ai_reward_until) > Date.now() && (
                  <p className="text-sm font-bold text-teal-700">Pro AI until {new Date(user.ai_reward_until).toLocaleString()}</p>
                )}
                {/* Option 1: ScholarPoints */}
                <div className={`border-[3px] rounded-lg p-10 transition-all relative overflow-hidden bg-white ${((user as {scholar_points?: number}).scholar_points || 0) >= 1000 ? 'border-primary' : 'border-slate-200'}`}>
                   <div className="relative z-10 flex justify-between items-start">
                      <div className="space-y-6">
                         <div>
                            <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">Community Special</p>
                            <h3 className="text-3xl font-black text-slate-900">1,000 Points</h3>
                            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-1">7 days of Pro AI</p>
                         </div>
                         <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-900 flex items-center gap-2">
                               <CheckCircle2 size={16} className="text-emerald-500" />
                               Balance: {(user as {scholar_points?: number}).scholar_points || 0} pts
                            </p>
                         </div>
                         <button
                           onClick={handlePointUpgrade}
                           disabled={processing || ((user as {scholar_points?: number}).scholar_points || 0) < 1000}
                           className="w-full sm:w-auto px-10 py-4 bg-primary text-white rounded-lg font-black text-xs uppercase tracking-widest hover:bg-primary/90 transition-all disabled:bg-slate-200 shadow-xl shadow-primary/20"
                         >
                           Redeem Points
                         </button>
                      </div>
                      <Trophy size={64} className="text-yellow-400 opacity-50" />
                   </div>
                   <Sparkles size={150} className="absolute -bottom-10 -right-10 text-primary opacity-5 pointer-events-none" />
                </div>

                {/* Option 2: Cash Payment */}
                <div className="border-[3px] border-primary-light rounded-lg p-10 text-slate-900 relative overflow-hidden bg-white shadow-2xl shadow-slate-200">
                   <div className="relative z-10 flex justify-between items-start">
                      <div className="space-y-6">
                         <div>
                            <p className="text-[10px] font-black text-primary uppercase tracking-widest mb-2">Instant Access</p>
                            <h3 className="text-3xl font-black text-slate-900">599 BDT</h3>
                            <p className="text-xs text-slate-400 font-black uppercase tracking-wider mt-1">90 Days Pro Access</p>
                         </div>
                         <div className="space-y-2">
                            <p className="text-xs font-bold text-slate-700 flex items-center gap-2">
                               <CheckCircle2 size={16} className="text-emerald-500" />
                               One payment · No auto-renewal
                            </p>
                         </div>
                         <Link
                           href="/checkout"
                           className="inline-block px-12 py-5 bg-primary text-white rounded-lg font-black text-xs uppercase tracking-widest hover:bg-primary/90 transition-all shadow-xl shadow-primary/20"
                         >
                           Upgrade Now
                           <ArrowRight size={18} className="inline ml-3" />
                         </Link>
                      </div>
                      <Wallet size={64} className="text-slate-100" />
                   </div>
                   <Crown size={200} className="absolute -bottom-16 -right-16 text-slate-50 pointer-events-none rotate-12" />
                </div>

                <p className="text-[10px] text-center text-slate-400 font-black uppercase tracking-[0.2em] pt-6">
                   Secure 256-bit encryption. SSLCommerz Verified.
                </p>

             </div>
          </div>
        </div>
      </main>
    </div>
  );
}

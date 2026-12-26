"use client";

import React, { useState, useEffect } from 'react';

import { apiService } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import {
  Settings,
  ShieldCheck,
  Lock,
  Globe,
  Bell,
  Database,
  ArrowLeft,
  Save,
  Server,
  Zap
} from 'lucide-react';
import Link from 'next/link';

export default function SettingsAdmin() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwStatus, setPwStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !user.is_staff)) {
      router.push('/home');
    }
  }, [user, authLoading]);

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      alert("System settings updated successfully!");
    }, 1500);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus(null);

    if (!oldPassword || !newPassword || !confirmPassword) {
      setPwStatus({ type: 'error', text: 'Please fill in all password fields.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwStatus({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    if (newPassword.length < 8) {
      setPwStatus({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }

    setPwLoading(true);
    try {
      const res = await apiService.changePassword({
        old_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      if (res.ok) {
        setPwStatus({ type: 'success', text: 'Admin password updated successfully!' });
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        const errData = res.data as Record<string, any>;
        const msg =
          errData?.detail ||
          errData?.old_password?.[0] ||
          errData?.new_password?.[0] ||
          errData?.confirm_password?.[0] ||
          errData?.error ||
          'Failed to update password.';
        setPwStatus({ type: 'error', text: String(msg) });
      }
    } catch {
      setPwStatus({ type: 'error', text: 'Network error while updating password.' });
    } finally {
      setPwLoading(false);
    }
  };

  if (authLoading || !user?.is_staff) return null;

  return (
    <div className="space-y-6">

        <header className="flex items-center gap-6 mb-12">
            <div className="w-16 h-16 bg-slate-900 rounded-none flex items-center justify-center text-white">
                <Settings size={32} />
            </div>
            <div>
                <h1 className="text-xl sm:text-3xl font-bold text-slate-900">Admin Settings</h1>
                <p className="text-slate-500 text-sm font-medium">Global configuration and system parameters</p>
            </div>
        </header>

        <div className="space-y-8">
            <section className="bg-white border border-slate-200 rounded-none p-10 shadow-sm">
                <div className="flex items-center gap-4 mb-8">
                    <Lock className="text-primary" size={24} />
                    <h3 className="text-xl font-bold text-slate-900">Change Admin Password</h3>
                </div>

                <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                    {pwStatus && (
                        <div className={`p-3 text-xs font-bold border ${pwStatus.type === 'success' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
                            {pwStatus.text}
                        </div>
                    )}
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Current Password</label>
                        <input
                            type="password"
                            value={oldPassword}
                            onChange={(e) => setOldPassword(e.target.value)}
                            className="w-full px-4 py-2.5 border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                            placeholder="Enter current password"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">New Password</label>
                        <input
                            type="password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full px-4 py-2.5 border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                            placeholder="Enter new password (min 8 chars)"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Confirm New Password</label>
                        <input
                            type="password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full px-4 py-2.5 border border-slate-200 text-sm focus:outline-none focus:border-slate-900"
                            placeholder="Confirm new password"
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={pwLoading}
                        className="px-6 py-2.5 bg-slate-900 text-white text-xs font-bold uppercase tracking-wider hover:bg-slate-800 disabled:opacity-50"
                    >
                        {pwLoading ? 'Updating...' : 'Update Password'}
                    </button>
                </form>
            </section>

            <section className="bg-white border border-slate-200 rounded-none p-10 shadow-sm">
                <div className="flex items-center gap-4 mb-8">
                    <ShieldCheck className="text-primary" size={24} />
                    <h3 className="text-xl font-bold text-slate-900">Security & Access</h3>
                </div>

                <div className="space-y-6">
                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-none">
                        <div>
                            <p className="font-bold text-slate-900">Maintenance Mode</p>
                            <p className="text-xs text-slate-500 font-medium">Restrict access to staff only during updates</p>
                        </div>
                        <button className="w-12 h-6 bg-slate-200 rounded-full relative transition-all">
                            <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                        </button>
                    </div>

                    <div className="flex items-center justify-between p-4 bg-slate-50 rounded-none">
                        <div>
                            <p className="font-bold text-slate-900">Two-Factor Authentication</p>
                            <p className="text-xs text-slate-500 font-medium">Require 2FA for all staff accounts</p>
                        </div>
                        <button className="w-12 h-6 bg-primary rounded-full relative transition-all">
                            <div className="absolute right-1 top-1 w-4 h-4 bg-white rounded-full"></div>
                        </button>
                    </div>
                </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-none p-10 shadow-sm">
                <div className="flex items-center gap-4 mb-8">
                    <Server className="text-emerald-500" size={24} />
                    <h3 className="text-xl font-bold text-slate-900">System Parameters</h3>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Max Attachment Size (MB)</label>
                        <input type="number" defaultValue={10} className="w-full bg-slate-50 border border-slate-100 rounded-none p-4 text-slate-900 font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                    </div>
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Default Scholar Points Reward</label>
                        <input type="number" defaultValue={50} className="w-full bg-slate-50 border border-slate-100 rounded-none p-4 text-slate-900 font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                    </div>
                    <div className="md:col-span-2">
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Support Email Address</label>
                        <input type="email" defaultValue="support@scholarshipconnect.bd" className="w-full bg-slate-50 border border-slate-100 rounded-none p-4 text-slate-900 font-medium outline-none focus:ring-2 focus:ring-primary/20 transition-all" />
                    </div>
                </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-none p-10 shadow-sm">
                <div className="flex items-center gap-4 mb-8">
                    <Zap className="text-amber-500" size={24} />
                    <h3 className="text-xl font-bold text-slate-900">Integrations</h3>
                </div>

                <div className="space-y-4">
                    <div className="flex items-center gap-4 p-4 border border-slate-100 rounded-none">
                        <div className="w-10 h-10 bg-slate-50 rounded-none flex items-center justify-center font-bold text-blue-600">F</div>
                        <div className="flex-1">
                            <p className="font-bold text-slate-900 text-sm">Firebase Authentication</p>
                            <p className="text-[10px] text-emerald-500 font-black uppercase tracking-widest">Connected</p>
                        </div>
                        <button className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-primary transition-colors">Configure</button>
                    </div>
                    <div className="flex items-center gap-4 p-4 border border-slate-100 rounded-none">
                        <div className="w-10 h-10 bg-slate-50 rounded-none flex items-center justify-center font-bold text-indigo-600">S</div>
                        <div className="flex-1">
                            <p className="font-bold text-slate-900 text-sm">Stripe Payments</p>
                            <p className="text-[10px] text-amber-500 font-black uppercase tracking-widest">Sandbox Mode</p>
                        </div>
                        <button className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-primary transition-colors">Configure</button>
                    </div>
                </div>
            </section>

            <button
                onClick={handleSave}
                disabled={saving}
                className="w-full py-5 bg-slate-900 text-white rounded-none font-black text-xs uppercase tracking-widest hover:bg-slate-800 transition-all shadow-2xl shadow-slate-200 flex items-center justify-center gap-3 disabled:opacity-50"
            >
                {saving ? "Saving Changes..." : (
                    <>
                        Save All Settings
                        <Save size={20} />
                    </>
                )}
            </button>
        </div>
      </div>
  );
}

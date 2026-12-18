"use client";

import React, { useState, useEffect } from 'react';
import Header from '@/components/Header';
import { request } from '@/lib/operations';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import {
  Bell,
  Mail,
  Calendar,
  Trophy,
  Info,
  ArrowRight,

} from 'lucide-react';
import Link from 'next/link';

export default function NotificationsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [notifications, setNotifications] = useState<{id:number; title:string; message:string; is_read:boolean; created_at:string; type?:string; action_url?:string}[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  const [connection, setConnection] = useState('Connecting…');
  const hidden = React.useRef(new Set<number>());
  useEffect(() => {
    if (!user) return;
    const controller = new AbortController();
    const { signal } = controller;
    async function listen() {
      while (!signal.aborted) {
        try {
          const res = await request('acquisition/notifications/', {signal});
          const reader = res.body?.pipeThrough(new TextDecoderStream()).getReader();
          if (!reader) throw Error('No stream');
          let pending = '';
          while (!signal.aborted) {
            const {value,done} = await reader.read();
            if (done) break;
            pending += value;
            const events = pending.split('\n\n');
            pending = events.pop() || '';
            for (const event of events) {
              if (!event.startsWith('data: ')) continue;
              setNotifications(JSON.parse(event.slice(6)).filter((n:{id:number})=>!hidden.current.has(n.id)));
              setConnection('Live · latest 30 notifications');
              setLoading(false);
            }
          }
        } catch {
          if (signal.aborted) return;
          setConnection('Connection interrupted. Retrying…');
          setLoading(false);
          await new Promise(resolve=>setTimeout(resolve,5000));
        }
      }
    }
    void listen();
    return () => controller.abort();
  }, [user]);

  const markAllRead = async () => {
    try {
      for (const n of notifications.filter(n=>!n.is_read)) {
        await request('notifications/'+n.id+'/read/', {method:'PATCH',headers:{'Content-Type':'application/json'},body:'{}'});
      }
      setNotifications(prev=>prev.map(n=>({...n,is_read:true})));
    } catch {setConnection('Could not mark all messages read.')}
  };
  const clearNotifications = () => {
    if (window.confirm('Hide current notifications until this page reloads?')) {
      notifications.forEach(n=>hidden.current.add(n.id));
      setNotifications([]);
    }
  };

  if (authLoading || !user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-3xl mx-auto px-3 sm:px-6 py-6 sm:py-10 lg:py-16">
        <div className="bg-white border border-slate-200 rounded-[2.5rem] p-4 sm:p-8 md:p-12 shadow-sm">
          <header className="flex justify-between items-center mb-12">
            <div>
              <h1 className="text-xl sm:text-3xl font-bold text-slate-900 mb-2">Notifications</h1>
              <p className="text-slate-500 text-sm font-medium">{connection}</p>
            </div>

            <div className="flex gap-6">
               <button
                 onClick={markAllRead}
                 className="text-[10px] font-black text-primary uppercase tracking-[0.2em] hover:underline"
               >
                  Mark all read
               </button>
               <button
                 onClick={clearNotifications}
                 className="text-[10px] font-black text-red-500 uppercase tracking-[0.2em] hover:underline"
               >
                  Hide shown
               </button>
            </div>
          </header>

          {loading ? (
            <div className="space-y-4">
               {[1, 2, 3, 4].map(i => (
                 <div key={i} className="h-24 border border-slate-100 rounded-2xl animate-pulse bg-slate-50/30"></div>
               ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="text-center py-24 border border-slate-100 border-dashed rounded-[2rem] bg-slate-50/30">
               <div className="w-20 h-20 bg-white border border-slate-200 rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-sm">
                  <Bell className="text-slate-200" size={32} />
               </div>
               <h3 className="text-lg font-bold text-slate-900 mb-2 tracking-tight">All caught up!</h3>
               <p className="text-slate-500 text-sm font-medium">No new notifications for you right now.</p>
            </div>
          ) : (
            <div className="space-y-4">
               {notifications.map((n) => (
                 <div
                   key={n.id}
                   className={`group flex items-start gap-5 p-6 border rounded-[1.5rem] transition-all ${
                     n.is_read ? 'bg-white border-slate-100' : 'bg-slate-50 border-primary/20 ring-1 ring-primary/5'
                   }`}
                 >
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 shadow-sm ${
                      n.type === 'message' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                      n.type === 'deadline' ? 'bg-red-50 text-red-600 border border-red-100' :
                      n.type === 'achievement' ? 'bg-yellow-50 text-yellow-600 border border-yellow-100' :
                      'bg-slate-50 text-slate-500 border border-slate-100'
                    }`}>
                       {n.type === 'message' ? <Mail size={22} /> :
                        n.type === 'deadline' ? <Calendar size={22} /> :
                        n.type === 'achievement' ? <Trophy size={22} /> :
                        <Info size={22} />}
                    </div>

                    <div className="flex-1 min-w-0">
                       <div className="flex justify-between items-start mb-2">
                          <h4 className={`text-base font-bold truncate ${n.is_read ? 'text-slate-700' : 'text-slate-900'}`}>{n.title}</h4>
                          <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">{new Date(n.created_at).toLocaleString()}</span>
                       </div>
                       <p className="text-sm text-slate-500 line-clamp-2 leading-relaxed font-medium mb-5">{n.message}</p>

                       {n.action_url && (
                          <Link href={n.action_url} className="inline-flex items-center gap-2 text-[10px] font-black text-primary uppercase tracking-[0.2em] group-hover:gap-4 transition-all">
                             View Details
                             <ArrowRight size={16} />
                          </Link>
                       )}
                    </div>
                 </div>
               ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

"use client";

import Header from "@/components/Header";
import { useAuth } from "@/context/AuthContext";
import { apiService } from "@/lib/api";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SandboxPass({ method }: { method: string }) {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const result = await apiService.initiateCheckout(method);
      if (!result.ok || result.data?.status !== "success") {
        setError(result.data?.error || "Sandbox checkout unavailable.");
        return;
      }
      await refreshProfile();
      router.replace("/profile");
    } catch {
      setError("Unable to confirm. Check your profile before retrying.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="max-w-md mx-auto py-12 px-5">
        <div className="bg-white rounded-2xl p-7 border border-slate-200 space-y-5 shadow-sm">
          <p className="text-sm font-bold text-primary">{method} · Development sandbox</p>
          <h1 className="text-2xl font-bold text-slate-900">90 days of Pro · ৳599</h1>
          <p className="text-slate-600">Testing only. No money will be charged. Live payments are unavailable here.</p>
          {error && <p role="alert" className="text-rose-700">{error}</p>}
          <button disabled={busy} onClick={confirm} className="w-full bg-primary rounded-xl text-white p-3 font-bold disabled:opacity-50">
            {busy ? "Checking…" : "Simulate pass activation"}
          </button>
          <button disabled={busy} className="w-full text-slate-700" onClick={() => router.back()}>Cancel</button>
        </div>
      </main>
    </div>
  );
}

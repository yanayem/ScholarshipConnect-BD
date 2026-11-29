"use client";

import React, { ReactNode, useEffect, useState } from "react";
import { SWRConfig } from "swr";

// localStorage persistent cache provider for instant 0ms load even on 2G/3G or offline
function localStorageProvider() {
  if (typeof window === "undefined") {
    return new Map();
  }

  // Restore cache from localStorage
  const map = new Map<string, any>();
  try {
    const raw = localStorage.getItem("app_swr_cache");
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const [key, value] of Object.entries(parsed)) {
        map.set(key, value);
      }
    }
  } catch (e) {
    console.warn("Failed to load cached data from localStorage", e);
  }

  // Before unload, persist current cache into localStorage (excluding sensitive auth)
  window.addEventListener("beforeunload", () => {
    try {
      const obj: Record<string, any> = {};
      map.forEach((val, key) => {
        // Only persist public / scholarship / general data to save storage
        if (typeof key === "string" && (key.startsWith("scholarships") || key.startsWith("home-dashboard") || key.startsWith("autocomplete"))) {
          obj[key] = val;
        }
      });
      localStorage.setItem("app_swr_cache", JSON.stringify(obj));
    } catch (e) {
      // Quota exceeded or private browsing
    }
  });

  return map;
}

export function SWRProvider({ children }: { children: ReactNode }) {
  const [cacheProvider, setCacheProvider] = useState<any>(undefined);

  useEffect(() => {
    setCacheProvider(() => localStorageProvider());
  }, []);

  return (
    <SWRConfig
      value={{
        provider: cacheProvider,
        revalidateOnFocus: true, // Auto refresh when user comes back to the tab
        revalidateOnReconnect: true, // Auto refresh when network reconnects
        revalidateIfStale: true, // Show cached instantly, fetch fresh in background
        dedupingInterval: 15000, // Dedupe identical requests within 15s to save mobile data
        focusThrottleInterval: 30000, // Throttle focus revalidations
        errorRetryCount: 5, // Retry up to 5 times on slow/flaky networks
        errorRetryInterval: 4000,
        keepPreviousData: true, // Keep showing previous data while silently loading
      }}
    >
      {children}
    </SWRConfig>
  );
}

"use client";

import React, { ReactNode } from "react";
import { SWRConfig } from "swr";

export function SWRProvider({ children }: { children: ReactNode }) {
  return (
    <SWRConfig
      value={{
        revalidateOnFocus: true, // Auto refresh when user comes back to the tab
        revalidateOnReconnect: true, // Auto refresh when network reconnects
        dedupingInterval: 10000, // Dedupe identical requests within 10s
        focusThrottleInterval: 30000, // Only revalidate on focus at most once per 30s
        errorRetryCount: 3,
        keepPreviousData: true, // Keep showing previous data while silently loading new data!
      }}
    >
      {children}
    </SWRConfig>
  );
}

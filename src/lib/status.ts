"use client";

import { useCallback, useState } from "react";

export type RenewalStatus = "Por contactar" | "Contactado" | "Renovado" | "Perdido";

export const STATUSES: RenewalStatus[] = ["Por contactar", "Contactado", "Renovado", "Perdido"];

export const STATUS_STYLES: Record<RenewalStatus, string> = {
  "Por contactar": "bg-slate-100 text-slate-700 ring-slate-200",
  Contactado: "bg-sky-100 text-sky-800 ring-sky-200",
  Renovado: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  Perdido: "bg-zinc-200 text-zinc-700 ring-zinc-300",
};

export interface StatusEntry {
  status: RenewalStatus;
  /** ISO date of the last change */
  updatedAt: string;
}

const STORAGE_KEY = "rr.statuses";

function load(): Record<string, StatusEntry> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/**
 * Follow-up status of each renewal, keyed by policy number.
 * Kept in this browser only (no server, no database), like the portfolio itself.
 */
export function useRenewalStatuses() {
  const [statuses, setStatuses] = useState<Record<string, StatusEntry>>(load);

  const setStatus = useCallback((policyNumber: string, status: RenewalStatus) => {
    setStatuses((prev) => {
      const next = { ...prev };
      if (status === "Por contactar") delete next[policyNumber];
      else next[policyNumber] = { status, updatedAt: new Date().toISOString() };
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* storage unavailable: status lasts for this session only */
      }
      return next;
    });
  }, []);

  const getStatus = useCallback(
    (policyNumber: string): RenewalStatus => statuses[policyNumber]?.status ?? "Por contactar",
    [statuses],
  );

  const resetAll = useCallback(() => {
    setStatuses({});
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  return { statuses, getStatus, setStatus, resetAll };
}

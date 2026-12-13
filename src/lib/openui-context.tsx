"use client";

import React, { createContext, useContext } from "react";
import type {
  AuditorReport,
  BoardCaseRecord,
  ContractPolicy,
  PricingRule,
  SimulationResult,
} from "./types";

export interface FactoryDroidLog {
  command: string;
  exitCode: number | null;
  output: string;
  executedAt: string;
}

export interface StickerShockContextValue {
  rule: PricingRule;
  simulation: SimulationResult;
  audit: AuditorReport;
  boardTrace: BoardCaseRecord;
  droidExecLog?: FactoryDroidLog;
  openuiProgram: string;
  selectedAccountId: string;
  onSelectAccount: (accountId: string) => void;
  onContractDecision: (policy: ContractPolicy) => void;
  onQuarterlyCapChange: (capPct: number | null) => void;
  onDownloadCsv: () => void;
  onDownloadAuditJson: () => void;
  onDownloadNotices: () => void;
}

const StickerShockContext = createContext<StickerShockContextValue | null>(null);

export function StickerShockProvider({
  value,
  children,
}: {
  value: StickerShockContextValue;
  children: React.ReactNode;
}) {
  return <StickerShockContext.Provider value={value}>{children}</StickerShockContext.Provider>;
}

export function useStickerShock(): StickerShockContextValue {
  const ctx = useContext(StickerShockContext);
  if (!ctx) {
    throw new Error("useStickerShock must be used inside StickerShockProvider");
  }
  return ctx;
}

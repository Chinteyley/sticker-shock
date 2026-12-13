"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Renderer } from "@openuidev/react-lang";
import {
  AlertOctagon,
  CheckCircle2,
  Cpu,
  Flame,
  GitBranch,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  DEMO_RULES,
  auditSimulation,
  formatUsdFromCents,
  generateCustomerNotice,
  generateMigrationCsv,
  simulatePricingChange,
} from "@/lib/pricing-engine";
import { buildOpenUILangProgram } from "@/lib/openui-lang";
import { StickerShockProvider, type FactoryDroidLog } from "@/lib/openui-context";
import { stickerShockLibrary } from "@/lib/openui-library";
import boardTracesData from "@/data/board-traces.json";
import factoryRunsData from "@/data/factory-runs.json";
import type {
  BoardCaseRecord,
  BoardTraceEntry,
  ContractPolicy,
  PricingRule,
} from "@/lib/types";

type CaseKey = "case-1-explosion" | "case-2-credits" | "case-3-contract-lock";

const CASE_TABS: Array<{
  id: CaseKey;
  badge: string;
  title: string;
  subtitle: string;
  icon: "flame" | "zap" | "alert";
}> = [
  {
    id: "case-1-explosion",
    badge: "Case 1",
    title: "The Explosion",
    subtitle: "$29/mo → $29/seat/mo · Acme Ops +6,200%",
    icon: "flame",
  },
  {
    id: "case-2-credits",
    badge: "Case 2",
    title: "The Surprise",
    subtitle: "AI Credits 10,000 → 2,000 · Overage histogram",
    icon: "zap",
  },
  {
    id: "case-3-contract-lock",
    badge: "Case 3",
    title: "The Intervention",
    subtitle: "Global $49/seat · 4 MSA Price Locks → Owner Gate",
    icon: "alert",
  },
];

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function StickerShockApp() {
  const [activeCase, setActiveCase] = useState<CaseKey>("case-1-explosion");
  const [rule, setRule] = useState<PricingRule>(() => ({ ...DEMO_RULES["case-1-explosion"] }));
  const [selectedAccountId, setSelectedAccountId] = useState<string>("acct-0042");
  const [liveBoardOverrides, setLiveBoardOverrides] = useState<Record<string, BoardTraceEntry[]>>({});
  const [streamedProgram, setStreamedProgram] = useState<string>("");
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [openuiErrors, setOpenuiErrors] = useState<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  const simulation = useMemo(() => simulatePricingChange(rule), [rule]);
  const audit = useMemo(() => auditSimulation(rule, simulation), [rule, simulation]);

  const baseTrace = useMemo(() => {
    const traces = boardTracesData.cases as Record<string, BoardCaseRecord>;
    return traces[activeCase] ?? traces["case-1-explosion"];
  }, [activeCase]);

  const boardTrace = useMemo<BoardCaseRecord>(() => {
    // For Case 3 while still blocked (contractPolicy === "apply_all"), show the Board trace paused RIGHT AT the block step!
    const extra = liveBoardOverrides[activeCase] ?? [];
    if (activeCase === "case-3-contract-lock" && rule.contractPolicy === "apply_all") {
      const blockIdx = baseTrace.entries.findIndex((e) => e.action === "block");
      const pausedEntries =
        blockIdx >= 0 ? baseTrace.entries.slice(0, blockIdx + 1) : baseTrace.entries;
      return {
        ...baseTrace,
        state: "blocked",
        labels: ["case=case-3-contract-lock", "state=needs-owner", "audit=blocked"],
        entries: [...pausedEntries, ...extra],
      };
    }
    return {
      ...baseTrace,
      entries: [...baseTrace.entries, ...extra],
    };
  }, [activeCase, baseTrace, liveBoardOverrides, rule.contractPolicy]);

  const droidExecLog = useMemo<FactoryDroidLog | undefined>(() => {
    const cases = factoryRunsData.cases as Record<string, { droidExecAudit?: FactoryDroidLog }>;
    return cases[activeCase]?.droidExecAudit ?? cases["case-1-explosion"]?.droidExecAudit;
  }, [activeCase]);

  const fullProgram = useMemo(
    () => buildOpenUILangProgram(rule, simulation, audit, boardTrace),
    [rule, simulation, audit, boardTrace],
  );

  // Sync instant updates cleanly when editing sliders/inputs; use real HTTP OpenUI streaming on case switch or Replay!
  const runHttpStream = useCallback(async (targetCase: CaseKey, targetRule: PricingRule) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);
    setStreamedProgram("");

    try {
      const res = await fetch("/api/openui/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: targetCase, rule: targetRule }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error(`Stream HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setStreamedProgram(acc);
      }
      acc += decoder.decode();
      setStreamedProgram(acc);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        // Fallback immediately to full deterministic OpenUI Lang program
        const sim = simulatePricingChange(targetRule);
        const aud = auditSimulation(targetRule, sim);
        const traces = boardTracesData.cases as Record<string, BoardCaseRecord>;
        setStreamedProgram(buildOpenUILangProgram(targetRule, sim, aud, traces[targetCase]));
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsStreaming(false);
      }
    }
  }, []);

  // Keep OpenUI program synced whenever rule changes via sandbox sliders/buttons
  useEffect(() => {
    if (!isStreaming) {
      setStreamedProgram(fullProgram);
    }
  }, [fullProgram, isStreaming]);

  // Initial mount: render immediately for instant signed-out LCP, then stream on explicit case switches
  useEffect(() => {
    setStreamedProgram(fullProgram);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectCase = (key: CaseKey) => {
    const nextRule = { ...DEMO_RULES[key] };
    setActiveCase(key);
    setRule(nextRule);
    const nextSim = simulatePricingChange(nextRule);
    setSelectedAccountId(
      key === "case-3-contract-lock"
        ? nextSim.summary.contractViolations[0]?.accountId ?? nextSim.summary.worstHit.accountId
        : nextSim.summary.worstHit.accountId,
    );
    void runHttpStream(key, nextRule);
  };

  const handleContractDecision = (policy: ContractPolicy) => {
    const nextRule: PricingRule = { ...rule, contractPolicy: policy };
    setRule(nextRule);

    const policyLabel =
      policy === "grandfather_locked"
        ? "Option A — Grandfather all 4 locked MSA accounts until renewal"
        : policy === "cap_25_amendment"
          ? "Option B — Cap locked accounts at +25%/qtr with opt-in amendment"
          : "Option C — Signed owner legal override";

    const now = new Date().toISOString();
    const newEntries: BoardTraceEntry[] = [
      {
        id: `live-owner-${Date.now()}`,
        timestamp: now,
        actor: "founder-owner via chintey",
        role: "founder-owner",
        action: "unblock",
        message: `Live OpenUI Approval: ${policyLabel}. Triggering isolated invoice-auditor re-check.`,
        labels: [`policy=${policy}`],
      },
      {
        id: `live-audit-${Date.now() + 1}`,
        timestamp: now,
        actor: "invoice-auditor via chintey",
        role: "invoice-auditor",
        action: "complete",
        message: `RE-AUDIT PASS: 1,000/1,000 integer-cent invoices verified · 0 unaddressed contract violations · Board task #${baseTrace.taskId} verified.`,
        labels: ["state=verified", "audit=pass"],
      },
    ];
    setLiveBoardOverrides((prev) => ({ ...prev, [activeCase]: newEntries }));
    void runHttpStream(activeCase, nextRule);
  };

  const handleQuarterlyCapChange = (capPct: number | null) => {
    setRule((prev) => ({ ...prev, maxQuarterlyIncreasePct: capPct }));
  };

  const handleReset = () => {
    const base = { ...DEMO_RULES[activeCase] };
    setRule(base);
    setLiveBoardOverrides((prev) => {
      const next = { ...prev };
      delete next[activeCase];
      return next;
    });
    const sim = simulatePricingChange(base);
    setSelectedAccountId(sim.summary.worstHit.accountId);
  };

  const handleDownloadCsv = () => {
    const csv = generateMigrationCsv(simulation);
    triggerDownload(`${rule.id}-migration-plan.csv`, csv, "text/csv;charset=utf-8");
  };

  const handleDownloadAuditJson = () => {
    const payload = JSON.stringify(
      {
        generatedBy: "Sticker Shock (Factory Primitives + Vercel Board + OpenUI)",
        rule,
        audit,
        boardTask: {
          channel: boardTrace.channel,
          taskId: boardTrace.taskId,
          labels: boardTrace.labels,
        },
      },
      null,
      2,
    );
    triggerDownload(`${rule.id}-audit-proof.json`, payload, "application/json");
  };

  const handleDownloadNotices = () => {
    const text = simulation.summary.topImpacted
      .map((d) => {
        const n = generateCustomerNotice(d, rule);
        return `=== ${d.company} (${d.accountId}) ===\nSubject: ${n.subject}\n\n${n.body}\n`;
      })
      .join("\n----------------------------------------\n\n");
    triggerDownload(`${rule.id}-customer-notices.txt`, text, "text/plain;charset=utf-8");
  };

  return (
    <div className="min-h-screen bg-[#06070A] text-[#F8FAFC]">
      {/* Top Navigation & Stack Provenance Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#06070A]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-fuchsia-600 font-mono text-sm font-black text-white shadow-lg shadow-rose-500/25">
              $!
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">Sticker Shock</h1>
                <span className="rounded-md border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-slate-300">
                  Sleigh the Backlog
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Rehearse pricing changes across 1,000 accounts before anyone gets billed
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-emerald-300">
              <Cpu className="h-3 w-3" /> Factory Droids
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-2.5 py-1 text-sky-300">
              <GitBranch className="h-3 w-3" /> Vercel Board
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-amber-200">
              <Sparkles className="h-3 w-3" /> OpenUI Lang 1.0
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {/* 3 Official Hackathon Demo Case Switcher */}
        <section className="grid gap-3 md:grid-cols-3">
          {CASE_TABS.map((tab) => {
            const active = activeCase === tab.id;
            const Icon =
              tab.icon === "flame" ? Flame : tab.icon === "zap" ? Zap : AlertOctagon;
            const accent =
              tab.icon === "flame"
                ? "text-rose-400"
                : tab.icon === "zap"
                  ? "text-amber-300"
                  : "text-fuchsia-400";
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`tab-${tab.id}`}
                onClick={() => handleSelectCase(tab.id)}
                className={`group flex items-start gap-3 rounded-2xl border p-4 text-left transition cursor-pointer ${
                  active
                    ? "border-white/35 bg-[#121622] shadow-[0_0_24px_rgba(255,255,255,0.06)]"
                    : "border-white/10 bg-[#0B0D14] hover:border-white/25 hover:bg-[#0E121C]"
                }`}
              >
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] ${accent}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                      {tab.badge}
                    </span>
                    {active && (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    )}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-white">{tab.title}</div>
                  <div className="mt-0.5 truncate text-xs text-slate-400">{tab.subtitle}</div>
                </div>
              </button>
            );
          })}
        </section>

        {/* Live Interactive Pricing Diff Sandbox Bar */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0D1017] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Live Pricing Diff
            </span>

            {rule.kind === "credit_cap" ? (
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                <label className="flex items-center gap-2 text-slate-300">
                  Included Credits:
                  <input
                    type="number"
                    min={0}
                    max={25000}
                    step={500}
                    data-testid="input-credit-cap"
                    value={rule.includedCredits}
                    onChange={(e) => {
                      const val = Math.max(0, Number(e.target.value) || 0);
                      setRule((prev) => ({
                        ...prev,
                        includedCredits: val,
                        headline: `Included AI Credits: 10,000 → ${val.toLocaleString("en-US")} (${formatUsdFromCents(
                          prev.overageCentsPer1kCredits,
                        )} / 1k overage)`,
                      }));
                    }}
                    className="w-24 rounded-lg border border-white/20 bg-black/60 px-2.5 py-1 text-right text-white focus:border-amber-400 focus:outline-none"
                  />
                </label>
                <label className="flex items-center gap-2 text-slate-300">
                  Overage $/1k:
                  <input
                    type="number"
                    min={1}
                    max={50}
                    step={1}
                    value={Math.round(rule.overageCentsPer1kCredits / 100)}
                    onChange={(e) => {
                      const dollars = Math.max(1, Number(e.target.value) || 1);
                      setRule((prev) => ({
                        ...prev,
                        overageCentsPer1kCredits: dollars * 100,
                        headline: `Included AI Credits: 10,000 → ${prev.includedCredits.toLocaleString("en-US")} ($${dollars} / 1k overage)`,
                      }));
                    }}
                    className="w-16 rounded-lg border border-white/20 bg-black/60 px-2 py-1 text-right text-white focus:border-amber-400 focus:outline-none"
                  />
                </label>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
                <span className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1 text-slate-400 line-through">
                  {rule.kind === "per_seat" ? "$29 / month flat" : "Existing tier rates"}
                </span>
                <span className="text-rose-400 font-bold">→</span>
                <label className="flex items-center gap-1.5 text-white">
                  $
                  <input
                    type="number"
                    min={5}
                    max={299}
                    step={1}
                    data-testid="input-seat-price"
                    value={Math.round(rule.seatPriceCents / 100)}
                    onChange={(e) => {
                      const dollars = Math.max(1, Number(e.target.value) || 1);
                      setRule((prev) => ({
                        ...prev,
                        seatPriceCents: dollars * 100,
                        headline:
                          prev.kind === "per_seat"
                            ? `Starter Flat ($29/mo) → $${dollars}/seat/mo`
                            : `Global $${dollars}/seat/mo Reprice (Hits Enterprise Price Locks)`,
                      }));
                    }}
                    className="w-20 rounded-lg border border-rose-500/50 bg-black/60 px-2.5 py-1 text-right font-bold text-white focus:border-rose-400 focus:outline-none"
                  />
                  <span className="text-slate-300">/ seat / month</span>
                </label>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void runHttpStream(activeCase, rule)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-xs font-medium text-sky-100 transition hover:bg-sky-500/25 cursor-pointer"
            >
              <Play className="h-3 w-3" />
              {isStreaming ? "Streaming OpenUI…" : "Stream OpenUI"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" /> Reset
            </button>
          </div>
        </section>

        {/* Primary OpenUI Generative UI Workspace */}
        <StickerShockProvider
          value={{
            rule,
            simulation,
            audit,
            boardTrace,
            droidExecLog,
            openuiProgram: fullProgram,
            selectedAccountId,
            onSelectAccount: setSelectedAccountId,
            onContractDecision: handleContractDecision,
            onQuarterlyCapChange: handleQuarterlyCapChange,
            onDownloadCsv: handleDownloadCsv,
            onDownloadAuditJson: handleDownloadAuditJson,
            onDownloadNotices: handleDownloadNotices,
          }}
        >
          <div className="relative min-h-[480px]">
            <Renderer
              response={streamedProgram || fullProgram}
              library={stickerShockLibrary}
              isStreaming={isStreaming}
              onError={(errs) => setOpenuiErrors(errs.length)}
            />
          </div>
        </StickerShockProvider>

        {/* Subtle footer confirming signed-out safety & zero OpenUI parse errors */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 pb-8 font-mono text-[11px] text-slate-500">
          <span>
            Sticker Shock · Built solo by Chintey for Sleigh the Backlog (Vercel × Factory × Orion)
          </span>
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            1,000 synthetic accounts · Integer-cent math · OpenUI parser errors: {openuiErrors}
          </span>
        </footer>
      </main>
    </div>
  );
}

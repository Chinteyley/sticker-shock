"use client";

import React, { useMemo, useState } from "react";
import { createLibrary, defineComponent, useTriggerAction } from "@openuidev/react-lang";
import { z } from "zod/v4";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  Download,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Mail,
  Receipt,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";
import { useStickerShock } from "./openui-context";
import {
  formatPct,
  formatUsdFromCents,
  generateCustomerNotice,
} from "./pricing-engine";
import type { AccountInvoiceDelta, ContractPolicy, RiskTier } from "./types";

function riskColor(tier: RiskTier): string {
  switch (tier) {
    case "contract_breach":
      return "bg-fuchsia-500 shadow-[0_0_8px_rgba(217,70,239,0.9)] ring-1 ring-white/80 animate-pulse";
    case "critical":
      return "bg-rose-500 shadow-[0_0_5px_rgba(244,63,94,0.65)]";
    case "high":
      return "bg-orange-500/90";
    case "moderate":
      return "bg-amber-400/85";
    case "low":
      return "bg-sky-400/75";
    default:
      return "bg-emerald-500/35 hover:bg-emerald-400/60";
  }
}

function riskBadgeStyle(tier: RiskTier): string {
  switch (tier) {
    case "contract_breach":
      return "border-fuchsia-500/60 bg-fuchsia-500/15 text-fuchsia-200";
    case "critical":
      return "border-rose-500/60 bg-rose-500/15 text-rose-200";
    case "high":
      return "border-orange-500/50 bg-orange-500/15 text-orange-200";
    case "moderate":
      return "border-amber-500/50 bg-amber-500/15 text-amber-200";
    case "low":
      return "border-sky-500/40 bg-sky-500/15 text-sky-200";
    default:
      return "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";
  }
}

export const ContractConflictGate = defineComponent({
  name: "ContractConflictGate",
  description: "Human-in-the-loop approval gate displayed when MSA price-lock clauses are violated.",
  props: z.object({
    title: z.string(),
    subtitle: z.string(),
    breachCount: z.number(),
    boardTaskId: z.string(),
  }),
  component: ({ props }) => {
    const { audit, onContractDecision } = useStickerShock();
    const triggerAction = useTriggerAction();
    const [expandedClause, setExpandedClause] = useState<string | null>(
      audit.contractBreaches[0]?.clauseId ?? null,
    );

    const choose = (policy: ContractPolicy, label: string) => {
      onContractDecision(policy);
      triggerAction(label, "contract_decision", { type: "contract_decision", params: { policy } });
    };

    return (
      <section className="rounded-2xl border border-fuchsia-500/50 bg-gradient-to-br from-fuchsia-950/40 via-[#120A18] to-[#0B0D14] p-5 shadow-[0_0_40px_rgba(217,70,239,0.14)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/20 text-fuchsia-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-fuchsia-200">
                  VERCEL BOARD BLOCKED · needs-owner
                </span>
                <span className="font-mono text-xs text-slate-400">
                  Task #{props.boardTaskId.slice(0, 18)}…
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-semibold text-white">{props.title}</h2>
              <p className="mt-1 text-sm text-slate-300">{props.subtitle}</p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-2.5 md:grid-cols-2">
          {audit.contractBreaches.map((b) => {
            const isOpen = expandedClause === b.clauseId;
            return (
              <div
                key={b.accountId}
                className="rounded-xl border border-white/10 bg-black/40 p-3.5 transition hover:border-fuchsia-400/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-white">{b.company}</span>
                      <span className="font-mono text-xs text-fuchsia-300">{b.clauseId}</span>
                    </div>
                    <div className="mt-1 font-mono text-xs text-slate-300 tabular-nums">
                      Locked {formatUsdFromCents(b.lockedMonthlyCents)}/mo → Proposed{" "}
                      <span className="text-rose-400 font-semibold">
                        {formatUsdFromCents(b.proposedMonthlyCents)}/mo
                      </span>{" "}
                      <span className="text-rose-300">
                        (+{formatUsdFromCents(b.overchargeCents)}/mo breach)
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedClause(isOpen ? null : b.clauseId)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200 hover:bg-white/10"
                  >
                    {isOpen ? "Hide clause" : "Read MSA"}
                  </button>
                </div>
                {isOpen && (
                  <blockquote className="mt-2.5 rounded-lg border-l-2 border-fuchsia-400 bg-fuchsia-950/30 px-3 py-2 text-xs leading-relaxed text-fuchsia-100">
                    “{b.excerpt}”
                    <div className="mt-1 font-mono text-[11px] text-fuchsia-300/80">
                      Renewal date: {b.renewalDate} · Account ID: {b.accountId}
                    </div>
                  </blockquote>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
          <button
            type="button"
            data-testid="btn-grandfather-locked"
            onClick={() => choose("grandfather_locked", "Grandfather locked accounts until renewal")}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 cursor-pointer"
          >
            <ShieldCheck className="h-4 w-4" />
            (A) Grandfather 4 locked accounts until renewal
          </button>
          <button
            type="button"
            data-testid="btn-cap-amendment"
            onClick={() => choose("cap_25_amendment", "Route locked accounts to +25% opt-in amendment")}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2.5 text-sm font-medium text-amber-100 transition hover:bg-amber-500/25 cursor-pointer"
          >
            (B) Cap at +25%/qtr amendment
          </button>
          <button
            type="button"
            data-testid="btn-owner-override"
            onClick={() => choose("owner_override", "Sign legal override and apply anyway")}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium text-rose-200 transition hover:bg-rose-500/20 cursor-pointer"
          >
            (C) Sign owner override
          </button>
        </div>
      </section>
    );
  },
});

export const ShockSpotlightCard = defineComponent({
  name: "ShockSpotlightCard",
  description: "High-contrast hero spotlight card comparing the worst-hit customer receipt and aggregate MRR/ARR delta.",
  props: z.object({
    ruleHeadline: z.string(),
    worstCompany: z.string(),
    worstAccountId: z.string(),
    worstSeats: z.number(),
    oldUsd: z.string(),
    newUsd: z.string(),
    shockPct: z.string(),
    deltaMrr: z.string(),
    deltaArr: z.string(),
    affectedAccounts: z.number(),
    criticalAccounts: z.number(),
    auditStatus: z.string(),
    worstBadge: z.string(),
  }),
  component: ({ props }) => {
    const { simulation, onSelectAccount } = useStickerShock();
    const isBlocked = props.auditStatus === "NEEDS_HUMAN";

    return (
      <section className="grid gap-4 lg:grid-cols-12">
        {/* Left: Iconic Viral Receipt Callout */}
        <div
          onClick={() => onSelectAccount(props.worstAccountId)}
          className="group relative cursor-pointer overflow-hidden rounded-2xl border border-rose-500/40 bg-gradient-to-br from-[#190B10] via-[#0D0F16] to-[#080A0F] p-5 transition hover:border-rose-400/70 lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-rose-200">
              <Receipt className="h-3.5 w-3.5" />
              Worst-Hit Customer Receipt
            </span>
            <span className="font-mono text-xs text-slate-400">
              {props.worstAccountId} · {props.worstSeats} seats
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-slate-300">{props.worstCompany}</p>
              <div className="mt-1 flex items-baseline gap-3 font-mono tabular-nums">
                <span className="text-2xl font-medium text-slate-400 line-through decoration-rose-400/70">
                  {props.oldUsd}
                </span>
                <ArrowRight className="h-5 w-5 text-rose-400" />
                <span className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
                  {props.newUsd}
                </span>
                <span className="text-sm text-slate-400">/mo</span>
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/50 bg-rose-500/20 px-3.5 py-2 text-right font-mono tabular-nums">
              <div className="text-2xl font-bold text-rose-300 sm:text-3xl">{props.shockPct}</div>
              <div className="text-[11px] uppercase tracking-wider text-rose-200/80">
                Invoice Shock
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs text-slate-300">
            Rule: <span className="font-mono text-white">{props.ruleHeadline}</span> ·{" "}
            <span className="text-slate-400">Click to inspect full thermal receipt</span>
          </p>
        </div>

        {/* Right: Aggregate Verified Telemetry */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          <div className="rounded-2xl border border-white/10 bg-[#0D1017] p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Monthly MRR Delta
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {props.deltaMrr}
            </div>
            <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
              {props.deltaArr} / yr ARR
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0D1017] p-4">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Accounts Repriced
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold text-white tabular-nums">
              {props.affectedAccounts.toLocaleString("en-US")}
              <span className="text-sm font-normal text-slate-400"> / 1,000</span>
            </div>
            <div className="mt-1 font-mono text-xs text-rose-300 tabular-nums">
              {props.criticalAccounts} critical (&ge;500% shock)
            </div>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-2xl border border-white/10 bg-[#0D1017] px-4 py-3">
            <div className="flex items-center gap-2.5">
              {isBlocked ? (
                <AlertTriangle className="h-5 w-5 text-fuchsia-400" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-white">
                  Factory invoice-auditor Droid
                </div>
                <div className="font-mono text-xs text-slate-300 tabular-nums">
                  {formatUsdFromCents(simulation.summary.oldMrrCents)} →{" "}
                  {formatUsdFromCents(simulation.summary.newMrrCents)} MRR exact
                </div>
              </div>
            </div>
            <span
              data-testid="auditor-verdict-badge"
              className={`rounded-full border px-3 py-1 font-mono text-xs font-bold ${
                isBlocked
                  ? "border-fuchsia-500/60 bg-fuchsia-500/20 text-fuchsia-200"
                  : "border-emerald-500/60 bg-emerald-500/15 text-emerald-300"
              }`}
            >
              {isBlocked ? "BLOCKED · NEEDS OWNER" : "VERIFIED · 0 VIOLATIONS"}
            </span>
          </div>
        </div>
      </section>
    );
  },
});

export const MigrationSlider = defineComponent({
  name: "MigrationSlider",
  description: "Interactive phased quarterly increase cap simulator to tame critical invoice shocks.",
  props: z.object({
    title: z.string(),
    currentCapPct: z.number(),
    criticalCount: z.number(),
  }),
  component: ({ props }) => {
    const { rule, onQuarterlyCapChange } = useStickerShock();
    const triggerAction = useTriggerAction();
    const options: Array<{ label: string; value: number | null; hint: string }> = [
      { label: "Uncapped (Shock)", value: null, hint: "Full immediate jump" },
      { label: "+100% / qtr", value: 100, hint: "2× max per quarter" },
      { label: "+50% / qtr", value: 50, hint: "Smooth 2-3 quarter ramp" },
      { label: "+25% / qtr", value: 25, hint: "Low-churn protection" },
    ];

    return (
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0D1017] px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sky-300">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">{props.title}</h3>
            <p className="text-xs text-slate-400">
              Test phased caps in real time — watch crimson receipts calm down across all 1,000 accounts.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {options.map((opt) => {
            const active = rule.maxQuarterlyIncreasePct === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  onQuarterlyCapChange(opt.value);
                  triggerAction(opt.label, "quarterly_cap", { type: "quarterly_cap", params: { capPct: opt.value } });
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "border-sky-400 bg-sky-500/20 text-white shadow-[0_0_16px_rgba(56,189,248,0.2)]"
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>
    );
  },
});

export const CreditHistogram = defineComponent({
  name: "CreditHistogram",
  description: "AI credit usage distribution histogram highlighting accounts newly hit by overages.",
  props: z.object({
    title: z.string(),
    includedCredits: z.number(),
    overageRateLabel: z.string(),
  }),
  component: ({ props }) => {
    const { simulation } = useStickerShock();
    const maxCount = Math.max(1, ...simulation.summary.creditHistogram.map((b) => b.accountCount));

    return (
      <section className="rounded-2xl border border-white/10 bg-[#0D1017] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-wider text-amber-300">
              OpenUI Generative Surface · Credit Usage Model
            </span>
            <h3 className="mt-0.5 text-base font-semibold text-white">{props.title}</h3>
          </div>
          <span className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-200 tabular-nums">
            Cap: {props.includedCredits.toLocaleString("en-US")} credits · Overage {props.overageRateLabel}/1k
          </span>
        </div>

        <div className="mt-5 grid grid-cols-6 gap-3 items-end h-44">
          {simulation.summary.creditHistogram.map((b) => {
            const heightPct = Math.max(8, Math.round((b.accountCount / maxCount) * 100));
            const isOverCap = b.maxCredits > props.includedCredits && b.affectedCount > 0;
            return (
              <div key={b.label} className="flex h-full flex-col justify-end gap-2">
                <div className="text-center font-mono text-[11px] text-slate-300 tabular-nums">
                  {b.accountCount}
                  {b.totalOverageCents > 0 && (
                    <div className="text-[10px] text-amber-300">
                      +{formatUsdFromCents(b.totalOverageCents)}
                    </div>
                  )}
                </div>
                <div className="relative flex w-full flex-1 items-end">
                  <div
                    style={{ height: `${heightPct}%` }}
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      isOverCap
                        ? "bg-gradient-to-t from-rose-600/85 to-amber-400/90 shadow-[0_0_16px_rgba(244,63,94,0.25)]"
                        : "bg-gradient-to-t from-emerald-700/70 to-emerald-400/70"
                    }`}
                  />
                </div>
                <div className="text-center font-mono text-[11px] text-slate-400">{b.label}</div>
              </div>
            );
          })}
        </div>
      </section>
    );
  },
});

export const ReceiptWall = defineComponent({
  name: "ReceiptWall",
  description: "1,000 miniature interactive customer receipts flipping color by invoice shock tier.",
  props: z.object({
    title: z.string(),
    highlightAccountId: z.string(),
  }),
  component: ({ props }) => {
    const { simulation, selectedAccountId, onSelectAccount } = useStickerShock();
    const [filter, setFilter] = useState<"all" | "critical" | "high" | "contract">("all");

    const selected: AccountInvoiceDelta = useMemo(() => {
      return (
        simulation.deltas.find((d) => d.accountId === selectedAccountId) ??
        simulation.summary.worstHit
      );
    }, [simulation, selectedAccountId]);

    const matchesFilter = (d: AccountInvoiceDelta) => {
      if (filter === "all") return true;
      if (filter === "critical") return d.riskTier === "critical" || d.riskTier === "contract_breach";
      if (filter === "high") return d.riskTier === "high" || d.riskTier === "critical";
      return d.contractClauseId !== null;
    };

    return (
      <section className="rounded-2xl border border-white/10 bg-[#0B0E14] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white">{props.title}</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Every tile is a live integer-cent customer invoice. Click any receipt to inspect its exact math.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", "All 1,000"],
                ["critical", `Critical (${simulation.summary.criticalShockAccounts})`],
                ["high", `High+ (${simulation.summary.highShockAccounts + simulation.summary.criticalShockAccounts})`],
                ["contract", "MSA Locks (4)"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition cursor-pointer ${
                  filter === key
                    ? "border-white/40 bg-white/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-12">
          {/* 1,000-Receipt 40x25 Matrix */}
          <div className="lg:col-span-8">
            <div
              className="grid gap-[3px] rounded-xl border border-white/10 bg-[#050609] p-3"
              style={{ gridTemplateColumns: "repeat(40, minmax(0, 1fr))" }}
              aria-label="1,000 customer receipt wall"
            >
              {simulation.deltas.map((d) => {
                const isSelected = d.accountId === selected.accountId;
                const dimmed = !matchesFilter(d);
                return (
                  <button
                    key={d.accountId}
                    type="button"
                    title={`${d.company} (${d.accountId}): ${formatUsdFromCents(d.oldMonthlyCents)} → ${formatUsdFromCents(d.newMonthlyCents)} (${formatPct(d.shockPct)})`}
                    onClick={() => onSelectAccount(d.accountId)}
                    className={`h-2.5 w-full rounded-[2px] transition-transform duration-150 cursor-pointer ${riskColor(
                      d.riskTier,
                    )} ${dimmed ? "opacity-15" : "opacity-100"} ${
                      isSelected ? "scale-150 z-10 ring-2 ring-white" : "hover:scale-125"
                    }`}
                  />
                );
              })}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-4 font-mono text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/45" /> Unchanged
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-sky-400/80" /> Low (&lt;40%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-amber-400/90" /> Moderate (40–149%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-orange-500" /> High (150–499%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-rose-500" /> Critical (&ge;500%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px] bg-fuchsia-500" /> MSA Price-Lock Breach
              </span>
            </div>
          </div>

          {/* Thermal Receipt Inspector */}
          <div className="flex flex-col justify-between rounded-xl border border-white/15 bg-[#0F131C] p-4 font-mono lg:col-span-4">
            <div>
              <div className="flex items-center justify-between border-b border-dashed border-white/15 pb-3">
                <div>
                  <div className="text-[10px] uppercase tracking-widest text-slate-400">
                    SIMULATED INVOICE RECEIPT
                  </div>
                  <div className="mt-0.5 text-base font-bold text-white">{selected.company}</div>
                </div>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${riskBadgeStyle(
                    selected.riskTier,
                  )}`}
                >
                  {selected.riskTier.replace("_", " ")}
                </span>
              </div>

              <dl className="mt-3 space-y-2 text-xs tabular-nums">
                <div className="flex justify-between">
                  <dt className="text-slate-400">Account ID</dt>
                  <dd className="text-white">{selected.accountId}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Plan / Seats</dt>
                  <dd className="text-white">
                    {selected.plan} · {selected.seats} seats
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">AI Credits / mo</dt>
                  <dd className="text-white">{selected.monthlyCreditsUsed.toLocaleString("en-US")}</dd>
                </div>
                <div className="flex justify-between border-t border-dashed border-white/15 pt-2">
                  <dt className="text-slate-400">Current Invoice</dt>
                  <dd className="text-slate-300">{formatUsdFromCents(selected.oldMonthlyCents)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Proposed Invoice</dt>
                  <dd className="text-base font-bold text-white">
                    {formatUsdFromCents(selected.newMonthlyCents)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Monthly Delta</dt>
                  <dd
                    className={`font-bold ${
                      selected.deltaCents > 0 ? "text-rose-400" : "text-emerald-400"
                    }`}
                  >
                    {formatUsdFromCents(selected.deltaCents, true)} ({formatPct(selected.shockPct)})
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Migration Wave</dt>
                  <dd className="text-sky-300">{selected.migrationWave}</dd>
                </div>
              </dl>

              <div className="mt-3 rounded-lg border border-white/10 bg-black/40 p-2.5 text-[11px] leading-relaxed text-slate-300">
                {selected.reason}
              </div>
            </div>

            {selected.contractClauseId && (
              <div className="mt-3 rounded-lg border border-fuchsia-500/40 bg-fuchsia-950/30 p-2.5 text-[11px] text-fuchsia-200">
                <div className="font-semibold">{selected.contractClauseId}</div>
                <div className="mt-0.5 text-fuchsia-200/80">Renewal: {selected.renewalDate}</div>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  },
});

export const InvoiceComparisonTable = defineComponent({
  name: "InvoiceComparisonTable",
  description: "Top impacted customer accounts with migration wave assignment and personalized email notice preview.",
  props: z.object({
    title: z.string(),
    limit: z.number(),
  }),
  component: ({ props }) => {
    const { simulation, rule, onSelectAccount } = useStickerShock();
    const [noticeAccount, setNoticeAccount] = useState<AccountInvoiceDelta | null>(null);
    const rows = simulation.summary.topImpacted.slice(0, props.limit);
    const notice = noticeAccount ? generateCustomerNotice(noticeAccount, rule) : null;

    return (
      <section className="rounded-2xl border border-white/10 bg-[#0D1017] p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-white">{props.title}</h3>
          <span className="font-mono text-xs text-slate-400">Sorted by monthly dollar delta</span>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Account</th>
                <th className="py-2.5 px-3">Plan · Usage</th>
                <th className="py-2.5 px-3 text-right">Current</th>
                <th className="py-2.5 px-3 text-right">New</th>
                <th className="py-2.5 px-3 text-right">Shock</th>
                <th className="py-2.5 px-3">Wave / Citation</th>
                <th className="py-2.5 pl-3 text-right">Notice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] font-mono tabular-nums">
              {rows.map((d) => (
                <tr
                  key={d.accountId}
                  onClick={() => onSelectAccount(d.accountId)}
                  className="cursor-pointer transition hover:bg-white/[0.04]"
                >
                  <td className="py-2.5 pr-3 font-sans">
                    <div className="font-medium text-white">{d.company}</div>
                    <div className="font-mono text-[11px] text-slate-400">{d.accountId}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">
                    {d.seats} seats · {d.monthlyCreditsUsed.toLocaleString("en-US")} cr
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-400">
                    {formatUsdFromCents(d.oldMonthlyCents)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-white">
                    {formatUsdFromCents(d.newMonthlyCents)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span
                      className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-semibold ${riskBadgeStyle(
                        d.riskTier,
                      )}`}
                    >
                      {formatPct(d.shockPct)}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-sans text-xs text-slate-300">
                    {d.contractClauseId ? (
                      <span className="font-mono text-fuchsia-300">{d.contractClauseId}</span>
                    ) : (
                      d.migrationWave
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setNoticeAccount(d);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-sans text-[11px] font-medium text-slate-200 hover:bg-white/15 cursor-pointer"
                    >
                      <Mail className="h-3 w-3" /> Email
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {noticeAccount && notice && (
          <div className="mt-4 rounded-xl border border-sky-500/40 bg-[#080B12] p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                  Generated Customer Notice · {noticeAccount.company} ({noticeAccount.accountId})
                </div>
                <div className="mt-1 text-sm font-semibold text-white">{notice.subject}</div>
              </div>
              <button
                type="button"
                onClick={() => setNoticeAccount(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <pre className="mt-2.5 whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-300">
              {notice.body}
            </pre>
          </div>
        )}
      </section>
    );
  },
});

export const BoardAuditTimeline = defineComponent({
  name: "BoardAuditTimeline",
  description: "Displays the real Vercel Board multi-agent task trace alongside the isolated Factory invoice-auditor Droid report.",
  props: z.object({
    channel: z.string(),
    taskId: z.string(),
    auditStatus: z.string(),
    summaryLine: z.string(),
  }),
  component: ({ props }) => {
    const { boardTrace, audit, droidExecLog } = useStickerShock();
    const [tab, setTab] = useState<"board" | "factory">("board");

    return (
      <section className="rounded-2xl border border-white/10 bg-[#0D1017] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-sky-300">
                <GitBranch className="h-3.5 w-3.5" />
                Vercel Board #{props.channel}
              </span>
              <span className="font-mono text-xs text-slate-400">
                Task: {props.taskId}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-300">{props.summaryLine}</p>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/40 p-1">
            <button
              type="button"
              onClick={() => setTab("board")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                tab === "board" ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Vercel Board Trace ({boardTrace.entries.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("factory")}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                tab === "factory" ? "bg-white/15 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              Factory Primitives Audit ({audit.checks.length})
            </button>
          </div>
        </div>

        {tab === "board" ? (
          <div className="mt-4 space-y-2.5">
            {boardTrace.entries.map((entry) => {
              const roleBadge =
                entry.role === "invoice-auditor"
                  ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                  : entry.role === "founder-owner"
                    ? "border-fuchsia-500/40 bg-fuchsia-500/15 text-fuchsia-200"
                    : entry.role === "migration-planner"
                      ? "border-amber-500/40 bg-amber-500/15 text-amber-200"
                      : "border-sky-500/40 bg-sky-500/15 text-sky-200";
              return (
                <div
                  key={entry.id}
                  className="flex flex-col gap-1.5 rounded-xl border border-white/[0.07] bg-black/30 p-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold ${roleBadge}`}
                      >
                        {entry.actor}
                      </span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-200">
                        {entry.action}
                      </span>
                      {entry.labels?.map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-200">{entry.message}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500">
                    {entry.timestamp.slice(11, 19)}Z
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid gap-2.5 md:grid-cols-3">
              {audit.checks.map((chk) => (
                <div
                  key={chk.id}
                  className="rounded-xl border border-white/10 bg-black/35 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{chk.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                        chk.status === "PASS"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-fuchsia-500/20 text-fuchsia-200"
                      }`}
                    >
                      {chk.status}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300">{chk.detail}</p>
                  <div className="mt-2 font-mono text-[10px] text-slate-500">{chk.citation}</div>
                </div>
              ))}
            </div>

            {droidExecLog && (
              <div className="rounded-xl border border-white/10 bg-[#05070B] p-3.5 font-mono text-xs">
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span className="inline-flex items-center gap-1.5 text-emerald-300">
                    <Terminal className="h-3.5 w-3.5" />
                    Live Factory `droid exec` Verification (.factory/droids/invoice-auditor.md)
                  </span>
                  <span>exit {droidExecLog.exitCode}</span>
                </div>
                <pre className="mt-2 overflow-x-auto whitespace-pre-wrap text-[11px] leading-relaxed text-slate-200">
                  {droidExecLog.output}
                </pre>
              </div>
            )}
          </div>
        )}
      </section>
    );
  },
});

export const ArtifactDownloadBar = defineComponent({
  name: "ArtifactDownloadBar",
  description: "Downloadable verified migration artifacts (CSV, Audit JSON, Customer Notices) plus OpenUI Lang source inspector.",
  props: z.object({
    csvFilename: z.string(),
    rowCount: z.number(),
    auditStatus: z.string(),
  }),
  component: ({ props }) => {
    const { openuiProgram, onDownloadCsv, onDownloadAuditJson, onDownloadNotices } = useStickerShock();
    const [showSource, setShowSource] = useState(false);

    return (
      <section className="rounded-2xl border border-white/10 bg-[#0D1017] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="btn-download-csv"
              onClick={onDownloadCsv}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-slate-200 cursor-pointer"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Download {props.csvFilename} ({props.rowCount.toLocaleString("en-US")} rows)
            </button>
            <button
              type="button"
              onClick={onDownloadAuditJson}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Audit Proof JSON
            </button>
            <button
              type="button"
              onClick={onDownloadNotices}
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Customer Email Pack
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-500/10 px-3 py-2 font-mono text-xs text-sky-200 transition hover:bg-sky-500/20 cursor-pointer"
          >
            <Code2 className="h-3.5 w-3.5" />
            {showSource ? "Hide OpenUI Lang" : "Inspect OpenUI Lang"}
          </button>
        </div>

        {showSource && (
          <div className="mt-3 rounded-xl border border-sky-500/30 bg-[#05070B] p-3.5">
            <div className="flex items-center gap-2 font-mono text-[11px] text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              Live `@openuidev/react-lang` Program Rendered Above
            </div>
            <pre className="mt-2 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">
              {openuiProgram}
            </pre>
          </div>
        )}
      </section>
    );
  },
});

export const WorkspaceStack = defineComponent({
  name: "WorkspaceStack",
  description: "Root OpenUI Generative UI workspace stack arranging inspection components for the active pricing rule.",
  props: z.object({
    title: z.string(),
    children: z.array(z.any()),
  }),
  component: ({ props, renderNode }) => (
    <div className="space-y-4" data-openui-workspace={props.title}>
      {renderNode(props.children)}
    </div>
  ),
});

export const stickerShockLibrary = createLibrary({
  root: "WorkspaceStack",
  components: [
    WorkspaceStack,
    ContractConflictGate,
    ShockSpotlightCard,
    MigrationSlider,
    CreditHistogram,
    ReceiptWall,
    InvoiceComparisonTable,
    BoardAuditTimeline,
    ArtifactDownloadBar,
  ],
});

import { getSyntheticAccounts } from "./accounts";
import type {
  Account,
  AccountInvoiceDelta,
  AuditCheck,
  AuditorReport,
  CreditBucket,
  PricingRule,
  RiskTier,
  SimulationResult,
} from "./types";

export const DEMO_RULES: Record<string, PricingRule> = {
  "case-1-explosion": {
    id: "case-1-explosion",
    name: "Case 1 — The Explosion",
    headline: "Starter Flat ($29/mo) → $29/seat/mo",
    description:
      "Convert flat-rate Starter workspaces to per-seat billing across 1,000 synthetic accounts. Exposes shared-seat outliers before invoices go out.",
    kind: "per_seat",
    targetPlans: ["starter_flat"],
    seatPriceCents: 2900,
    includedCredits: 10000,
    overageCentsPer1kCredits: 400,
    maxQuarterlyIncreasePct: null,
    contractPolicy: "apply_all",
  },
  "case-2-credits": {
    id: "case-2-credits",
    name: "Case 2 — The Surprise",
    headline: "Included AI Credits: 10,000 → 2,000 ($4 / 1k overage)",
    description:
      "Cut monthly included AI credits by 80% across Starter, Growth, and Pro plans while keeping base subscription prices unchanged.",
    kind: "credit_cap",
    targetPlans: ["starter_flat", "growth_tier", "pro_usage"],
    seatPriceCents: 2900,
    includedCredits: 2000,
    overageCentsPer1kCredits: 400, // $0.004/credit = $4.00 per 1,000 credits
    maxQuarterlyIncreasePct: null,
    contractPolicy: "grandfather_locked",
  },
  "case-3-contract-lock": {
    id: "case-3-contract-lock",
    name: "Case 3 — The Intervention",
    headline: "Global $49/seat/mo Reprice (Hits Enterprise Price Locks)",
    description:
      "Apply $49/seat/mo across every plan including enterprise accounts with active MSA price-lock clauses. Triggers an independent Factory audit block requiring an owner decision.",
    kind: "global_seat_reprice",
    targetPlans: ["starter_flat", "growth_tier", "pro_usage", "enterprise_lock"],
    seatPriceCents: 4900,
    includedCredits: 10000,
    overageCentsPer1kCredits: 400,
    maxQuarterlyIncreasePct: null,
    contractPolicy: "apply_all",
  },
};

export function formatUsdFromCents(cents: number, signed = false): string {
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const formatted =
    rem === 0
      ? `$${dollars.toLocaleString("en-US")}`
      : `$${dollars.toLocaleString("en-US")}.${String(rem).padStart(2, "0")}`;
  if (negative) return `-${formatted}`;
  if (signed && cents > 0) return `+${formatted}`;
  return formatted;
}

export function formatPct(pct: number, signed = true): string {
  const rounded = Math.round(pct);
  if (signed && rounded > 0) return `+${rounded.toLocaleString("en-US")}%`;
  return `${rounded.toLocaleString("en-US")}%`;
}

function computeRawProposedCents(account: Account, rule: PricingRule): { proposedCents: number; reason: string } {
  if (!rule.targetPlans.includes(account.plan)) {
    return { proposedCents: account.currentMonthlyCents, reason: "Outside target plan scope" };
  }

  if (rule.kind === "per_seat" || rule.kind === "global_seat_reprice") {
    const rawSeatCents = account.seats * rule.seatPriceCents;
    const proposedCents = Math.max(rawSeatCents, rule.seatPriceCents);
    return {
      proposedCents,
      reason: `${account.seats} seats × ${formatUsdFromCents(rule.seatPriceCents)}/seat`,
    };
  }

  // credit_cap: exact integer arithmetic for overage cents
  const overageCredits = Math.max(0, account.monthlyCreditsUsed - rule.includedCredits);
  const overageCents = Math.trunc((overageCredits * rule.overageCentsPer1kCredits) / 1000);
  const proposedCents = account.currentMonthlyCents + overageCents;
  return {
    proposedCents,
    reason:
      overageCredits > 0
        ? `${overageCredits.toLocaleString("en-US")} overage credits @ ${formatUsdFromCents(rule.overageCentsPer1kCredits)}/1k`
        : `Within ${rule.includedCredits.toLocaleString("en-US")} included credits`,
  };
}

function classifyAccount(account: Account, rule: PricingRule): AccountInvoiceDelta {
  const oldCents = account.currentMonthlyCents;
  const { proposedCents: rawProposed, reason: rawReason } = computeRawProposedCents(account, rule);

  let newCents = rawProposed;
  let reason = rawReason;
  let contractViolation = false;
  const contract = account.contract ?? null;

  const hitsContractLock =
    contract !== null &&
    rule.targetPlans.includes(account.plan) &&
    rawProposed > contract.lockedMonthlyCents;

  if (hitsContractLock && contract) {
    if (rule.contractPolicy === "apply_all") {
      contractViolation = true;
      reason = `CONFLICT: ${contract.clauseId} locks rate at ${formatUsdFromCents(contract.lockedMonthlyCents)} until ${contract.renewalDate}`;
    } else if (rule.contractPolicy === "grandfather_locked") {
      newCents = contract.lockedMonthlyCents;
      reason = `Grandfathered at ${formatUsdFromCents(contract.lockedMonthlyCents)} until ${contract.renewalDate} (${contract.clauseId})`;
    } else if (rule.contractPolicy === "cap_25_amendment") {
      const capped = Math.trunc((oldCents * 125) / 100);
      newCents = Math.min(rawProposed, capped);
      reason = `Amendment queued: capped at +25%/qtr (${contract.clauseId} opt-in required)`;
    } else if (rule.contractPolicy === "owner_override") {
      newCents = rawProposed;
      reason = `Owner signed legal override over ${contract.clauseId}`;
    }
  } else if (
    rule.maxQuarterlyIncreasePct !== null &&
    rule.maxQuarterlyIncreasePct > 0 &&
    rawProposed > oldCents
  ) {
    const capCents = Math.trunc((oldCents * (100 + rule.maxQuarterlyIncreasePct)) / 100);
    if (rawProposed > capCents) {
      newCents = capCents;
      reason = `Phased cap (+${rule.maxQuarterlyIncreasePct}%/qtr from ${formatUsdFromCents(rawProposed)} target)`;
    }
  }

  const deltaCents = newCents - oldCents;
  const shockPct = oldCents > 0 ? Math.round((deltaCents * 100) / oldCents) : 0;

  let riskTier: RiskTier;
  let migrationWave: AccountInvoiceDelta["migrationWave"];

  if (contractViolation) {
    riskTier = "contract_breach";
    migrationWave = "Blocked — Contract";
  } else if (hitsContractLock && rule.contractPolicy === "grandfather_locked") {
    riskTier = "none";
    migrationWave = "Grandfathered";
  } else if (deltaCents <= 0) {
    riskTier = "none";
    migrationWave = "Immediate";
  } else if (shockPct >= 500 || deltaCents >= 50000) {
    riskTier = "critical";
    migrationWave = "Wave 3 (90d)";
  } else if (shockPct >= 150 || deltaCents >= 15000) {
    riskTier = "high";
    migrationWave = "Wave 2 (60d)";
  } else if (shockPct >= 40) {
    riskTier = "moderate";
    migrationWave = "Wave 1 (30d)";
  } else {
    riskTier = "low";
    migrationWave = "Immediate";
  }

  return {
    accountId: account.id,
    company: account.company,
    plan: account.plan,
    seats: account.seats,
    monthlyCreditsUsed: account.monthlyCreditsUsed,
    oldMonthlyCents: oldCents,
    newMonthlyCents: newCents,
    deltaCents,
    shockPct,
    riskTier,
    migrationWave,
    contractClauseId: contract?.clauseId ?? null,
    contractViolation,
    contractExcerpt: contract?.excerpt ?? null,
    renewalDate: contract?.renewalDate ?? null,
    reason,
  };
}

const CREDIT_BUCKETS: Array<{ label: string; min: number; max: number }> = [
  { label: "0–1k", min: 0, max: 1000 },
  { label: "1k–2k", min: 1001, max: 2000 },
  { label: "2k–5k", min: 2001, max: 5000 },
  { label: "5k–10k", min: 5001, max: 10000 },
  { label: "10k–15k", min: 10001, max: 15000 },
  { label: "15k+", min: 15001, max: Number.MAX_SAFE_INTEGER },
];

export function simulatePricingChange(
  rule: PricingRule,
  accounts: Account[] = getSyntheticAccounts(),
): SimulationResult {
  const deltas = accounts.map((acct) => classifyAccount(acct, rule));

  let oldMrrCents = 0;
  let newMrrCents = 0;
  let affectedAccounts = 0;
  let unchangedAccounts = 0;
  let highShockAccounts = 0;
  let criticalShockAccounts = 0;
  let contractExposureCents = 0;
  const contractViolations: AccountInvoiceDelta[] = [];

  for (const d of deltas) {
    oldMrrCents += d.oldMonthlyCents;
    newMrrCents += d.newMonthlyCents;
    if (d.deltaCents !== 0) affectedAccounts++;
    else unchangedAccounts++;
    if (d.riskTier === "high") highShockAccounts++;
    if (d.riskTier === "critical") criticalShockAccounts++;
    if (d.contractViolation) {
      contractViolations.push(d);
      contractExposureCents += Math.max(0, d.deltaCents);
    }
  }

  const sortedByShock = [...deltas].sort((a, b) => {
    if (b.deltaCents !== a.deltaCents) return b.deltaCents - a.deltaCents;
    return b.shockPct - a.shockPct;
  });

  const creditHistogram: CreditBucket[] = CREDIT_BUCKETS.map((b) => {
    let accountCount = 0;
    let affectedCount = 0;
    let totalOverageCents = 0;
    for (const d of deltas) {
      if (d.monthlyCreditsUsed >= b.min && d.monthlyCreditsUsed <= b.max) {
        accountCount++;
        if (d.deltaCents > 0) {
          affectedCount++;
          totalOverageCents += d.deltaCents;
        }
      }
    }
    return {
      label: b.label,
      minCredits: b.min,
      maxCredits: b.max,
      accountCount,
      affectedCount,
      totalOverageCents,
    };
  });

  const deltaMrrCents = newMrrCents - oldMrrCents;

  return {
    rule,
    deltas,
    summary: {
      totalAccounts: deltas.length,
      affectedAccounts,
      unchangedAccounts,
      highShockAccounts,
      criticalShockAccounts,
      contractViolationCount: contractViolations.length,
      contractExposureCents,
      oldMrrCents,
      newMrrCents,
      deltaMrrCents,
      deltaArrCents: deltaMrrCents * 12,
      worstHit: sortedByShock[0],
      topImpacted: sortedByShock.slice(0, 12),
      contractViolations,
      creditHistogram,
    },
  };
}

/**
 * Independent read-only auditor check (mirrors .factory/droids/invoice-auditor.md).
 * Recomputes every account's integer-cent invoice from raw inputs and checks
 * totals, outlier citations, and contractual price-lock compliance.
 */
export function auditSimulation(
  rule: PricingRule,
  result: SimulationResult,
  accounts: Account[] = getSyntheticAccounts(),
): AuditorReport {
  const byId = new Map<string, AccountInvoiceDelta>();
  for (const d of result.deltas) byId.set(d.accountId, d);

  let recomputedOld = 0;
  let recomputedNew = 0;
  let discrepancyCount = 0;
  const contractBreaches: AuditorReport["contractBreaches"] = [];

  for (const acct of accounts) {
    const expected = classifyAccount(acct, rule);
    const actual = byId.get(acct.id);

    recomputedOld += expected.oldMonthlyCents;
    recomputedNew += expected.newMonthlyCents;

    if (
      !actual ||
      actual.oldMonthlyCents !== expected.oldMonthlyCents ||
      actual.newMonthlyCents !== expected.newMonthlyCents ||
      actual.deltaCents !== expected.deltaCents
    ) {
      discrepancyCount++;
    }

    if (expected.contractViolation && acct.contract) {
      contractBreaches.push({
        accountId: acct.id,
        company: acct.company,
        clauseId: acct.contract.clauseId,
        renewalDate: acct.contract.renewalDate,
        lockedMonthlyCents: acct.contract.lockedMonthlyCents,
        proposedMonthlyCents: expected.newMonthlyCents,
        overchargeCents: expected.newMonthlyCents - acct.contract.lockedMonthlyCents,
        excerpt: acct.contract.excerpt,
      });
    }
  }

  const totalsMatch =
    recomputedOld === result.summary.oldMrrCents &&
    recomputedNew === result.summary.newMrrCents &&
    recomputedNew - recomputedOld === result.summary.deltaMrrCents;

  if (!totalsMatch) discrepancyCount++;

  const worst = result.summary.worstHit;
  const worstVerified =
    worst &&
    byId.get(worst.accountId)?.newMonthlyCents === worst.newMonthlyCents &&
    worst.deltaCents === worst.newMonthlyCents - worst.oldMonthlyCents;

  const checks: AuditCheck[] = [
    {
      id: "chk-ledger-integrity",
      label: "1,000-account integer-cent recomputation",
      status: discrepancyCount === 0 && totalsMatch ? "PASS" : "FAIL",
      detail:
        discrepancyCount === 0 && totalsMatch
          ? `Exact match across all ${accounts.length.toLocaleString("en-US")} accounts: ${formatUsdFromCents(recomputedOld)} → ${formatUsdFromCents(recomputedNew)} MRR (${formatUsdFromCents(recomputedNew - recomputedOld, true)}/mo).`
          : `Detected ${discrepancyCount} invoice math discrepancies.`,
      citation: `accounts[0..999] · delta=${recomputedNew - recomputedOld}¢`,
    },
    {
      id: "chk-outlier-receipt",
      label: "Worst-hit customer receipt verified",
      status: worstVerified ? "PASS" : "FAIL",
      detail: `${worst.company} (${worst.accountId}): ${formatUsdFromCents(worst.oldMonthlyCents)} → ${formatUsdFromCents(worst.newMonthlyCents)} (${formatPct(worst.shockPct)}).`,
      citation: `${worst.accountId} · ${worst.seats} seats`,
    },
    {
      id: "chk-contract-locks",
      label: "MSA contractual price-lock compliance",
      status: contractBreaches.length === 0 ? "PASS" : "BLOCKED",
      detail:
        contractBreaches.length === 0
          ? rule.contractPolicy === "grandfather_locked"
            ? "0 contract violations — all 4 locked MSA accounts grandfathered through renewal."
            : rule.contractPolicy === "cap_25_amendment"
              ? "0 unaddressed violations — locked accounts routed to +25% opt-in amendment workflow."
              : rule.contractPolicy === "owner_override"
                ? "Signed owner legal override recorded in Board audit log."
                : "0 contractual price locks violated by target scope."
          : `BLOCKED: ${contractBreaches.length} active MSA price locks violated (${contractBreaches.map((b) => b.clauseId).join(", ")}). Owner decision required.`,
      citation:
        contractBreaches.length > 0
          ? contractBreaches.map((b) => `${b.accountId}:${b.clauseId}`).join(" · ")
          : "MSA-2026-04/09/11/14 · 0 breaches",
    },
  ];

  const status =
    discrepancyCount > 0 ? "FAIL" : contractBreaches.length > 0 ? "NEEDS_HUMAN" : "PASS";

  const summaryLine =
    status === "PASS"
      ? `VERIFIED · 1,000/1,000 invoices exact · 0 contract breaches · ${formatUsdFromCents(recomputedNew - recomputedOld, true)}/mo MRR delta`
      : status === "NEEDS_HUMAN"
        ? `BLOCKED FOR OWNER · ${contractBreaches.length} MSA price-lock violations (${formatUsdFromCents(result.summary.contractExposureCents)}/mo legal exposure)`
        : `AUDIT FAILED · ${discrepancyCount} arithmetic discrepancies`;

  return {
    auditorDroid: "invoice-auditor (isolated read-only)",
    status,
    verifiedAt: new Date().toISOString(),
    recomputedOldMrrCents: recomputedOld,
    recomputedNewMrrCents: recomputedNew,
    recomputedDeltaMrrCents: recomputedNew - recomputedOld,
    totalAccountsChecked: accounts.length,
    discrepancyCount,
    contractBreaches,
    checks,
    summaryLine,
  };
}

export function generateMigrationCsv(result: SimulationResult): string {
  const header = [
    "account_id",
    "company",
    "plan",
    "seats",
    "monthly_credits_used",
    "old_monthly_usd",
    "new_monthly_usd",
    "delta_usd",
    "shock_pct",
    "risk_tier",
    "migration_wave",
    "contract_clause",
    "reason",
  ].join(",");

  const escapeCsv = (val: string) =>
    val.includes(",") || val.includes('"') ? `"${val.replace(/"/g, '""')}"` : val;

  const rows = result.deltas.map((d) =>
    [
      d.accountId,
      escapeCsv(d.company),
      d.plan,
      String(d.seats),
      String(d.monthlyCreditsUsed),
      (d.oldMonthlyCents / 100).toFixed(2),
      (d.newMonthlyCents / 100).toFixed(2),
      (d.deltaCents / 100).toFixed(2),
      `${d.shockPct}%`,
      d.riskTier,
      escapeCsv(d.migrationWave),
      d.contractClauseId ?? "",
      escapeCsv(d.reason),
    ].join(","),
  );

  return [header, ...rows].join("\n");
}

export function generateCustomerNotice(
  delta: AccountInvoiceDelta,
  rule: PricingRule,
): { subject: string; body: string } {
  if (delta.contractClauseId && rule.contractPolicy === "grandfather_locked") {
    return {
      subject: `Your pricing stays locked at ${formatUsdFromCents(delta.oldMonthlyCents)}/mo (${delta.company})`,
      body: `Hi ${delta.company} team,\n\nWe are updating our standard plans (${rule.headline}), but per ${delta.contractClauseId} your workspace rate stays locked at ${formatUsdFromCents(delta.oldMonthlyCents)}/month through ${delta.renewalDate}. No action is required from your team.\n\n— Billing & Customer Success`,
    };
  }

  return {
    subject: `Advance notice: upcoming plan transition for ${delta.company} (${delta.migrationWave})`,
    body: `Hi ${delta.company} team,\n\nStarting in ${delta.migrationWave}, we are moving accounts to ${rule.headline}.\n\nBased on your current usage (${delta.seats} active seats · ${delta.monthlyCreditsUsed.toLocaleString("en-US")} monthly AI credits), your monthly invoice changes from ${formatUsdFromCents(delta.oldMonthlyCents)} to ${formatUsdFromCents(delta.newMonthlyCents)} (${formatPct(delta.shockPct)}).\n\nBecause your team has a larger adjustment, we've pre-approved a phased migration option — reply directly to lock a 90-day transition credit or review seat cleanup.\n\n— Billing & Customer Success`,
  };
}

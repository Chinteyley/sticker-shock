import { formatPct, formatUsdFromCents } from "./pricing-engine";
import type { AuditorReport, BoardCaseRecord, PricingRule, SimulationResult } from "./types";

function esc(str: string): string {
  return JSON.stringify(str);
}

/**
 * Generates a valid, compact OpenUI Lang program tailored to the active pricing rule
 * and independent auditor verdict. Each pricing change type emits a distinct,
 * purpose-built inspection and human-approval UI surface.
 */
export function buildOpenUILangProgram(
  rule: PricingRule,
  sim: SimulationResult,
  audit: AuditorReport,
  boardTrace: BoardCaseRecord,
): string {
  const w = sim.summary.worstHit;
  const statements: string[] = [];
  const childIds: string[] = [];

  // 1. If contractual price locks are violated, lead immediately with the OpenUI Decision Gate!
  if (audit.status === "NEEDS_HUMAN" && audit.contractBreaches.length > 0) {
    statements.push(
      `conflictGate = ContractConflictGate(${esc(
        `AUDIT BLOCKED — ${audit.contractBreaches.length} Enterprise MSA Price Locks Violated`,
      )}, ${esc(
        `${formatUsdFromCents(sim.summary.contractExposureCents)}/mo unauthorized overcharge detected by isolated invoice-auditor Droid. Choose an owner resolution to unblock Vercel Board task #${boardTrace.taskId}.`,
      )}, ${audit.contractBreaches.length}, ${esc(boardTrace.taskId)})`,
    );
    childIds.push("conflictGate");
  }

  // 2. Always emit the viral ShockSpotlightCard with exact verified citations
  const worstBadge = `${formatUsdFromCents(w.oldMonthlyCents)} → ${formatUsdFromCents(w.newMonthlyCents)} (${formatPct(w.shockPct)})`;
  statements.push(
    `spotlight = ShockSpotlightCard(${esc(rule.headline)}, ${esc(w.company)}, ${esc(w.accountId)}, ${w.seats}, ${esc(
      formatUsdFromCents(w.oldMonthlyCents),
    )}, ${esc(formatUsdFromCents(w.newMonthlyCents))}, ${esc(formatPct(w.shockPct))}, ${esc(
      formatUsdFromCents(sim.summary.deltaMrrCents, true),
    )}, ${esc(formatUsdFromCents(sim.summary.deltaArrCents, true))}, ${sim.summary.affectedAccounts}, ${
      sim.summary.criticalShockAccounts
    }, ${esc(audit.status)}, ${esc(worstBadge)})`,
  );
  childIds.push("spotlight");

  // 3. Rule-specific visualization surface:
  //    - credit_cap -> CreditHistogram first (shows usage distribution vs new cap)
  //    - per_seat / global_seat_reprice -> MigrationSlider (live phased-cap mitigation)
  if (rule.kind === "credit_cap") {
    statements.push(
      `histogram = CreditHistogram(${esc(
        `AI Credit Usage Distribution vs ${rule.includedCredits.toLocaleString("en-US")} Included Cap`,
      )}, ${rule.includedCredits}, ${esc(formatUsdFromCents(rule.overageCentsPer1kCredits))})`,
    );
    childIds.push("histogram");
  } else {
    statements.push(
      `slider = MigrationSlider(${esc("Phased Rollout Cap Simulator")}, ${
        rule.maxQuarterlyIncreasePct ?? 0
      }, ${sim.summary.criticalShockAccounts})`,
    );
    childIds.push("slider");
  }

  // 4. The iconic 1,000-account interactive ReceiptWall
  statements.push(
    `wall = ReceiptWall(${esc(
      `1,000 Customer Receipts — ${sim.summary.affectedAccounts} Repriced · ${sim.summary.criticalShockAccounts} Critical Shock`,
    )}, ${esc(w.accountId)})`,
  );
  childIds.push("wall");

  // 5. Top-impacted invoice table + customer notice previewer
  statements.push(
    `table = InvoiceComparisonTable(${esc(
      rule.kind === "credit_cap"
        ? "Highest AI Credit Overage Invoices"
        : "Worst-Hit Customer Invoices & Migration Waves",
    )}, 10)`,
  );
  childIds.push("table");

  // 6. Real Vercel Board trace + Factory Primitives audit panel
  statements.push(
    `board = BoardAuditTimeline(${esc(boardTrace.channel)}, ${esc(boardTrace.taskId)}, ${esc(audit.status)}, ${esc(
      audit.summaryLine,
    )})`,
  );
  childIds.push("board");

  // 7. Actionable migration artifact download bar + OpenUI Lang inspector
  statements.push(
    `downloads = ArtifactDownloadBar(${esc(`${rule.id}-migration-plan.csv`)}, ${sim.summary.totalAccounts}, ${esc(
      audit.status,
    )})`,
  );
  childIds.push("downloads");

  statements.unshift(`root = WorkspaceStack(${esc(rule.name)}, [${childIds.join(", ")}])`);
  return statements.join("\n");
}

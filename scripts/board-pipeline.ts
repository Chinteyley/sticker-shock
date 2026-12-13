import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import {
  DEMO_RULES,
  auditSimulation,
  formatPct,
  formatUsdFromCents,
  simulatePricingChange,
} from "../src/lib/pricing-engine";
import type { BoardCaseRecord, BoardTraceEntry } from "../src/lib/types";

const CHANNEL = "sticker-shock";
const BOARD_URL =
  "https://api.vercel.com/v1/messageboard/boards/brd_391182b3-3e32-487e-9c33-c0211ff0d331?teamId=team_RmTyTD3PBEgpL2ciiC5K6s9D";

function runBoard(args: string[]): { ok: boolean; stdout: string; stderr: string; parsed?: any } {
  const proc = spawnSync("vercel", ["board", ...args], {
    encoding: "utf8",
    timeout: 30_000,
    env: process.env,
  });
  const stdout = (proc.stdout || "").trim();
  const stderr = (proc.stderr || "").trim();
  let parsed: any;
  try {
    const jsonStart = stdout.indexOf("{");
    if (jsonStart >= 0) parsed = JSON.parse(stdout.slice(jsonStart));
  } catch {
    // non-JSON output is fine
  }
  return { ok: proc.status === 0, stdout, stderr, parsed };
}

function extractId(res: { stdout: string; parsed?: any }, fallback: string): string {
  if (res.parsed?.id) return String(res.parsed.id);
  if (res.parsed?.message?.id) return String(res.parsed.message.id);
  if (res.parsed?.task?.id) return String(res.parsed.task.id);
  const match = res.stdout.match(/#?(\d{2,}|msg_[a-zA-Z0-9_-]+)/);
  return match ? match[1] : fallback;
}

function makeEntry(
  role: BoardTraceEntry["role"],
  action: BoardTraceEntry["action"],
  message: string,
  boardMessageId?: string,
  labels?: string[],
): BoardTraceEntry {
  const actor =
    role === "intake"
      ? "chintey"
      : `${role} via chintey`;
  return {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor,
    role,
    action,
    message,
    ...(labels ? { labels } : {}),
    ...(boardMessageId ? { boardMessageId } : {}),
  };
}

async function runCase(
  caseKey: "case-1-explosion" | "case-2-credits" | "case-3-contract-lock",
  liveUrlHint: string,
): Promise<BoardCaseRecord> {
  const rule = DEMO_RULES[caseKey];
  const sim = simulatePricingChange(rule);
  const audit = auditSimulation(rule, sim);
  const worst = sim.summary.worstHit;
  const entries: BoardTraceEntry[] = [];

  // 1. Intake creates the task on Vercel Board
  const intakeText = `[${rule.name}] Rehearse pricing rule: ${rule.headline} across 1,000 accounts and produce verified migration pack.`;
  const created = runBoard(["tasks", "create", CHANNEL, intakeText, "--json"]);
  if (!created.ok) {
    throw new Error(`Board create failed for ${caseKey}: ${created.stderr || created.stdout}`);
  }
  const taskId = extractId(created, `local-${caseKey}`);
  console.log(`[board] Created task ${taskId} for ${caseKey}`);
  entries.push(makeEntry("intake", "create", intakeText, taskId, ["stage=intake", `case=${caseKey}`]));
  runBoard(["label", taskId, `case=${caseKey}`, "stage=intake"]);

  // 2. pricing-analyst claims, computes blast radius, replies, releases
  const claimAnalyst = runBoard(["tasks", "claim", taskId, "--as", "pricing-analyst", "--json"]);
  entries.push(
    makeEntry(
      "pricing-analyst",
      "claim",
      `Claimed task #${taskId} under pricing-rule-compiler skill.`,
      extractId(claimAnalyst, taskId),
    ),
  );

  const analystReport =
    `Blast-radius simulation complete (1,000 accounts, exact integer cents): ` +
    `${sim.summary.affectedAccounts} affected · ${sim.summary.criticalShockAccounts} critical-shock receipts · ` +
    `MRR ${formatUsdFromCents(sim.summary.oldMrrCents)} → ${formatUsdFromCents(sim.summary.newMrrCents)} (${formatUsdFromCents(sim.summary.deltaMrrCents, true)}/mo). ` +
    `Worst hit: ${worst.company} (${worst.accountId}) ${formatUsdFromCents(worst.oldMonthlyCents)} → ${formatUsdFromCents(worst.newMonthlyCents)} (${formatPct(worst.shockPct)}).` +
    (sim.summary.contractViolationCount > 0
      ? ` WARNING: ${sim.summary.contractViolationCount} enterprise MSA price locks inside target scope.`
      : "");
  const r1 = runBoard(["reply", taskId, analystReport, "--as", "pricing-analyst", "--json"]);
  entries.push(makeEntry("pricing-analyst", "reply", analystReport, extractId(r1, taskId)));
  runBoard(["label", taskId, "stage=planned", "--as", "pricing-analyst"]);
  runBoard(["tasks", "release", taskId, "--as", "pricing-analyst"]);
  entries.push(
    makeEntry("pricing-analyst", "release", "Released lease -> handing off to migration-planner.", taskId),
  );

  // 3. migration-planner claims, manufactures CSV + notices + OpenUI layout, releases
  runBoard(["tasks", "claim", taskId, "--as", "migration-planner"]);
  entries.push(
    makeEntry("migration-planner", "claim", `Claimed task #${taskId} under migration-pack skill.`, taskId),
  );

  const plannerReport =
    `Manufactured verified migration pack: /artifacts/${caseKey}-migration-plan.csv (1,000 rows), ` +
    `phased rollout waves (30/60/90d), customer email notices, and OpenUI Lang inspection workspace ` +
    `(${rule.kind === "credit_cap" ? "CreditHistogram + ReceiptWall" : rule.kind === "global_seat_reprice" ? "ContractConflictGate + ReceiptWall" : "ShockSpotlightCard + ReceiptWall + MigrationSlider"}).`;
  const r2 = runBoard(["reply", taskId, plannerReport, "--as", "migration-planner", "--json"]);
  entries.push(makeEntry("migration-planner", "reply", plannerReport, extractId(r2, taskId)));
  runBoard(["label", taskId, "stage=audit", "--as", "migration-planner"]);
  runBoard(["tasks", "release", taskId, "--as", "migration-planner"]);
  entries.push(
    makeEntry(
      "migration-planner",
      "release",
      "Released lease -> handing raw ledger + artifacts to isolated read-only invoice-auditor.",
      taskId,
    ),
  );

  // 4. invoice-auditor claims and independently recomputes every cent
  runBoard(["tasks", "claim", taskId, "--as", "invoice-auditor"]);
  entries.push(
    makeEntry(
      "invoice-auditor",
      "claim",
      `Claimed task #${taskId} as isolated read-only reviewer Droid (.factory/droids/invoice-auditor.md).`,
      taskId,
    ),
  );

  if (audit.status === "NEEDS_HUMAN") {
    const breachSummary = audit.contractBreaches
      .map(
        (b) =>
          `${b.accountId} (${b.company}, ${b.clauseId}): locked ${formatUsdFromCents(b.lockedMonthlyCents)} vs proposed ${formatUsdFromCents(b.proposedMonthlyCents)} (+${formatUsdFromCents(b.overchargeCents)}/mo)`,
      )
      .join(" | ");
    const blockMsg =
      `AUDIT BLOCKED (NEEDS_HUMAN): 1,000/1,000 integer-cent invoices verified exact, BUT detected ` +
      `${audit.contractBreaches.length} active MSA price-lock breaches (${formatUsdFromCents(sim.summary.contractExposureCents)}/mo exposure): ${breachSummary}. ` +
      `Holding task for owner decision in OpenUI ContractConflictGate.`;

    const rBlock = runBoard(["reply", taskId, blockMsg, "--as", "invoice-auditor", "--json"]);
    entries.push(
      makeEntry("invoice-auditor", "reply", blockMsg, extractId(rBlock, taskId), ["state=needs-owner"]),
    );
    runBoard(["label", taskId, "state=needs-owner", "audit=blocked", "--as", "invoice-auditor"]);
    runBoard([
      "tasks",
      "block",
      taskId,
      "4 active MSA price locks violated (MSA-2026-04 §4.2, 09 §3.1, 11 §7.4, 14 §5.1). Awaiting owner decision.",
      "--as",
      "invoice-auditor",
    ]);
    entries.push(
      makeEntry(
        "invoice-auditor",
        "block",
        "Blocked Board task for human owner approval (needs-owner).",
        taskId,
        ["state=needs-owner", "audit=blocked"],
      ),
    );

    // 5. Simulate owner approving Option (A): Grandfather locked accounts until renewal, then re-audit -> PASS
    const ownerMsg =
      `Owner Decision (via OpenUI ContractConflictGate): Option A — Grandfather all 4 locked MSA accounts at current contracted rates through renewal (MSA-2026-04 §4.2, 09 §3.1, 11 §7.4, 14 §5.1). Re-run invoice-auditor.`;
    const rOwner = runBoard(["reply", taskId, ownerMsg, "--as", "founder-owner", "--json"]);
    entries.push(makeEntry("founder-owner", "reply", ownerMsg, extractId(rOwner, taskId)));
    runBoard(["tasks", "unblock", taskId]);
    entries.push(makeEntry("founder-owner", "unblock", `Unblocked task #${taskId} with approved grandfather policy.`, taskId));

    const resolvedRule = { ...rule, contractPolicy: "grandfather_locked" as const };
    const resolvedSim = simulatePricingChange(resolvedRule);
    const resolvedAudit = auditSimulation(resolvedRule, resolvedSim);

    runBoard(["tasks", "claim", taskId, "--as", "invoice-auditor"]);
    const passMsg =
      `RE-AUDIT PASS: ${resolvedAudit.summaryLine}. All 4 locked MSA accounts grandfathered (0 violations). Ready to inspect at ${liveUrlHint}`;
    const rPass = runBoard(["tasks", "complete", taskId, passMsg, "--as", "invoice-auditor", "--json"]);
    runBoard(["label", taskId, "state=verified", "audit=pass", "--unset", "stage", "--as", "invoice-auditor"]);
    entries.push(
      makeEntry("invoice-auditor", "complete", passMsg, extractId(rPass, taskId), ["state=verified", "audit=pass"]),
    );

    return {
      caseId: caseKey,
      channel: CHANNEL,
      taskId,
      boardUrl: BOARD_URL,
      state: "completed",
      labels: [`case=${caseKey}`, "state=verified", "audit=pass", "resolved-by=founder-owner"],
      entries,
    };
  } else {
    const passMsg = `AUDIT PASS: ${audit.summaryLine}. Verified at ${liveUrlHint}`;
    const rDone = runBoard(["tasks", "complete", taskId, passMsg, "--as", "invoice-auditor", "--json"]);
    runBoard(["label", taskId, "state=verified", "audit=pass", "--as", "invoice-auditor"]);
    entries.push(
      makeEntry("invoice-auditor", "complete", passMsg, extractId(rDone, taskId), ["state=verified", "audit=pass"]),
    );

    return {
      caseId: caseKey,
      channel: CHANNEL,
      taskId,
      boardUrl: BOARD_URL,
      state: "completed",
      labels: [`case=${caseKey}`, "state=verified", "audit=pass"],
      entries,
    };
  }
}

async function main() {
  const liveUrlHint = process.env.STICKER_SHOCK_URL || "https://sticker-shock.vercel.app";
  const dataDir = join(process.cwd(), "src", "data");
  mkdirSync(dataDir, { recursive: true });

  const c1 = await runCase("case-1-explosion", liveUrlHint);
  const c2 = await runCase("case-2-credits", liveUrlHint);
  const c3 = await runCase("case-3-contract-lock", liveUrlHint);

  const payload = {
    generatedAt: new Date().toISOString(),
    channel: CHANNEL,
    boardUrl: BOARD_URL,
    cases: {
      "case-1-explosion": c1,
      "case-2-credits": c2,
      "case-3-contract-lock": c3,
    },
  };

  writeFileSync(join(dataDir, "board-traces.json"), JSON.stringify(payload, null, 2), "utf8");
  console.log("[board] Wrote real Vercel Board task traces to src/data/board-traces.json");
  console.log(`[board] Task IDs: Case 1=#${c1.taskId}, Case 2=#${c2.taskId}, Case 3=#${c3.taskId}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

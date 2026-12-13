import { mkdirSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import {
  DEMO_RULES,
  auditSimulation,
  formatPct,
  formatUsdFromCents,
  generateCustomerNotice,
  generateMigrationCsv,
  simulatePricingChange,
} from "../src/lib/pricing-engine";
import type { AuditorReport, PricingRule, SimulationResult } from "../src/lib/types";

interface FactoryCaseSnapshot {
  caseId: string;
  rule: PricingRule;
  summary: SimulationResult["summary"];
  audit: AuditorReport;
  csvPath: string;
  csvRowCount: number;
  sampleNotices: Array<{ accountId: string; company: string; subject: string; body: string }>;
  droidExecAudit?: {
    command: string;
    exitCode: number | null;
    output: string;
    executedAt: string;
  };
}

function runDroidIndependentAudit(caseId: string, summaryLine: string, worstCitation: string, breaches: string[]): FactoryCaseSnapshot["droidExecAudit"] {
  const prompt = [
    "You are acting as the isolated read-only invoice-auditor Droid (.factory/droids/invoice-auditor.md).",
    "Do NOT edit files or run tools. Verify this Pricing Migration Factory evidence packet and return ONE compact JSON object with keys: verdict (PASS|FAIL|NEEDS_HUMAN), checkedCitation, contractStatus, note.",
    `Case: ${caseId}`,
    `Engine Audit Summary: ${summaryLine}`,
    `Worst-Hit Receipt: ${worstCitation}`,
    `Contract Breaches: ${breaches.length > 0 ? breaches.join("; ") : "NONE (0 breaches)"}`,
  ].join("\n");

  const proc = spawnSync("droid", ["exec", prompt], {
    encoding: "utf8",
    timeout: 45_000,
    env: process.env,
  });

  const raw = (proc.stdout || proc.stderr || "").trim();
  return {
    command: `droid exec "<invoice-auditor verification packet for ${caseId}>"`,
    exitCode: proc.status,
    output: raw.slice(0, 1200),
    executedAt: new Date().toISOString(),
  };
}

async function main() {
  const root = process.cwd();
  const artifactsDir = join(root, "public", "artifacts");
  const dataDir = join(root, "src", "data");
  mkdirSync(artifactsDir, { recursive: true });
  mkdirSync(dataDir, { recursive: true });

  const casesToRun: Array<{ key: string; rule: PricingRule; runLiveDroid: boolean }> = [
    { key: "case-1-explosion", rule: DEMO_RULES["case-1-explosion"], runLiveDroid: true },
    { key: "case-2-credits", rule: DEMO_RULES["case-2-credits"], runLiveDroid: false },
    { key: "case-3-contract-lock", rule: DEMO_RULES["case-3-contract-lock"], runLiveDroid: true },
    {
      key: "case-3-resolved",
      rule: {
        ...DEMO_RULES["case-3-contract-lock"],
        id: "case-3-resolved",
        name: "Case 3 — Resolved (Grandfathered)",
        contractPolicy: "grandfather_locked",
      },
      runLiveDroid: false,
    },
  ];

  const snapshots: Record<string, FactoryCaseSnapshot> = {};

  for (const item of casesToRun) {
    const sim = simulatePricingChange(item.rule);
    const audit = auditSimulation(item.rule, sim);
    const csv = generateMigrationCsv(sim);
    const csvFile = `${item.key}-migration-plan.csv`;
    writeFileSync(join(artifactsDir, csvFile), csv, "utf8");

    const sampleNotices = sim.summary.topImpacted.slice(0, 3).map((d) => ({
      accountId: d.accountId,
      company: d.company,
      ...generateCustomerNotice(d, item.rule),
    }));

    const worst = sim.summary.worstHit;
    const worstCitation = `${worst.accountId} (${worst.company}): ${formatUsdFromCents(worst.oldMonthlyCents)} -> ${formatUsdFromCents(worst.newMonthlyCents)} (${formatPct(worst.shockPct)}, ${worst.seats} seats)`;
    const breachList = audit.contractBreaches.map(
      (b) => `${b.accountId} ${b.company} ${b.clauseId} (+${formatUsdFromCents(b.overchargeCents)}/mo over lock)`,
    );

    let droidExecAudit: FactoryCaseSnapshot["droidExecAudit"];
    if (item.runLiveDroid) {
      console.log(`[factory] Running live droid exec audit for ${item.key}...`);
      droidExecAudit = runDroidIndependentAudit(item.key, audit.summaryLine, worstCitation, breachList);
      console.log(`[factory] droid exec (${item.key}) exit=${droidExecAudit?.exitCode}`);
    }

    snapshots[item.key] = {
      caseId: item.key,
      rule: item.rule,
      summary: sim.summary,
      audit,
      csvPath: `/artifacts/${csvFile}`,
      csvRowCount: sim.deltas.length,
      sampleNotices,
      ...(droidExecAudit ? { droidExecAudit } : {}),
    };
  }

  writeFileSync(
    join(dataDir, "factory-runs.json"),
    JSON.stringify({ generatedAt: new Date().toISOString(), droidVersion: "1.33.0", cases: snapshots }, null, 2),
    "utf8",
  );
  console.log("[factory] Wrote src/data/factory-runs.json and public/artifacts/*.csv");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { describe, expect, test } from "bun:test";
import { getSyntheticAccounts } from "../accounts";
import {
  DEMO_RULES,
  auditSimulation,
  formatUsdFromCents,
  generateMigrationCsv,
  simulatePricingChange,
} from "../pricing-engine";

describe("Sticker Shock deterministic integer-cent pricing engine", () => {
  test("generates exactly 1,000 deterministic synthetic accounts with Acme Ops and 4 MSA locks", () => {
    const accounts = getSyntheticAccounts();
    expect(accounts.length).toBe(1000);

    const acme = accounts.find((a) => a.id === "acct-0042");
    expect(acme).toBeDefined();
    expect(acme?.company).toBe("Acme Ops");
    expect(acme?.seats).toBe(63);
    expect(acme?.currentMonthlyCents).toBe(2900);

    const locked = accounts.filter((a) => a.contract !== undefined);
    expect(locked.length).toBe(4);
    expect(locked.map((a) => a.contract?.clauseId)).toEqual([
      "MSA-2026-04 §4.2",
      "MSA-2026-09 §3.1",
      "MSA-2026-11 §7.4",
      "MSA-2026-14 §5.1",
    ]);
  });

  test("Case 1 (The Explosion): Acme Ops jumps $29 -> $1,827 (+6,200%) with exact audit PASS", () => {
    const sim = simulatePricingChange(DEMO_RULES["case-1-explosion"]);
    expect(sim.summary.worstHit.accountId).toBe("acct-0042");
    expect(sim.summary.worstHit.company).toBe("Acme Ops");
    expect(sim.summary.worstHit.oldMonthlyCents).toBe(2900);
    expect(sim.summary.worstHit.newMonthlyCents).toBe(182700);
    expect(sim.summary.worstHit.deltaCents).toBe(179800);
    expect(sim.summary.worstHit.shockPct).toBe(6200);
    expect(formatUsdFromCents(sim.summary.worstHit.newMonthlyCents)).toBe("$1,827");

    const audit = auditSimulation(DEMO_RULES["case-1-explosion"], sim);
    expect(audit.status).toBe("PASS");
    expect(audit.discrepancyCount).toBe(0);
    expect(audit.recomputedDeltaMrrCents).toBe(sim.summary.deltaMrrCents);
  });

  test("Case 2 (The Surprise): cutting AI credits 10,000 -> 2,000 generates exact overages & histogram", () => {
    const sim = simulatePricingChange(DEMO_RULES["case-2-credits"]);
    expect(sim.summary.affectedAccounts).toBeGreaterThan(200);
    expect(sim.summary.deltaMrrCents).toBeGreaterThan(0);
    expect(sim.summary.contractViolationCount).toBe(0);

    const bucketSum = sim.summary.creditHistogram.reduce((acc, b) => acc + b.accountCount, 0);
    expect(bucketSum).toBe(1000);

    const audit = auditSimulation(DEMO_RULES["case-2-credits"], sim);
    expect(audit.status).toBe("PASS");
    expect(audit.discrepancyCount).toBe(0);
  });

  test("Case 3 (The Intervention): detects all 4 MSA price locks -> NEEDS_HUMAN -> Grandfather resolves to PASS", () => {
    const blockedSim = simulatePricingChange(DEMO_RULES["case-3-contract-lock"]);
    expect(blockedSim.summary.contractViolationCount).toBe(4);
    expect(blockedSim.summary.contractExposureCents).toBeGreaterThan(0);

    const blockedAudit = auditSimulation(DEMO_RULES["case-3-contract-lock"], blockedSim);
    expect(blockedAudit.status).toBe("NEEDS_HUMAN");
    expect(blockedAudit.contractBreaches.length).toBe(4);

    // Owner clicks (A) Grandfather locked accounts until renewal
    const resolvedRule = {
      ...DEMO_RULES["case-3-contract-lock"],
      contractPolicy: "grandfather_locked" as const,
    };
    const resolvedSim = simulatePricingChange(resolvedRule);
    expect(resolvedSim.summary.contractViolationCount).toBe(0);

    const resolvedAudit = auditSimulation(resolvedRule, resolvedSim);
    expect(resolvedAudit.status).toBe("PASS");
    expect(resolvedAudit.contractBreaches.length).toBe(0);
    expect(resolvedAudit.discrepancyCount).toBe(0);
  });

  test("Migration CSV outputs header + 1,000 account rows", () => {
    const sim = simulatePricingChange(DEMO_RULES["case-1-explosion"]);
    const csv = generateMigrationCsv(sim);
    const lines = csv.split("\n");
    expect(lines.length).toBe(1001);
    expect(lines[0]).toContain("account_id,company,plan");
  });
});

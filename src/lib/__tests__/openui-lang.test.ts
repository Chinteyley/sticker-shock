import { describe, expect, test } from "bun:test";
import { createParser } from "@openuidev/react-lang";
import { DEMO_RULES, auditSimulation, simulatePricingChange } from "../pricing-engine";
import { buildOpenUILangProgram } from "../openui-lang";
import { stickerShockLibrary } from "../openui-library";
import boardTraces from "../../data/board-traces.json";
import type { BoardCaseRecord } from "../types";

describe("OpenUI Lang generation & parser contract", () => {
  const parser = createParser(stickerShockLibrary.toJSONSchema(), stickerShockLibrary.root);
  const traces = boardTraces.cases as Record<string, BoardCaseRecord>;

  test("Case 1 emits valid OpenUI Lang with 0 parse errors and includes MigrationSlider + ReceiptWall", () => {
    const rule = DEMO_RULES["case-1-explosion"];
    const sim = simulatePricingChange(rule);
    const audit = auditSimulation(rule, sim);
    const program = buildOpenUILangProgram(rule, sim, audit, traces["case-1-explosion"]);

    const parsed = parser.parse(program);
    expect(parsed.meta.errors).toEqual([]);
    expect(program).toContain("MigrationSlider(");
    expect(program).toContain("ReceiptWall(");
    expect(program).not.toContain("ContractConflictGate(");
  });

  test("Case 2 emits valid OpenUI Lang with CreditHistogram instead of MigrationSlider", () => {
    const rule = DEMO_RULES["case-2-credits"];
    const sim = simulatePricingChange(rule);
    const audit = auditSimulation(rule, sim);
    const program = buildOpenUILangProgram(rule, sim, audit, traces["case-2-credits"]);

    const parsed = parser.parse(program);
    expect(parsed.meta.errors).toEqual([]);
    expect(program).toContain("CreditHistogram(");
    expect(program).not.toContain("MigrationSlider(");
  });

  test("Case 3 emits ContractConflictGate when blocked, and removes it once owner grandfathers locked accounts", () => {
    const blockedRule = DEMO_RULES["case-3-contract-lock"];
    const blockedSim = simulatePricingChange(blockedRule);
    const blockedAudit = auditSimulation(blockedRule, blockedSim);
    const blockedProgram = buildOpenUILangProgram(
      blockedRule,
      blockedSim,
      blockedAudit,
      traces["case-3-contract-lock"],
    );

    const parsedBlocked = parser.parse(blockedProgram);
    expect(parsedBlocked.meta.errors).toEqual([]);
    expect(blockedProgram).toContain("ContractConflictGate(");

    const resolvedRule = { ...blockedRule, contractPolicy: "grandfather_locked" as const };
    const resolvedSim = simulatePricingChange(resolvedRule);
    const resolvedAudit = auditSimulation(resolvedRule, resolvedSim);
    const resolvedProgram = buildOpenUILangProgram(
      resolvedRule,
      resolvedSim,
      resolvedAudit,
      traces["case-3-contract-lock"],
    );

    const parsedResolved = parser.parse(resolvedProgram);
    expect(parsedResolved.meta.errors).toEqual([]);
    expect(resolvedProgram).not.toContain("ContractConflictGate(");
  });
});

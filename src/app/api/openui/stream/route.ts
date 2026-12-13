import { NextRequest } from "next/server";
import { DEMO_RULES, auditSimulation, simulatePricingChange } from "@/lib/pricing-engine";
import { buildOpenUILangProgram } from "@/lib/openui-lang";
import boardTraces from "@/data/board-traces.json";
import type { BoardCaseRecord, PricingRule } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: { rule?: PricingRule; caseId?: string } = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const caseKey = body.caseId || body.rule?.id || "case-1-explosion";
  const rule: PricingRule =
    body.rule ?? DEMO_RULES[caseKey] ?? DEMO_RULES["case-1-explosion"];

  const sim = simulatePricingChange(rule);
  const audit = auditSimulation(rule, sim);
  const tracesMap = boardTraces.cases as Record<string, BoardCaseRecord>;
  const trace = tracesMap[caseKey] ?? tracesMap["case-1-explosion"];

  const program = buildOpenUILangProgram(rule, sim, audit, trace);
  const lines = program.split("\n");
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      for (let i = 0; i < lines.length; i++) {
        const chunk = (i === 0 ? "" : "\n") + lines[i];
        controller.enqueue(encoder.encode(chunk));
        await new Promise((r) => setTimeout(r, 45));
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-OpenUI-Lang": "1.0",
    },
  });
}

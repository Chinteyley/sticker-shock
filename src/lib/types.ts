export type PlanTier = "starter_flat" | "growth_tier" | "pro_usage" | "enterprise_lock";

export type PricingRuleKind = "per_seat" | "credit_cap" | "global_seat_reprice";

export type ContractPolicy =
  | "apply_all"
  | "grandfather_locked"
  | "cap_25_amendment"
  | "owner_override";

export type RiskTier = "none" | "low" | "moderate" | "high" | "critical" | "contract_breach";

export interface ContractClause {
  clauseId: string;
  lockedMonthlyCents: number;
  renewalDate: string;
  summary: string;
  excerpt: string;
}

export interface Account {
  id: string;
  company: string;
  industry: string;
  plan: PlanTier;
  seats: number;
  monthlyCreditsUsed: number;
  currentMonthlyCents: number;
  tenureMonths: number;
  contract?: ContractClause;
}

export interface PricingRule {
  id: string;
  name: string;
  headline: string;
  description: string;
  kind: PricingRuleKind;
  targetPlans: PlanTier[];
  seatPriceCents: number;
  includedCredits: number;
  overageCentsPer1kCredits: number;
  maxQuarterlyIncreasePct: number | null;
  contractPolicy: ContractPolicy;
}

export interface AccountInvoiceDelta {
  accountId: string;
  company: string;
  plan: PlanTier;
  seats: number;
  monthlyCreditsUsed: number;
  oldMonthlyCents: number;
  newMonthlyCents: number;
  deltaCents: number;
  shockPct: number;
  riskTier: RiskTier;
  migrationWave: "Immediate" | "Wave 1 (30d)" | "Wave 2 (60d)" | "Wave 3 (90d)" | "Grandfathered" | "Blocked — Contract";
  contractClauseId: string | null;
  contractViolation: boolean;
  contractExcerpt: string | null;
  renewalDate: string | null;
  reason: string;
}

export interface CreditBucket {
  label: string;
  minCredits: number;
  maxCredits: number;
  accountCount: number;
  affectedCount: number;
  totalOverageCents: number;
}

export interface SimulationSummary {
  totalAccounts: number;
  affectedAccounts: number;
  unchangedAccounts: number;
  highShockAccounts: number;
  criticalShockAccounts: number;
  contractViolationCount: number;
  contractExposureCents: number;
  oldMrrCents: number;
  newMrrCents: number;
  deltaMrrCents: number;
  deltaArrCents: number;
  worstHit: AccountInvoiceDelta;
  topImpacted: AccountInvoiceDelta[];
  contractViolations: AccountInvoiceDelta[];
  creditHistogram: CreditBucket[];
}

export interface SimulationResult {
  rule: PricingRule;
  deltas: AccountInvoiceDelta[];
  summary: SimulationSummary;
}

export type AuditStatus = "PASS" | "FAIL" | "NEEDS_HUMAN";

export interface AuditCheck {
  id: string;
  label: string;
  status: "PASS" | "FAIL" | "BLOCKED";
  detail: string;
  citation: string;
}

export interface AuditorReport {
  auditorDroid: string;
  status: AuditStatus;
  verifiedAt: string;
  recomputedOldMrrCents: number;
  recomputedNewMrrCents: number;
  recomputedDeltaMrrCents: number;
  totalAccountsChecked: number;
  discrepancyCount: number;
  contractBreaches: {
    accountId: string;
    company: string;
    clauseId: string;
    renewalDate: string;
    lockedMonthlyCents: number;
    proposedMonthlyCents: number;
    overchargeCents: number;
    excerpt: string;
  }[];
  checks: AuditCheck[];
  summaryLine: string;
}

export interface BoardTraceEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: "intake" | "pricing-analyst" | "migration-planner" | "invoice-auditor" | "founder-owner";
  action: "create" | "claim" | "reply" | "label" | "release" | "block" | "unblock" | "complete";
  message: string;
  labels?: string[];
  boardMessageId?: string;
}

export interface BoardCaseRecord {
  caseId: string;
  channel: string;
  taskId: string;
  boardUrl: string;
  state: "open" | "blocked" | "completed";
  labels: string[];
  entries: BoardTraceEntry[];
}

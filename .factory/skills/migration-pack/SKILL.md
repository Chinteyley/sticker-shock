---
name: migration-pack
description: Manufacture a verified SaaS pricing migration pack (migration-plan.csv, phased wave schedule, personalized customer notices, and OpenUI Lang inspection layout) from a deterministic SimulationResult.
---

# Migration Pack Builder

Produce owner-ready billing migration artifacts for a rehearsed pricing change.

## Outputs
1. `migration-plan.csv`: 1,000 rows (`account_id,company,plan,seats,monthly_credits_used,old_monthly_usd,new_monthly_usd,delta_usd,shock_pct,risk_tier,migration_wave,contract_clause,reason`).
2. Phased rollout waves (`Immediate`, `Wave 1 (30d)`, `Wave 2 (60d)`, `Wave 3 (90d)`, `Grandfathered`, `Blocked — Contract`).
3. Personalized, honest customer notices for the top-impacted accounts citing exact seats/credits and dollar figures.
4. OpenUI Lang inspection layout tailored to the rule kind (`ReceiptWall` + `MigrationSlider` for per-seat, `CreditHistogram` for credit caps, `ContractConflictGate` for MSA price-lock conflicts).

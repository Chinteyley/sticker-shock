---
name: pricing-rule-compiler
description: Compile a plain-English SaaS pricing change proposal into a strict integer-cent PricingRule JSON spec and numbered acceptance checks without mutating customer billing state.
---

# Pricing Rule Compiler

Turn a founder's plain-English pricing proposal (for example: "switch Starter Flat $29/mo to $29/seat/mo" or "cut included monthly AI credits from 10,000 to 2,000") into a deterministic `PricingRule` JSON object.

## Rules
1. Represent every currency value in exact integer cents (`2900` for `$29.00`). Never emit floating-point dollars.
2. Identify `targetPlans` explicitly (`starter_flat`, `growth_tier`, `pro_usage`, `enterprise_lock`).
3. Always flag when `enterprise_lock` accounts fall inside `targetPlans` so the downstream `invoice-auditor` Droid checks MSA price-lock clauses before any migration pack can be marked ready.
4. Emit three numbered acceptance checks:
   - Check 1: Sum of all 1,000 old/new invoices matches aggregate MRR delta to the exact cent.
   - Check 2: Worst-hit customer receipt (`account_id`, old cents, new cents, `%` shock) is cited verbatim.
   - Check 3: Zero unapproved contractual price-lock violations remain (`0` breaches or explicit owner decision logged).

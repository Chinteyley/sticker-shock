# Sticker Shock

> *"We changed one line on our pricing page. Here's the customer who would wake up to a $1,827 invoice."*

An autonomous **Pricing Migration & Blast-Radius Software Factory** built solo by Chintey for **Sleigh the Backlog (Vercel × Factory × Orion)**.

## What It Does
Rehearses SaaS pricing changes across 1,000 accounts using exact integer-cent arithmetic, exposes extreme invoice shocks and enterprise MSA price-lock breaches before anyone gets billed, and manufactures a verified migration pack (`migration-plan.csv`, phased rollout schedule, personalized customer notices) inspected and approved in a streaming **OpenUI** Generative UI workspace.

## Architecture Split
- **Factory Primitives (`.factory/skills/` + `.factory/droids/`):**
  - `pricing-rule-compiler` and `migration-pack` skills
  - `pricing-analyst`, `migration-planner`, and an isolated read-only `invoice-auditor` Droid (`droid exec`) that independently recomputes all 1,000 integer-cent invoices and blocks on any contractual price-lock breach (`MSA-2026-04 §4.2`, `09 §3.1`, `11 §7.4`, `14 §5.1`).
- **Vercel (`Board` + Deployment + `next/og`):**
  - Live multi-agent coordination on **Vercel Board** (`#sticker-shock`): task intake → `pricing-analyst` claim/reply/release → `migration-planner` claim/reply/release → `invoice-auditor` claim/block (`needs-owner`) → `founder-owner` approval/unblock → verified completion.
  - Public signed-out Next.js deployment on Vercel with zero login wall.
- **OpenUI (`@openuidev/react-lang` + `@openuidev/react-ui`):**
  - Streaming Generative UI rendering a bespoke workspace per rule type (`ReceiptWall`, `ShockSpotlightCard`, `MigrationSlider`, `CreditHistogram`, `ContractConflictGate`, `InvoiceComparisonTable`, `BoardAuditTimeline`, `ArtifactDownloadBar`).

## Run Locally
```bash
bun install
bun test
bun run dev
```

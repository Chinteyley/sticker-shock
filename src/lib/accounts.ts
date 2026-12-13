import type { Account, PlanTier } from "./types";

const PREFIXES = [
  "Acme", "Northstar", "Meridian", "Kestrel", "Harborline", "Vanguard", "Cobalt", "Redwood",
  "Stratos", "Beacon", "Helios", "Cinder", "Atlas", "Ironwood", "Solstice", "Boreal",
  "Vertex", "Loomis", "Trellis", "Quarry", "Pinnacle", "Aether", "Canyon", "Driftwood",
  "Foundry", "Grove", "Horizon", "Indigo", "Juniper", "Keystone", "Lantern", "Monarch",
  "Nimbus", "Oakhaven", "Palisade", "Quartz", "Riverbend", "Summit", "Timber", "Upland",
];

const SUFFIXES = [
  "Ops", "Labs", "Systems", "Cloud", "Studio", "Freight", "Health", "Robotics",
  "Bio", "Data", "Works", "Analytics", "Commerce", "Logistics", "Security", "Networks",
  "Media", "Finance", "Supply", "Energy", "Design", "Motion", "Grid", "Forge",
  "Digital", "Flow", "Stack", "Pulse", "Scale", "Core", "Craft", "Ventures",
];

const INDUSTRIES = [
  "DevTools", "Logistics", "Healthcare", "Fintech", "Robotics", "E-commerce",
  "Climate", "Security", "Analytics", "Media", "Manufacturing", "Biotech",
];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ENTERPRISE_LOCKED_ACCOUNTS: Record<number, Account> = {
  41: {
    id: "acct-0042",
    company: "Acme Ops",
    industry: "Logistics",
    plan: "starter_flat",
    seats: 63,
    monthlyCreditsUsed: 4200,
    currentMonthlyCents: 2900,
    tenureMonths: 28,
  },
  107: {
    id: "acct-0108",
    company: "Northstar Health",
    industry: "Healthcare",
    plan: "enterprise_lock",
    seats: 48,
    monthlyCreditsUsed: 14800,
    currentMonthlyCents: 149000,
    tenureMonths: 34,
    contract: {
      clauseId: "MSA-2026-04 §4.2",
      lockedMonthlyCents: 149000,
      renewalDate: "2027-10-31",
      summary: "Fixed monthly platform fee locked at $1,490/mo through Oct 31, 2027.",
      excerpt:
        "Section 4.2 (Price Protection): Vendor shall not convert Customer to per-seat billing or increase the $1,490.00 monthly fee prior to the Initial Term expiration on October 31, 2027.",
    },
  },
  218: {
    id: "acct-0219",
    company: "Meridian Freight",
    industry: "Logistics",
    plan: "enterprise_lock",
    seats: 36,
    monthlyCreditsUsed: 11200,
    currentMonthlyCents: 119000,
    tenureMonths: 22,
    contract: {
      clauseId: "MSA-2026-09 §3.1",
      lockedMonthlyCents: 119000,
      renewalDate: "2027-08-15",
      summary: "Per-seat repricing prohibited prior to Aug 15, 2027 renewal.",
      excerpt:
        "Section 3.1 (Fee Schedule): Monthly fees remain fixed at $1,190.00 until August 15, 2027; any subsequent renewal adjustment is capped at 10%.",
    },
  },
  411: {
    id: "acct-0412",
    company: "Kestrel Robotics",
    industry: "Robotics",
    plan: "enterprise_lock",
    seats: 54,
    monthlyCreditsUsed: 19400,
    currentMonthlyCents: 175000,
    tenureMonths: 19,
    contract: {
      clauseId: "MSA-2026-11 §7.4",
      lockedMonthlyCents: 175000,
      renewalDate: "2027-12-31",
      summary: "24-month fixed fee guarantee of $1,750/mo ending Dec 31, 2027.",
      excerpt:
        "Section 7.4 (Multi-Year Lock): Pricing is guaranteed at $1,750.00/month across unlimited workspace seats through December 31, 2027.",
    },
  },
  776: {
    id: "acct-0777",
    company: "Harborline Bio",
    industry: "Biotech",
    plan: "enterprise_lock",
    seats: 29,
    monthlyCreditsUsed: 8900,
    currentMonthlyCents: 99000,
    tenureMonths: 26,
    contract: {
      clauseId: "MSA-2026-14 §5.1",
      lockedMonthlyCents: 99000,
      renewalDate: "2027-09-30",
      summary: "Base monthly rate locked at $990/mo through Sep 30, 2027.",
      excerpt:
        "Section 5.1 (Rate Lock): Customer base subscription fee is locked at $990.00 per calendar month until September 30, 2027.",
    },
  },
};

let cachedAccounts: Account[] | null = null;

export function getSyntheticAccounts(): Account[] {
  if (cachedAccounts) return cachedAccounts;

  const rand = mulberry32(20261213);
  const accounts: Account[] = [];

  for (let i = 0; i < 1000; i++) {
    const preset = ENTERPRISE_LOCKED_ACCOUNTS[i];
    if (preset) {
      accounts.push(preset);
      continue;
    }

    const id = `acct-${String(i + 1).padStart(4, "0")}`;
    const prefix = PREFIXES[(i * 7 + Math.floor(rand() * PREFIXES.length)) % PREFIXES.length];
    const suffix = SUFFIXES[(i * 11 + Math.floor(rand() * SUFFIXES.length)) % SUFFIXES.length];
    const tag = i >= 160 ? ` #${String((i % 89) + 10)}` : "";
    const company = `${prefix} ${suffix}${tag}`;
    const industry = INDUSTRIES[i % INDUSTRIES.length];

    const tierRoll = rand();
    let plan: PlanTier;
    let seats: number;
    let monthlyCreditsUsed: number;
    let currentMonthlyCents: number;

    if (tierRoll < 0.52) {
      plan = "starter_flat";
      // Most starter accounts are 1-3 seats; a realistic tail of shared-login teams have 6-46 seats
      const seatRoll = rand();
      if (seatRoll < 0.62) {
        seats = 1 + Math.floor(rand() * 2); // 1-2 seats
      } else if (seatRoll < 0.84) {
        seats = 3 + Math.floor(rand() * 6); // 3-8 seats
      } else if (seatRoll < 0.95) {
        seats = 9 + Math.floor(rand() * 16); // 9-24 seats
      } else {
        seats = 25 + Math.floor(rand() * 26); // 25-50 seats (big shock cluster!)
      }
      monthlyCreditsUsed = 200 + Math.floor(rand() * 3400);
      currentMonthlyCents = 2900; // $29/mo flat
    } else if (tierRoll < 0.86) {
      plan = "growth_tier";
      seats = 3 + Math.floor(rand() * 18);
      // Mix of light and heavy AI credit users (up to 26,000/mo)
      const creditRoll = rand();
      if (creditRoll < 0.45) {
        monthlyCreditsUsed = 600 + Math.floor(rand() * 1400);
      } else if (creditRoll < 0.82) {
        monthlyCreditsUsed = 2100 + Math.floor(rand() * 6500);
      } else {
        monthlyCreditsUsed = 8800 + Math.floor(rand() * 17200);
      }
      currentMonthlyCents = 9900; // $99/mo
    } else {
      plan = "pro_usage";
      seats = 2 + Math.floor(rand() * 14);
      const creditRoll = rand();
      monthlyCreditsUsed =
        creditRoll < 0.5
          ? 1200 + Math.floor(rand() * 3800)
          : 5000 + Math.floor(rand() * 16000);
      currentMonthlyCents = 19900; // $199/mo
    }

    const tenureMonths = 1 + Math.floor(rand() * 36);

    accounts.push({
      id,
      company,
      industry,
      plan,
      seats,
      monthlyCreditsUsed,
      currentMonthlyCents,
      tenureMonths,
    });
  }

  cachedAccounts = accounts;
  return accounts;
}

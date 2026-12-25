import type { AdminClient } from "../shared/types";

export interface AdminInsightsResult {
  total: number;
  paid: number;
  locked: number;
  expired: number;
  expiringSoon: number;
  newThisWeek: number;
  payingRatio: number;
  revenuePotential: number;
  retentionRisk: number;
  topSector: { name: string; count: number } | null;
  sectorCounts: Record<string, number>;
  diagnosedIssues: string[];
  nextSteps: string[];
  aiUpgrades: string[];
}

export function computeAdminInsights(clients: AdminClient[]): AdminInsightsResult {
  const total = clients.length;
  const paid = clients.filter((c) => c.paid).length;
  const locked = clients.filter((c) => !c.paid).length;
  const expired = clients.filter((c) => c.paid && c.expiresAt && new Date(c.expiresAt) < new Date()).length;
  const expiringSoon = clients.filter((c) => c.paid && c.expiresAt && new Date(c.expiresAt) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) && new Date(c.expiresAt) >= new Date()).length;
  const newThisWeek = clients.filter((c) => new Date(c.createdAt) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length;

  const sectorCounts: Record<string, number> = {};
  for (const c of clients) {
    const s = c.sector || "Other";
    sectorCounts[s] = (sectorCounts[s] || 0) + 1;
  }
  const topSector = Object.entries(sectorCounts).sort((a, b) => b[1] - a[1])[0];

  const revenuePotential = locked * 497;
  const retentionRisk = expired + expiringSoon;
  const payingRatio = total > 0 ? Math.round((paid / total) * 100) : 0;

  const diagnosedIssues: string[] = [];
  if (locked > 0) diagnosedIssues.push(`${locked} businesses are locked and have not paid. Offer a free 15-min call to show them what the analysis reveals.`);
  if (expired > 0) diagnosedIssues.push(`${expired} memberships have expired. Send renewal reminders.`);
  if (expiringSoon > 0) diagnosedIssues.push(`${expiringSoon} memberships expire within 7 days. Send renewal reminders now.`);
  if (payingRatio < 50) diagnosedIssues.push(`Paying ratio is only ${payingRatio}%. Focus on converting locked businesses.`);

  const nextSteps = [
    `Convert ${locked} locked businesses to paid — offer a free 15-min call to show them what the analysis reveals.`,
    `Renew ${expiringSoon} expiring memberships before they lapse — send a reminder 3 days before expiry.`,
    "Add a real-time web search API key (Brave or Serper) to make market research 10x more powerful.",
    "Upgrade AI models as new ones release — keep the platform ahead of competitors.",
    "Build a referral program: give existing clients a discount for bringing new businesses.",
  ];

  const aiUpgrades = [
    "Multi-agent orchestration is live — 6 specialized agents (discovery, financial, market, strategy, validation, orchestrator).",
    "Web search integration added — searches for current industry data when API keys are configured.",
    "Next: add streaming AI responses for faster chat experience.",
    "Next: add voice-based stakeholder interviews using speech-to-text.",
    "Next: add automated weekly profit reports emailed to clients.",
  ];

  return {
    total,
    paid,
    locked,
    expired,
    expiringSoon,
    newThisWeek,
    payingRatio,
    revenuePotential,
    retentionRisk,
    topSector: topSector ? { name: topSector[0], count: topSector[1] } : null,
    sectorCounts,
    diagnosedIssues,
    nextSteps,
    aiUpgrades,
  };
}

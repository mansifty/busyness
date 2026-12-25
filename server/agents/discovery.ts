import type {
  BusinessInput,
  Metrics,
  StakeholderAlignment,
  SupportItem,
} from "../../shared/types";
import { formatMoney, formatPct } from "../../shared/calc";

/**
 * Discovery Agent
 *
 * Responsible for stakeholder elicitation, business profile understanding,
 * requirements management, and stakeholder alignment.
 *
 * BABOK knowledge areas covered:
 * - Business Analysis Planning and Monitoring
 * - Elicitation and Collaboration
 * - Requirements Life Cycle Management
 */

function splitItems(raw: string | undefined, max = 6): string[] {
  if (!raw) return [];
  const text = String(raw).trim();
  if (!text) return [];
  const byLine = text.split(/[\n;|]+/).map((s) => s.trim()).filter(Boolean);
  const parts = byLine.length > 1 ? byLine : text.split(/,(?![^()]*\))/).map((s) => s.trim()).filter(Boolean);
  return parts.slice(0, max).map((s) => s.slice(0, 220));
}

export function buildStakeholderAlignment(
  input: BusinessInput,
  m: Metrics,
  marketProof: string,
): StakeholderAlignment {
  const sh: Partial<BusinessInput["stakeholder"]> = input.stakeholder ?? {};
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const primary = (sh.primaryStakeholder || "").trim() || "Primary stakeholder not named";
  const mission = (sh.mission || "").trim();
  const goals = splitItems(sh.goals);
  const requirements = splitItems(sh.requirements);
  const constraints = splitItems(sh.constraints);
  const successMetrics = splitItems(sh.successMetrics);
  const supportNeeds = splitItems(sh.supportNeeds);
  const lossProducts = m.products.filter((p) => p.netProfit < -0.005);
  const worst = [...m.products].sort((a, b) => a.netProfit - b.netProfit)[0];
  const profitProof = `Net profit after tax ${money(m.netProfit)} a month (${formatPct(m.netMarginPct)} margin); free cash flow ${money(m.freeCashFlow)}; cash runway ${m.cashRunwayLabel}.`;

  const supportPlan: SupportItem[] = [];
  for (const requirement of requirements.slice(0, 3)) {
    supportPlan.push({
      need: requirement,
      support: `Covered in this review: ${lossProducts.length > 0 ? `fix the ${money(Math.abs(lossProducts.reduce((s, p) => s + p.netProfit, 0)))} monthly product leak (start with ${worst?.name ?? "the weakest product"})` : "protect the profit engine and protect margin"}, align marketing to payback, and track it on a weekly scorecard.`,
      proof: profitProof,
      owner: primary,
    });
  }
  for (const goal of goals.slice(0, 2)) {
    if (supportPlan.length >= 4) break;
    supportPlan.push({
      need: `Goal: ${goal}`,
      support: `Translate this goal into a 30-day action plan with one owner, one metric, and a 14-day review. Market context: ${marketProof}`,
      proof: `${profitProof} ${marketProof}`,
      owner: primary,
    });
  }
  for (const need of supportNeeds.slice(0, 2)) {
    if (supportPlan.length >= 5) break;
    supportPlan.push({
      need,
      support: "Included as analyst support in this review: diagnosis, market comparison, boardroom talk track, and follow-up scorecard.",
      proof: `${profitProof} ${marketProof}`,
      owner: primary,
    });
  }
  if (supportPlan.length === 0) {
    supportPlan.push(
      {
        need: "Profit and cash control",
        support: "Weekly profit scorecard with revenue, gross margin, EBITDA, net profit, free cash flow, break-even, CAC, and DSCR.",
        proof: profitProof,
        owner: primary,
      },
      {
        need: "Market and competitor comparison",
        support: "Compare this business with cited sector benchmark ranges and any public competitor pages you provided.",
        proof: marketProof,
        owner: "Analyst",
      },
      {
        need: "Leadership decision support",
        support: "Boardroom Mode gives the opening line, leader-by-leader asks, what to acquire, and a 14-day close.",
        proof: `Break-even revenue is ${m.breakEvenRevenue === null ? "not reachable at current margin" : money(m.breakEvenRevenue)}; cash covers ${m.cashRunwayLabel}.`,
        owner: primary,
      },
    );
  }

  const missing: string[] = [];
  if (!mission) missing.push("mission");
  if (goals.length === 0) missing.push("goals");
  if (requirements.length === 0) missing.push("requirements");
  const summary = [
    mission
      ? `${primary}'s stated mission: "${mission}".`
      : `${primary} did not state a mission. Add one so the recommendations can follow the stakeholder's own words.`,
    goals.length > 0 ? `Goals: ${goals.join("; ")}.` : "",
    requirements.length > 0 ? `Requirements: ${requirements.join("; ")}.` : "",
    constraints.length > 0 ? `Constraints to respect: ${constraints.join("; ")}.` : "",
    successMetrics.length > 0 ? `Success measures: ${successMetrics.join("; ")}.` : "",
    missing.length > 0 ? `Missing stakeholder input: ${missing.join(", ")}. The report flags these gaps instead of guessing.` : "All key stakeholder inputs are present.",
    `This review is built as analyst support for ${primary}: diagnose the profit leak, show the market gap with sources, and give the exact words and actions to use in the room.`,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    primaryStakeholder: primary,
    mission,
    goals,
    requirements,
    constraints,
    successMetrics,
    supportPlan,
    summary,
  };
}

export { splitItems };

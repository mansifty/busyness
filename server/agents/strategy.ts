import type {
  BusinessInput,
  Metrics,
  ActionStep,
  ExecutiveBrief,
  MarketingPlan,
  ProductVerdict,
  StakeholderAlignment,
  MarketResearch,
} from "../../shared/types";
import { formatMoney, formatPct, formatMultiple } from "../../shared/calc";
import { PLAYBOOKS } from "../playbooks";
import { splitItems } from "./discovery";

/**
 * Strategy Agent
 *
 * Responsible for strategic analysis, action planning, executive briefs,
 * marketing plans, and recommendations.
 *
 * BABOK techniques: SWOT analysis, PESTLE analysis, Strategy analysis,
 * Decision analysis, Gap analysis, Process improvement.
 */

export function buildActionPlan(
  input: BusinessInput,
  m: Metrics,
  worstProduct: { name: string; netProfit: number; action: string } | null,
  heroProduct: { name: string; netProfit: number; grossMarginPct: number } | null,
  hasLoss: boolean,
  budgetRecommendation: string,
  playbook: (typeof PLAYBOOKS)[keyof typeof PLAYBOOKS],
): ActionStep[] {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const actionPlan: ActionStep[] = [];

  if (hasLoss && worstProduct) {
    actionPlan.push({
      horizon: "Today",
      title: `Reprice or pause ${worstProduct.name}`,
      detail: worstProduct.action,
      expectedImpact: `Stops up to ${money(Math.abs(worstProduct.netProfit))} of monthly loss at current volume. Estimate; confirm with the owner.`,
    });
  } else if (heroProduct) {
    actionPlan.push({
      horizon: "Today",
      title: `Protect ${heroProduct.name} and lead with it`,
      detail: `${heroProduct.name} earns ${money(heroProduct.netProfit)} a month after all allocated costs (${formatPct(heroProduct.grossMarginPct)} fully loaded margin). Make it the center of the next offer and campaign.`,
      expectedImpact: "No added spend. Keeps the strongest profit engine in front of buyers.",
    });
  }

  actionPlan.push({
    horizon: "Today",
    title: "Replace vanity numbers with the right scorecard",
    detail: `Track revenue, gross margin, EBITDA, net profit, free cash flow, break-even revenue, CAC, and DSCR weekly. Today net profit is ${money(m.netProfit)} and free cash flow is ${money(m.freeCashFlow)}.`,
    expectedImpact: "One source of truth for decisions. Prevents growth that hides a loss.",
  });

  actionPlan.push({
    horizon: "This week",
    title: "Run the customer truth check",
    detail: playbook.retentionAction,
    expectedImpact: "Finds the real reason customers buy or leave. Low cost, fast learning.",
  });

  actionPlan.push({
    horizon: "This week",
    title: hasLoss && worstProduct ? `Close the unit economics gap on ${worstProduct.name}` : `Test a price or bundle on ${heroProduct?.name ?? "the hero product"}`,
    detail: hasLoss && worstProduct ? worstProduct.action : `${heroProduct?.name ?? "The hero product"} has a ${formatPct(heroProduct?.grossMarginPct ?? 0)} gross margin. Test a small price or bundle change with a clear measure before adding traffic.`,
    expectedImpact: hasLoss && worstProduct ? `Up to ${money(Math.abs(worstProduct.netProfit))} a month recovered at current volume. Estimate.` : "A small margin gain compounds without new customers.",
  });

  actionPlan.push({
    horizon: "This month",
    title: "Rebalance marketing around profit, not clicks",
    detail: budgetRecommendation,
    expectedImpact: `Cuts wasted spend and measures payback within 14–30 days. Marketing share of revenue today is ${formatPct(m.marketing.pctOfRevenue)}.`,
  });

  actionPlan.push({
    horizon: "Next 90 days",
    title: `Acquire the missing capability: ${playbook.acquireCapability.item}`,
    detail: `${playbook.acquireCapability.why} Owner: ${playbook.acquireCapability.owner}. Review profit, cash, and CAC every two weeks.`,
    expectedImpact: "Turns the fix into a repeatable growth system instead of a one-off month.",
  });

  return actionPlan;
}

export function buildExecutiveBrief(
  input: BusinessInput,
  m: Metrics,
  report: {
    executiveSummary: string;
    actionPlan: ActionStep[];
    marketingPlan: MarketingPlan;
  },
  worstProduct: { name: string; netProfit: number } | null,
  heroProduct: { name: string; netProfit: number } | null,
  hasLoss: boolean,
  lossCount: number,
  totalLeak: number,
  beShort: string,
  marketingTalk: string,
  channels: MarketingPlan["channels"],
  playbook: (typeof PLAYBOOKS)[keyof typeof PLAYBOOKS] = PLAYBOOKS.Other,
): ExecutiveBrief {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const mk = m.marketing;

  const brief: ExecutiveBrief = {
    openingLine:
      m.netProfit >= 0
        ? `I reviewed ${input.businessName}'s numbers. You are making ${money(m.netProfit)} a month after tax, a ${formatPct(m.netMarginPct)} net margin. The opportunity is to protect ${heroProduct?.name ?? "the hero product"} and move marketing behind what already pays back.`
        : `I reviewed ${input.businessName}'s numbers. You are turning over ${money(m.totalRevenue)} a month, but you are ${money(Math.abs(m.netProfit))} short after tax. The biggest leak is ${worstProduct?.name ?? "unknown"}, and we can fix it within 30 days.`,
    meetingGoal: `Leave with approval to ${hasLoss ? `reprice or pause ${worstProduct?.name ?? "the loss product"}, ` : ""}rebalance marketing behind ${heroProduct?.name ?? "the hero product"}, name one owner per action, and set a 14-day review.`,
    stakeholders: [
      {
        role: "CEO / Founder",
        caresAbout: "Profit, cash, and the next 90 days.",
        headline: `${money(m.netProfit)} monthly net profit at a ${formatPct(m.netMarginPct)} net margin.`,
        talkTrack:
          lossCount > 0
            ? `You have ${lossCount} product${lossCount > 1 ? "s" : ""} losing ${money(totalLeak)} a month after all allocated costs, while ${heroProduct?.name ?? "the hero product"} carries the profit. I am not asking for more revenue first. I am asking for a 30-day margin fix on ${worstProduct?.name ?? "the loss product"} and a weekly scorecard.`
            : `You are profitable, with ${formatPct(m.profitableRevenueSharePct)} of revenue coming from profitable products. The risk is concentration: ${heroProduct?.name ?? "the hero product"} is ${formatPct((heroProduct?.netProfit ?? 0) / Math.max(1, m.products.filter((p) => p.netProfit > 0).reduce((sum, p) => sum + p.netProfit, 0)) * 100)} of product profit. I want to protect it and build a second engine.`,
        askThemToApprove: `Approve the 30-day profit plan${hasLoss ? ` for ${worstProduct?.name ?? "the loss product"}` : ""} and name one owner for pricing.`,
      },
      {
        role: "CFO / Finance lead",
        caresAbout: "Cash, break-even, debt cover, and reliable numbers.",
        headline: `${beShort} Free cash flow is ${money(m.freeCashFlow)}; cash covers ${m.cashRunwayLabel}.`,
        talkTrack: `${beShort} Cash is ${money(m.cashBalance)}, debt is ${money(m.loanBalance)}, and free cash flow after debt principal is ${money(m.freeCashFlow)}.${m.debtServiceCoverage !== null ? ` Loan repayment cover (DSCR) is ${formatMultiple(m.debtServiceCoverage)}.` : ""} Before adding fixed cost, fix the product mix and review net profit and cash weekly.`,
        askThemToApprove:
          mk.spend > 0
            ? `Approve a weekly cash and profit review, and ring-fence no new budget until MER is above 3x or CAC pays back on the first order.`
            : `Approve a weekly cash and profit review and a capped test budget funded from recovered margin, not new debt.`,
      },
      {
        role: "CMO / Marketing lead",
        caresAbout: "Cost per customer, payback, conversion, and repeat revenue.",
        headline: mk.cac !== null ? `CAC is ${money(mk.cac)}; MER is ${formatMultiple(mk.mer)}.` : `Marketing returns ${formatMultiple(mk.mer)} in revenue per unit of spend; CAC is not measured yet.`,
        talkTrack: marketingTalk,
        askThemToApprove:
          mk.spend > 0
            ? `Approve a 14-day budget shift behind ${heroProduct?.name ?? "the hero product"} and retention. Cap tests at ${money(mk.spend * 0.1)} and judge on CAC and gross profit.`
            : `Approve a small capped 14-day test and campaign tracking. Judge it on cost per new customer and gross profit.`,
      },
      {
        role: "COO / Head of Sales",
        caresAbout: "Conversion, delivery, follow-up, and customer retention.",
        headline: hasLoss
          ? `${worstProduct?.name ?? "A product"} loses ${money(Math.abs(worstProduct?.netProfit ?? 0))} a month; ${lossCount} product${lossCount > 1 ? "s need" : " needs"} a fix.`
          : "All active products are profitable. The next gain is conversion and repeat sales.",
        talkTrack: playbook.retentionAction,
        askThemToApprove: hasLoss
          ? `Approve pausing or repackaging ${worstProduct?.name ?? "the loss product"}, and fix the top customer objection within 14 days.`
          : `Approve a 14-day conversion and follow-up sprint with one measurable target.`,
      },
    ],
    questionsToAsk: [
      "Which of these numbers looks wrong to you, and what should we correct before we decide?",
      "Which product or customer is strategic even if it loses money today?",
      "What profit and revenue do you need in the next 90 days?",
      "What can you afford to spend to win a customer, and how long can you wait to earn it back?",
      "Who owns pricing, marketing, and follow-up after this meeting?",
      "What happened last month that these numbers do not show?",
    ],
    whatToAcquire: [
      {
        item: hasLoss ? `Margin fix: reprice, repackage, or pause ${worstProduct?.name ?? "the loss product"}` : `Growth focus: put ${heroProduct?.name ?? "the hero product"} at the center of the offer`,
        why: hasLoss
          ? `${worstProduct?.name ?? "The loss product"} loses ${money(Math.abs(worstProduct?.netProfit ?? 0))} a month after full costs. Fixing it is worth more than a new campaign.`
          : `${heroProduct?.name ?? "The hero product"} earns ${money(heroProduct?.netProfit ?? 0)} a month after full costs. Focus protects the profit engine.`,
        budget: hasLoss ? `No new spend. Recovers up to ${money(Math.abs(worstProduct?.netProfit ?? 0))} a month at current volume (estimate).` : "No new spend. Move existing marketing behind it.",
        owner: "CEO / Founder",
      },
      {
        item: "A one-page weekly profit scorecard",
        why: "Net profit, gross margin, free cash flow, break-even, CAC, and DSCR in one view.",
        budget: "Within existing tools; 2–3 hours a week.",
        owner: "Finance lead",
      },
      {
        item: `A repeat-revenue engine: ${channels[1]?.name ?? "email and WhatsApp follow-up"}`,
        why: channels[1]?.why ?? "Repeat customers pay back acquisition cost.",
        budget: mk.spend > 0 ? `Reallocate up to 10% of marketing spend (${money(mk.spend * 0.1)}) for a 14-day test.` : "Start with a small capped test you can afford, funded from recovered margin.",
        owner: "Marketing lead",
      },
      {
        item: playbook.acquireCapability.item,
        why: playbook.acquireCapability.why,
        budget: hasLoss ? `Fund from the first ${money(Math.abs(worstProduct?.netProfit ?? 0))} of recovered monthly leak, or from the 10% test budget.` : mk.spend > 0 ? `Fund from the 10% test budget (${money(mk.spend * 0.1)}). Do not add fixed cost until the test pays back.` : "Use recovered margin first. No new fixed cost until the first test pays back.",
        owner: playbook.acquireCapability.owner,
      },
    ],
    proposalOutline: [
      `Situation: ${money(m.totalRevenue)} revenue, ${money(m.netProfit)} net profit after tax (${formatPct(m.netMarginPct)} net margin), ${m.products.filter((p) => !(p.unitsSold === 0 && p.revenue === 0)).length || m.products.length} active offers.`,
      lossCount > 0 ? `Finding: ${lossCount} product${lossCount > 1 ? "s lose" : " loses"} ${money(totalLeak)} a month after all allocated costs. ${worstProduct?.name ?? "Unknown"} is the biggest leak.` : `Finding: every active product is profitable after all allocated costs. ${heroProduct?.name ?? "Unknown"} is the biggest profit engine.`,
      `Opportunity: ${hasLoss ? `recover up to ${money(totalLeak)} a month at current volume by fixing the loss products (estimate)` : `protect the ${formatPct(m.grossMarginPct)} gross margin and scale ${heroProduct?.name ?? "the hero product"}`}. ${beShort}`,
      `Plan: ${report.actionPlan.slice(0, 3).map((a) => a.title).join("; ")}.`,
      `Ask: approve the 30-day plan, one owner per action, and a 14-day review with the profit scorecard.`,
    ],
    closeLine: "I will bring this scorecard back in 14 days. If the numbers move, we scale. If they do not, we change the plan.",
  };

  // Adapt the leadership brief to the named stakeholder and their stated goals.
  const sh: Partial<BusinessInput["stakeholder"]> = input.stakeholder ?? {};
  if (sh.primaryStakeholder?.trim()) {
    const primary = sh.primaryStakeholder.trim().slice(0, 100);
    brief.stakeholders[0].role = primary;
    brief.meetingGoal = `This brief follows ${primary}'s mission and goals. ${brief.meetingGoal}`;
  }
  const goalItems = splitItems(sh.goals);
  const requirementItems = splitItems(sh.requirements);
  if (sh.mission?.trim()) {
    brief.openingLine = `${brief.openingLine} Your stated mission is: "${sh.mission.trim().slice(0, 180)}".`;
  }
  if (goalItems.length > 0 || requirementItems.length > 0) {
    const focus = [...goalItems, ...requirementItems].slice(0, 2).join("; ");
    brief.stakeholders[0].talkTrack = `${brief.stakeholders[0].talkTrack} Focus for this stakeholder: ${focus}.`;
  }

  return brief;
}

export function buildMarketingPlan(
  input: BusinessInput,
  m: Metrics,
  heroProduct: { name: string; netProfit: number } | null,
  worstProduct: { name: string; netProfit: number } | null,
  hasLoss: boolean,
  playbook: (typeof PLAYBOOKS)[keyof typeof PLAYBOOKS],
  budgetRecommendation: string,
): MarketingPlan {
  const c = input.currency;
  const money = (n: number) => formatMoney(n, c);
  const mk = m.marketing;
  const shares = [45, 25, 20, 10];
  const channels = playbook.channels.map((ch, i) => ({
    name: ch.name,
    why: ch.why,
    budgetSharePct: shares[i] ?? 10,
    firstAction: ch.firstAction,
  }));

  const campaigns = [
    {
      name: `${heroProduct?.name ?? "Hero product"}: one clear promise`,
      audience: `Warm visitors and past buyers of ${heroProduct?.name ?? "the hero product"}`,
      message: `Lead with the result ${heroProduct?.name ?? "the hero product"} delivers, show proof, and make the first purchase easy.`,
      metric: "Cost per new customer and gross profit after delivery",
    },
    playbook.campaigns[1] ?? playbook.campaigns[0],
    hasLoss
      ? {
          name: `Rescue ${worstProduct?.name ?? "the loss product"}`,
          audience: `Existing buyers of ${worstProduct?.name ?? "the loss product"}`,
          message: "Move them to a higher-margin version or a bundle with the hero product. Do not buy more traffic for a loss-making offer.",
          metric: "Fully loaded profit per product after the change",
        }
      : playbook.campaigns[2] ?? playbook.campaigns[0],
  ];

  return {
    positioning: `${playbook.positioning} Lead with ${heroProduct?.name ?? "the hero product"}, which earns ${money(heroProduct?.netProfit ?? 0)} a month after all allocated costs.`,
    budgetRecommendation,
    channels,
    campaigns,
    measurement: [
      "Use MER (total revenue ÷ marketing spend) as the simple health check. True ROAS needs attributed revenue from each ad.",
      "Read CAC against first-order gross profit, not against revenue alone. If CAC is higher, fix repeat purchase or lower CAC.",
      "Review the funnel weekly with sessions → leads → customers → repeat buyers. Use sessions, not only visitors.",
      "Give every campaign one owner, one budget, one primary metric, and a 14-day review date.",
      "Judge campaigns on gross profit after delivery, fees, and returns, never on revenue alone.",
    ],
  };
}

export { PLAYBOOKS };
export { splitItems } from "./discovery";

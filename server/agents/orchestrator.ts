import type {
  BusinessInput,
  AnalysisReport,
  Metrics,
  CriticalFinding,
  DeepSignal,
  ActionStep,
  ExecutiveBrief,
  MarketingPlan,
  StakeholderAlignment,
  MarketResearch,
  KpiCorrection,
  ProductVerdict,
  DataQualityWarning,
} from "../../shared/types";
import { computeMetrics, formatMoney, formatPct, formatMultiple } from "../../shared/calc";
import { buildDataQualityWarnings, validateFindings, buildValidationSummary } from "./validation";

/**
 * Orchestrator
 *
 * Coordinates all specialized agents, routes questions to the right agent,
 * validates findings before presenting them, and assembles the final report.
 *
 * The orchestrator does NOT reimplement report building. It delegates to
 * the proven buildRulesReport engine in analyst.ts, then adds validation
 * and data quality checks on top.
 *
 * Agent execution order:
 * 1. Discovery Agent → stakeholder alignment, business profile
 * 2. Market Agent → market research, competitor analysis, benchmarks
 * 3. Financial Agent → metrics, deep signals, findings, KPI corrections
 * 4. Validation Agent → data quality checks, assumption verification
 * 5. Strategy Agent → action plan, executive brief, marketing plan
 */

export { computeMetrics } from "../../shared/calc";

export interface AgentRoute {
  agent: "discovery" | "financial" | "market" | "strategy" | "validation" | "general";
  confidence: number;
  reason: string;
}

export function routeQuestion(question: string): AgentRoute {
  const q = question.toLowerCase();

  if (/lose|loss|product|which|kill|drop|stop|profit|margin|price|cost|cash|runway|break|loan|debt|dscr|finance|interest|tax|kpi|metric|dashboard|measure|scorecard/.test(q)) {
    return { agent: "financial", confidence: 0.9, reason: "Question involves financial metrics, products, or KPIs." };
  }

  if (/competitor|benchmark|industry|market research|compare.*market|market position|market|ad|cac|roas|mer|funnel|convert|lead|campaign|customer/.test(q)) {
    return { agent: "market", confidence: 0.85, reason: "Question involves market, competitors, or marketing." };
  }

  if (/stakeholder|mission|requirement|support plan|their goal|decision maker/.test(q)) {
    return { agent: "discovery", confidence: 0.9, reason: "Question involves stakeholders or requirements." };
  }

  if (/acquire|approve|ask|boss|ceo|cfo|leadership|say|meeting|pitch|open|plan|next|do|first|priority|fix|hire|tool|software|buy|invest|spend/.test(q)) {
    return { agent: "strategy", confidence: 0.85, reason: "Question involves strategy, planning, or leadership." };
  }

  if (/data quality|assumption|missing|gap|wrong|correct|valid/.test(q)) {
    return { agent: "validation", confidence: 0.9, reason: "Question involves data quality or validation." };
  }

  return { agent: "general", confidence: 0.5, reason: "General question, routing to all agents." };
}

export function enrichReport(
  report: AnalysisReport,
  input: BusinessInput,
): AnalysisReport {
  const metrics = computeMetrics(input);

  // Validation agent: check data quality.
  const dataQualityWarnings = buildDataQualityWarnings(input, metrics);
  const validation = validateFindings(report.criticalFindings, metrics);
  const validationSummary = buildValidationSummary(input, metrics, dataQualityWarnings);

  // Enrich the report with validation results.
  const enrichedGaps = [...(report.dataGaps || [])];
  for (const w of validation.warnings) {
    if (!enrichedGaps.includes(w)) enrichedGaps.push(w);
  }

  return {
    ...report,
    dataQualityWarnings,
    dataGaps: enrichedGaps.slice(0, 12),
  };
}

export function getValidationSummary(input: BusinessInput, metrics: Metrics): string {
  const warnings = buildDataQualityWarnings(input, metrics);
  return buildValidationSummary(input, metrics, warnings);
}

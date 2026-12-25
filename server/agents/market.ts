import type {
  BusinessInput,
  MarketResearch,
} from "../../shared/types";
import { buildMarketResearch } from "../market";

/**
 * Market Agent
 *
 * Responsible for market research, competitor analysis, benchmark comparison,
 * and market gap identification.
 *
 * BABOK techniques: Market analysis, Competitive analysis,
 * Benchmarking, Gap analysis.
 *
 * Note: The core market research logic lives in server/market.ts.
 * This agent wraps it and adds agent-specific orchestration.
 */

export function runMarketAgent(input: BusinessInput, metrics?: any, competitorChecks: any[] = [], webSearchResults?: any[], webSearchQuery?: string, webSearchSource?: string): MarketResearch {
  return buildMarketResearch(input, metrics || ({} as any), competitorChecks, webSearchResults, webSearchQuery, webSearchSource);
}

export function buildMarketProof(marketResearch: MarketResearch): string {
  const parts: string[] = [];

  if (marketResearch.sector) {
    parts.push(`Sector: ${marketResearch.sector}.`);
  }

  const withSources = marketResearch.sources;
  if (withSources.length > 0) {
    parts.push(`${withSources.length} sources cited.`);
  }

  const scannedCompetitors = marketResearch.competitors.filter((c) => c.scanned);
  if (scannedCompetitors.length > 0) {
    parts.push(`${scannedCompetitors.length} competitor page${scannedCompetitors.length > 1 ? "s" : ""} scanned.`);
  }

  if (marketResearch.limitations.length > 0) {
    parts.push(`Limitations: ${marketResearch.limitations.slice(0, 2).join("; ")}.`);
  }

  return parts.join(" ") || "Market research completed with available data.";
}

import type {
  BusinessInput,
  CompetitorCheck,
  MarketComparison,
  MarketResearch,
  Metrics,
  Sector,
  WebsiteSnapshot,
} from "../shared/types";
import { formatMoney, formatPct } from "../shared/calc";
import { scanWebsite } from "./website";
import { searchIndustryData } from "./web-search";

type Benchmark = {
  gross: [number, number] | null;
  net: [number, number] | null;
  marketing: [number, number] | null;
  growth: number | null;
  growthNote: string;
  basis: string;
  sources: { name: string; url: string }[];
  grossSource?: string;
  netSource?: string;
  marketingSource?: string;
};

const DAMODARAN = {
  name: "NYU Stern / Aswath Damodaran, Margins by Sector (US), January 2026 (listed US firms)",
  url: "https://pages.stern.nyu.edu/~adamodar/New_Home_Page/datafile/margin.html",
};
const CMO_TOP = {
  name: "The CMO Survey, Topline Report 2026 (mean marketing spend 8.96% and median 5% of revenue; n=154)",
  url: "https://cmosurvey.org/wp-content/uploads/2026/03/The_CMO_Survey-Topline_Report-2026.pdf",
};
const CMO_BREAKOUT = {
  name: "The CMO Survey, Firm and Industry Breakout Report 2026 (industry means by revenue)",
  url: "https://cmosurvey.org/wp-content/uploads/2026/03/The_CMO_Survey-Firm_and_Industry_Breakout_Report-2026-1.pdf",
};
const CENSUS_RETAIL = {
  name: "US Census Bureau, Quarterly Retail E-Commerce Sales, Q4 2025 (2025 annual growth)",
  url: "https://www2.census.gov/retail/releases/historical/ecomm/25q4.pdf",
};
const CENSUS_QSS = {
  name: "US Census Bureau, Quarterly Services Survey, Q3 2026",
  url: "https://www.census.gov/services/qss/qss-current.pdf",
};
const NRA = {
  name: "National Restaurant Association, State of the Restaurant Industry 2026 (2026 forecast revised October 2026; 2024 independent-operator medians)",
  url: "https://go.restaurant.org/rs/078-ZLA-461/images/SOI-2026-Report.pdf",
};
const IRS_SOI = {
  name: "IRS Statistics of Income, Sole Proprietorship Returns, Tax Year 2023",
  url: "https://www.irs.gov/pub/irs-soi/soi-a-insp-id2603.pdf",
};
const SAAS_CAPITAL = {
  name: "SaaS Capital, Spending Benchmarks for Private B2B SaaS Companies, 2026",
  url: "https://saas-capital.com/blog-posts/spending-benchmarks-for-private-b2b-saas-companies/",
};
const BENCHMARKIT = {
  name: "Benchmarkit, 2026 B2B Marketing Budget Benchmarks and 2026 SaaS & AI Metrics",
  url: "https://benchmarkit.ai/2026-b2b-marketing-benchmarks",
};
const CENSUS_M3 = {
  name: "US Census Bureau, Manufacturers' Shipments, Inventories and Orders (M3), January–October 2026",
  url: "https://www.census.gov/manufacturing/m3/prel/pdf/table1p.pdf",
};
const CENSUS_MWTS = {
  name: "US Census Bureau, Monthly Wholesale Trade Survey, 2025 annual",
  url: "https://www2.census.gov/wholesale/pdf/mwts/historic/mwts_202512.pdf",
};
const CENSUS_NES = {
  name: "US Census Bureau, Nonemployer Statistics 2024 (released September 29, 2026)",
  url: "https://www.census.gov/newsroom/press-releases/2026/2024-nonemployer-statistics.html",
};

const SECTOR_BENCHMARKS: Record<Sector, Benchmark> = {
  "Retail & E-commerce": {
    gross: [26.3, 35.3],
    net: [1.3, 5.6],
    marketing: [8.8, 13.3],
    growth: 5.4,
    growthNote:
      "US Census: total retail +3.5% and e-commerce +5.4% in 2025 (nominal, Q4 2025 release). The series was later re-benchmarked; treat this as a 2025 reference, not a forecast.",
    basis:
      "Gross margin spans listed US retailers from grocery (26.31%) to speciality lines (35.30%); net margin spans grocery (1.32%) to general retail (5.61%) (Damodaran, Jan 2026, listed US firms, not small private shops). Marketing range: CMO Survey 2026 retail/wholesale mean 8.80% of revenue (n=10, small sample) to all firms under $10M revenue mean 13.34% (n=20). IRS sole-proprietor retail advertising deductions are 1.50% of receipts. Growth: US Census 2025 total retail +3.5%, e-commerce +5.4%.",
    sources: [DAMODARAN, CMO_BREAKOUT, CENSUS_RETAIL, IRS_SOI],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: CMO_BREAKOUT.name,
  },
  "Food & Restaurant": {
    gross: [32.24, 32.24],
    net: [2.8, 4.0],
    marketing: null,
    growth: 4.3,
    growthNote:
      "National Restaurant Association revised 2026 forecast (October 2026): foodservice sales $1.36T, +4.3% nominal, +0.8% real. The original February 2026 forecast was +4.8%.",
    basis:
      "Gross margin is Damodaran Restaurant/Dining (32.24%, 64 listed US restaurant chains). Net margin is the NRA 2024 median pre-tax margin for independent operators (full-service 2.8%, limited-service 4.0%; full-service under $2M sales 1.1%). Listed restaurant chains average 9.37% after-tax net margin in Damodaran because of scale; do not compare a small independent's net margin directly with public chains. No reliable restaurant-specific marketing benchmark is public: the CMO Survey 2026 all-company mean is 8.96% of revenue (median 5%), and IRS sole-proprietor accommodation/food advertising deductions average 1.27% of receipts. Growth is the NRA revised 2026 nominal forecast.",
    sources: [DAMODARAN, NRA, CMO_TOP, IRS_SOI],
    grossSource: DAMODARAN.name,
    netSource: NRA.name,
  },
  "SaaS & Technology": {
    gross: [62.6, 71.7],
    net: [25.5, 25.5],
    marketing: [8, 9],
    growth: 20,
    growthNote:
      "SaaS Capital 2026 median growth 22%; Benchmarkit 2026 SaaS and AI-native metrics median growth 20% (calendar 2025).",
    basis:
      "Gross margin spans Damodaran Software (Internet) 62.58% and Software (System & Application) 71.72%. Net margin is Damodaran Software (System & Application) 25.49% (309 listed firms); Software (Internet) is loss-making at −0.93%, and listed software differs from small private SaaS. Marketing: SaaS Capital 2026 median marketing spend 8% of ARR and Benchmarkit 2026 median marketing budget 9% of revenue (2026 plan). Benchmarkit's 2025 edition reported 14% for firms under $5M, while the 2026 edition treats sub-$5M data as directional only (75th percentile 30%). Growth: SaaS Capital 22%, Benchmarkit 20% median.",
    sources: [DAMODARAN, SAAS_CAPITAL, BENCHMARKIT],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: "SaaS Capital 2026; Benchmarkit 2026",
  },
  "Services & Agency": {
    gross: [33.4, 36.2],
    net: [7.0, 7.0],
    marketing: [6.8, 10.1],
    growth: 5.6,
    growthNote:
      "US Census QSS Q3 2026: NAICS 54 professional/scientific/technical services +5.6% year on year (year to date +6.1%); NAICS 81 other services −2.3% year on year (not seasonally adjusted).",
    basis:
      "Gross margin spans Damodaran Business & Consumer Services 33.38% and Advertising 36.24%. Net margin uses Business & Consumer Services 7.03% (155 listed firms); listed advertising companies were loss-making in aggregate (−0.30% net) in January 2026. Marketing range is CMO Survey 2026 industry means: Professional Services 6.84% (n=12) to B2B services 10.07% (n=41); both are means pulled up by high spenders. Growth from US Census QSS Q3 2026.",
    sources: [DAMODARAN, CMO_BREAKOUT, CENSUS_QSS],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: CMO_BREAKOUT.name,
  },
  Manufacturing: {
    gross: [30.9, 37.5],
    net: [0.9, 10.6],
    marketing: [2.5, 5.6],
    growth: 7.8,
    growthNote:
      "US Census M3: manufacturing shipments January–October 2026 +7.8% versus January–October 2025, nominal and not price-adjusted.",
    basis:
      "Gross margin spans Damodaran Building Materials 30.94% to Machinery 37.47%; Electrical Equipment 31.82%, Steel 12.25%. Net margin spans Electrical Equipment 0.94% to Machinery 10.58%; Building Materials 7.42%, Steel 1.93%. Marketing range spans CMO Survey manufacturing means for 2025 (2.46%, n=16) and 2026 (5.64%, n=13) — small samples with a wide spread; IRS sole-proprietor manufacturing advertising deductions are 1.30% of receipts. Growth is M3 shipments, nominal.",
    sources: [DAMODARAN, CMO_BREAKOUT, CENSUS_M3, IRS_SOI],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: CMO_BREAKOUT.name,
  },
  "Wholesale & Distribution": {
    gross: [15.4, 30.6],
    net: [1.2, 6.1],
    marketing: [0.9, 8.8],
    growth: 4.8,
    growthNote:
      "US Census Monthly Wholesale Trade Survey: 2025 wholesale sales +4.8% to $8.442T (nominal). The October 2026 monthly year-on-year figure (+21.4%) looks anomalous and is not used.",
    basis:
      "There is no generic wholesale row in Damodaran. Gross margin spans Food Wholesalers 15.44% to Retail (Distributors) 30.57%; net margin spans Food Wholesalers 1.17% to Retail (Distributors) 6.05% (listed US firms). Marketing range spans IRS sole-proprietor wholesale advertising deductions 0.94% of receipts and CMO Survey 2026 retail/wholesale mean 8.80% of revenue (n=10, small sample); these two measures count different things. Growth is US Census 2025 annual wholesale sales, nominal.",
    sources: [DAMODARAN, CMO_BREAKOUT, IRS_SOI, CENSUS_MWTS],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: "IRS SOI TY2023; CMO Survey 2026",
  },
  "Healthcare & Wellness": {
    gross: [39.1, 54.0],
    net: [6.3, 9.6],
    marketing: [5.9, 5.9],
    growth: 4.9,
    growthNote:
      "US Census QSS Q3 2026: NAICS 62 healthcare and social assistance +4.9% year on year.",
    basis:
      "Gross margin spans Damodaran Hospitals/Healthcare Facilities 39.10% to Healthcare Products 54.00%; Healthcare Support Services is much lower at 12.08%. Net margin spans facilities 6.30% to products 9.61%; support services 1.25%. These are listed US firms, not small clinics. Marketing is CMO Survey 2026 healthcare mean 5.88% of revenue (n=17); IRS sole-proprietor health care advertising deductions are 1.02% of receipts. Growth from US Census QSS Q3 2026.",
    sources: [DAMODARAN, CMO_BREAKOUT, CENSUS_QSS, IRS_SOI],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: CMO_BREAKOUT.name,
  },
  "Education & Training": {
    gross: [45.8, 45.8],
    net: [8.8, 8.8],
    marketing: null,
    growth: 7.8,
    growthNote:
      "US Census QSS Q3 2026: NAICS 61 educational services +7.8% year on year.",
    basis:
      "Gross margin 45.82% and net margin 8.79% (pre-tax unadjusted operating margin 14.01%) from Damodaran Education (32 listed US firms). No reliable sector marketing benchmark is public: the CMO Survey 2026 education mean 18.40% rests on only 5 respondents, and IRS sole-proprietor education advertising deductions are 1.76% of receipts (a tax deduction line, not a full marketing budget). Growth from US Census QSS Q3 2026.",
    sources: [DAMODARAN, CMO_BREAKOUT, IRS_SOI, CENSUS_QSS],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
  },
  "Real Estate": {
    gross: [32.2, 35.3],
    net: [1.2, 7.0],
    marketing: [2.69, 2.69],
    growth: 5.3,
    growthNote:
      "US Census QSS Q3 2026: NAICS 53 real estate and rental/leasing +5.3% year on year (NAICS 531 real estate +4.7%).",
    basis:
      "Gross margin spans Damodaran Real Estate (Operations & Services) 32.21% to Real Estate (Development) 35.27%; net margin spans operations 1.19% to development 7.01% (listed US firms). Real Estate (General/Diversified) runs much higher (gross 51.23%, net 23.77%) and is excluded as a different model. Marketing uses IRS sole-proprietor real estate/rental advertising deductions 2.69% of receipts; the CMO Survey 2026 real estate mean 12.55% rests on only 4 respondents and is not used as a benchmark. Growth from US Census QSS Q3 2026.",
    sources: [DAMODARAN, IRS_SOI, CMO_BREAKOUT, CENSUS_QSS],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: IRS_SOI.name,
  },
  "Freelance & Solo": {
    gross: null,
    net: [18.3, 18.3],
    marketing: [1.46, 3.26],
    growth: 1.0,
    growthNote:
      "US Census Nonemployer Statistics 2024 (released September 29, 2026, nominal): total receipts +6.2%, average receipts per business +1.0% (31.99M businesses, $1.86T receipts). This is an average, not a median; the number of businesses rose 5.1%, which limits growth per business.",
    basis:
      "Gross margin: no public benchmark. Net margin is the IRS SOI TY2023 aggregate for sole proprietorships: net income less deficit was 18.3% of business receipts ($377.2B ÷ $2,063.2B); 31.2% of returns reported no net income, and Schedule C net income includes owner compensation. It is an aggregate, not a median business, and excludes S-corporations and partnerships. Marketing range is IRS advertising deductions as a share of receipts: 1.18% all nonfarm industries, 1.46% other services to 3.26% information; a tax deduction line, not total marketing spend. Growth from US Census Nonemployer Statistics 2024.",
    sources: [IRS_SOI, CENSUS_NES],
    netSource: IRS_SOI.name,
    marketingSource: IRS_SOI.name,
  },
  Other: {
    gross: [37.8, 37.8],
    net: [9.7, 9.7],
    marketing: [5.0, 9.0],
    growth: null,
    growthNote:
      "No sector-specific growth benchmark applies. Choose the closest sector for a sector comparison.",
    basis:
      "No sector was selected, so this uses broad cross-industry reference figures only: Damodaran total market (5,994 listed US firms) gross margin 37.76% and net margin 9.74%; CMO Survey 2026 all-company median marketing spend 5% and mean 8.96% of revenue (n=154). These are not a benchmark for any specific business. Choose your sector for a tighter comparison.",
    sources: [DAMODARAN, CMO_TOP],
    grossSource: DAMODARAN.name,
    netSource: DAMODARAN.name,
    marketingSource: CMO_TOP.name,
  },
};

export const MARKET_METHOD_NOTE =
  "Benchmarks are sector aggregates from US listed companies or industry surveys, not a survey of this exact business and not a guarantee. Public-company margins and large-firm survey means can differ from small private operators. Use them to compare the direction and size of a gap, then confirm with local quotes and your own accounts.";

export const NO_BENCHMARK_LABEL = "No reliable public benchmark";

function rangeText(low: number | null, high: number | null, unit: string): string {
  if (low === null && high === null) return NO_BENCHMARK_LABEL;
  if (low !== null && high !== null) {
    if (Math.abs(low - high) < 0.05) return `${low.toFixed(unit === "%" ? 1 : 0)}${unit}`;
    return `${low.toFixed(1)}%–${high.toFixed(1)}${unit}`;
  }
  return low !== null ? `${low}${unit}+` : `up to ${high}${unit}`;
}

function comparePct(args: {
  metric: string;
  value: number | null;
  low: number | null;
  high: number | null;
  companyLabel: string;
  source: string;
  lowMessage: string;
  highMessage: string;
  withinMessage: string;
}): MarketComparison {
  const { metric, value, low, high, companyLabel, source, lowMessage, highMessage, withinMessage } = args;
  if (value === null) {
    return {
      metric,
      companyValue: companyLabel,
      companyNumber: value,
      benchmarkLow: low,
      benchmarkHigh: high,
      benchmarkRange: rangeText(low, high, "%"),
      gap: "Not measured",
      status: "unknown",
      description: "Add the missing input to compare this metric with the sector benchmark.",
      source,
    };
  }
  if (low === null || high === null) {
    return {
      metric,
      companyValue: companyLabel,
      companyNumber: value,
      benchmarkLow: low,
      benchmarkHigh: high,
      benchmarkRange: NO_BENCHMARK_LABEL,
      gap: "Not compared",
      status: "unknown",
      description:
        "No reliable public benchmark exists for this sector metric. Read the basis notes and sources before setting a target.",
      source,
    };
  }
  let status: MarketComparison["status"] = "within";
  if (value < low - 0.05) status = "below";
  else if (value > high + 0.05) status = "above";
  const gapPts = status === "below" ? value - low : status === "above" ? value - high : 0;
  const gap = status === "within" ? "Inside benchmark range" : `${gapPts > 0 ? "+" : ""}${gapPts.toFixed(1)} pts vs range`;
  return {
    metric,
    companyValue: companyLabel,
    companyNumber: value,
    benchmarkLow: low,
    benchmarkHigh: high,
    benchmarkRange: rangeText(low, high, "%"),
    gap,
    status,
    description: status === "below" ? lowMessage : status === "above" ? highMessage : withinMessage,
    source,
  };
}

export async function collectCompetitorChecks(raw: string): Promise<CompetitorCheck[]> {
  const items = String(raw || "")
    .split(/[\n;,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  const checks: CompetitorCheck[] = [];
  for (const item of items) {
    const looksLikeUrl = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(item) || /^https?:\/\//i.test(item);
    if (!looksLikeUrl) {
      checks.push({
        name: item.slice(0, 120),
        url: "",
        scanned: false,
        summary: "No public website link was given, so no page was checked. Add a competitor website to compare its public offer.",
      });
      continue;
    }
    const url = /^https?:\/\//i.test(item) ? item : `https://${item}`;
    const snapshot: WebsiteSnapshot = await scanWebsite(url);
    const parts: string[] = [];
    if (snapshot.title) parts.push(`Title: ${snapshot.title}`);
    if (snapshot.description) parts.push(`Public description: ${snapshot.description}`);
    if (snapshot.headings.length) parts.push(`Key sections: ${snapshot.headings.slice(0, 6).join(" · ")}`);
    // Extract pricing mentions and feature keywords from the scanned page.
    const pageText = `${snapshot.title} ${snapshot.description} ${snapshot.headings.join(" ")} ${snapshot.bodyText || ""}`.toLowerCase();
    const priceMentions: string[] = [];
    const priceRegex = /(?:\$|৳|€|£|₹|Rs\.?|BDT|USD)\s?\d[\d,]*(?:\.\d{1,2})?/g;
    const priceMatches = pageText.match(priceRegex);
    if (priceMatches && priceMatches.length > 0) {
      priceMentions.push(`Mentioned prices: ${[...new Set(priceMatches)].slice(0, 5).join(", ")}`);
    }
    const featureKeywords = ["free", "premium", "enterprise", "trial", "discount", "shipping", "delivery", "warranty", "guarantee", "refund", "subscription", "monthly", "annual"];
    const foundFeatures = featureKeywords.filter((kw) => pageText.includes(kw));
    if (foundFeatures.length > 0) {
      parts.push(`Offer signals: ${foundFeatures.join(", ")}`);
    }
    if (priceMentions.length > 0) parts.push(priceMentions.join(". "));
    checks.push({
      name: snapshot.title || item.replace(/^https?:\/\//, "").replace(/\/$/, ""),
      url,
      scanned: snapshot.scanned,
      summary: snapshot.scanned
        ? parts.join(". ").slice(0, 800) || "Public page loaded, but no clear title or description was found."
        : snapshot.note,
    });
  }
  return checks;
}

export function buildMarketResearch(
  input: BusinessInput,
  metrics: Metrics,
  competitorChecks: CompetitorCheck[] = [],
  webSearchResults?: { title: string; url: string; snippet: string; source: string }[],
  webSearchQuery?: string,
  webSearchSource?: string,
): MarketResearch {
  const bench = SECTOR_BENCHMARKS[input.sector] ?? SECTOR_BENCHMARKS.Other;
  const sources = bench.sources;
  const sourceLabel = sources.map((s) => s.name).join("; ");
  const money = (n: number) => formatMoney(n, input.currency);
  const mk = metrics.marketing;
  const equityRatio = metrics.totalRevenue > 0 ? Math.max(0, metrics.netProfit) / metrics.totalRevenue : null;

  const comparisons: MarketComparison[] = [
    comparePct({
      metric: "Gross margin",
      value: metrics.grossMarginPct,
      low: bench.gross?.[0] ?? null,
      high: bench.gross?.[1] ?? null,
      companyLabel: formatPct(metrics.grossMarginPct),
      source: bench.grossSource ?? DAMODARAN.name,
      lowMessage: `Gross margin of ${formatPct(metrics.grossMarginPct)} is below the ${rangeText(bench.gross?.[0] ?? null, bench.gross?.[1] ?? null, "%")} benchmark range. Pricing, product cost, or sales mix is likely below sector norms. Fix unit economics before adding volume.`,
      highMessage: `Gross margin of ${formatPct(metrics.grossMarginPct)} is above the ${rangeText(bench.gross?.[0] ?? null, bench.gross?.[1] ?? null, "%")} benchmark range. This is a strength. Protect it when you scale.`,
      withinMessage: `Gross margin of ${formatPct(metrics.grossMarginPct)} sits inside the ${rangeText(bench.gross?.[0] ?? null, bench.gross?.[1] ?? null, "%")} benchmark range. The main gap is likely below the gross-profit line.`,
    }),
    comparePct({
      metric: "Net profit margin",
      value: metrics.netMarginPct,
      low: bench.net?.[0] ?? null,
      high: bench.net?.[1] ?? null,
      companyLabel: formatPct(metrics.netMarginPct),
      source: bench.netSource ?? sourceLabel,
      lowMessage: `Net margin of ${formatPct(metrics.netMarginPct)} (${money(metrics.netProfit)} a month) is below the ${rangeText(bench.net?.[0] ?? null, bench.net?.[1] ?? null, "%")} benchmark range. Overheads, marketing, or financing are absorbing gross profit.`,
      highMessage: `Net margin of ${formatPct(metrics.netMarginPct)} (${money(metrics.netProfit)} a month) is above the ${rangeText(bench.net?.[0] ?? null, bench.net?.[1] ?? null, "%")} benchmark range. Keep cash discipline and review whether profit is concentrated in one product.`,
      withinMessage: `Net margin of ${formatPct(metrics.netMarginPct)} (${money(metrics.netProfit)} a month) is inside the ${rangeText(bench.net?.[0] ?? null, bench.net?.[1] ?? null, "%")} benchmark range. The next gain is moving toward the upper end.`,
    }),
    comparePct({
      metric: "Marketing spend as % of revenue",
      value: mk.pctOfRevenue,
      low: bench.marketing?.[0] ?? null,
      high: bench.marketing?.[1] ?? null,
      companyLabel: mk.spend > 0 ? `${formatPct(mk.pctOfRevenue)} (${money(mk.spend)})` : "Not recorded (0%)",
      source: bench.marketingSource ?? sourceLabel,
      lowMessage: `Marketing is ${formatPct(mk.pctOfRevenue)} of revenue, below the ${rangeText(bench.marketing?.[0] ?? null, bench.marketing?.[1] ?? null, "%")} benchmark range. If growth is a goal, test a small capped channel and measure CAC before scaling.`,
      highMessage: `Marketing is ${formatPct(mk.pctOfRevenue)} of revenue, above the ${rangeText(bench.marketing?.[0] ?? null, bench.marketing?.[1] ?? null, "%")} benchmark range. Check MER and CAC payback before adding spend.`,
      withinMessage: `Marketing is ${formatPct(mk.pctOfRevenue)} of revenue, inside the ${rangeText(bench.marketing?.[0] ?? null, bench.marketing?.[1] ?? null, "%")} benchmark range. Judge it on CAC and first-order profit, not spend alone.`,
    }),
  ];

  let growthStatus: MarketResearch["growth"]["status"] = "unknown";
  let growthGap =
    bench.growth === null
      ? bench.growthNote
      : "No previous-month revenue provided, so company growth cannot be compared.";
  const growth = metrics.revenueGrowthPct;
  if (growth !== null && bench.growth !== null) {
    if (growth > bench.growth + 2) {
      growthStatus = "above";
      growthGap = `${growth.toFixed(1)}% vs sector ${bench.growth.toFixed(1)}%. Growth is ahead of the sector. Confirm it is profitable growth, not bought with margin.`;
    } else if (growth < bench.growth - 2) {
      growthStatus = "below";
      growthGap = `${growth.toFixed(1)}% vs sector ${bench.growth.toFixed(1)}%. Growth is behind the sector. Fix margin and retention before chasing more volume.`;
    } else {
      growthStatus = "within";
      growthGap = `${growth.toFixed(1)}% vs sector ${bench.growth.toFixed(1)}%. Growth is close to the sector trend.`;
    }
  } else if (growth !== null) {
    growthGap = `Company growth is ${growth.toFixed(1)}%. ${bench.growthNote}`;
  }

  const statusWord = (s: MarketComparison["status"]) =>
    s === "above" ? "above range" : s === "below" ? "below range" : s === "within" ? "inside range" : "not measured";
  const grossCmp = comparisons[0];
  const netCmp = comparisons[1];
  const positioning = `${input.sector} reference: gross margin ${grossCmp.benchmarkRange}, net margin ${netCmp.benchmarkRange}. ${input.businessName} is ${formatPct(metrics.grossMarginPct)} gross, ${formatPct(metrics.netMarginPct)} net${metrics.revenueGrowthPct !== null ? `, and ${metrics.revenueGrowthPct.toFixed(1)}% revenue growth` : ""}. Gross margin is ${statusWord(grossCmp.status)}; net margin is ${statusWord(netCmp.status)}. ${equityRatio !== null && metrics.netProfit < 0 ? "The business is loss-making, so the priority is closing the gap to the lower bound of the net margin range." : ""}`.trim();

  const limitations = [
    MARKET_METHOD_NOTE,
    bench.basis,
    ...(input.country !== "United States"
      ? [`The benchmark sources are mainly US datasets. Use them as a reference range for ${input.country}, not as proof of local market prices. Confirm local figures with suppliers, competitors, or an industry association.`]
      : []),
    "Competitor checks only read public web pages. No competitor revenue or private data is used. If no competitor link was provided, no competitor page was checked.",
  ];

  // Use passed-in web search results (fetched async by caller).
  const wsResults = webSearchResults || [];
  const wsQuery = webSearchQuery || "";
  const wsSource = webSearchSource || "";

  return {
    sector: input.sector,
    country: input.country,
    basis: bench.basis,
    sources,
    comparisons,
    growth: {
      value: bench.growth,
      note: bench.growthNote,
      companyGrowthPct: growth,
      status: growthStatus,
    },
    competitors: competitorChecks,
    positioning,
    limitations,
    researchedAt: new Date().toISOString(),
    webSearchResults: wsResults.length > 0 ? wsResults : undefined,
    webSearchQuery: wsQuery || undefined,
    webSearchSource: wsSource || undefined,
  };
}

export function getSectorBenchmarkSummary(sector: Sector): Benchmark {
  return SECTOR_BENCHMARKS[sector] ?? SECTOR_BENCHMARKS.Other;
}

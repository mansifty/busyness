export type Sector =
  | "Retail & E-commerce"
  | "Food & Restaurant"
  | "SaaS & Technology"
  | "Services & Agency"
  | "Manufacturing"
  | "Wholesale & Distribution"
  | "Healthcare & Wellness"
  | "Education & Training"
  | "Real Estate"
  | "Freelance & Solo"
  | "Other";

export const SECTORS: Sector[] = [
  "Retail & E-commerce",
  "Food & Restaurant",
  "SaaS & Technology",
  "Services & Agency",
  "Manufacturing",
  "Wholesale & Distribution",
  "Healthcare & Wellness",
  "Education & Training",
  "Real Estate",
  "Freelance & Solo",
  "Other",
];

export const CURRENCIES = [
  { code: "BDT", symbol: "৳", label: "Bangladeshi Taka" },
  { code: "USD", symbol: "$", label: "US Dollar" },
  { code: "EUR", symbol: "€", label: "Euro" },
  { code: "GBP", symbol: "£", label: "British Pound" },
  { code: "INR", symbol: "₹", label: "Indian Rupee" },
  { code: "AED", symbol: "د.إ", label: "UAE Dirham" },
  { code: "SGD", symbol: "S$", label: "Singapore Dollar" },
  { code: "MYR", symbol: "RM", label: "Malaysian Ringgit" },
  { code: "PKR", symbol: "₨", label: "Pakistani Rupee" },
  { code: "LKR", symbol: "Rs", label: "Sri Lankan Rupee" },
  { code: "CAD", symbol: "C$", label: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", label: "Australian Dollar" },
  { code: "JPY", symbol: "¥", label: "Japanese Yen" },
] as const;

export const COUNTRIES = [
  "Bangladesh",
  "India",
  "Pakistan",
  "United Arab Emirates",
  "Saudi Arabia",
  "Singapore",
  "Malaysia",
  "United Kingdom",
  "United States",
  "Canada",
  "Australia",
  "Other",
];

export interface ProductInput {
  id: string;
  name: string;
  unitsSold: number;
  unitPrice: number;
  unitCost: number;
}

export interface StakeholderProfile {
  primaryStakeholder: string;
  decisionMakers: string;
  mission: string;
  goals: string;
  requirements: string;
  constraints: string;
  successMetrics: string;
  timeline: string;
  budgetAvailable: number;
  riskTolerance: "low" | "medium" | "high";
  supportNeeds: string;
  competitors: string;
}

export interface BusinessInput {
  businessName: string;
  sector: Sector;
  country: string;
  currency: string;
  website: string;
  description: string;
  contactEmail: string;
  meetingLink: string;
  stakeholder: StakeholderProfile;
  products: ProductInput[];
  overheads: {
    payroll: number;
    rent: number;
    software: number;
    other: number;
  };
  marketing: {
    monthlySpend: number;
    websiteVisitors: number;
    leads: number;
    newCustomers: number;
    orders: number;
    returningCustomers: number;
  };
  cash: {
    cashBalance: number;
    previousMonthRevenue: number;
  };
  finance: {
    loanBalance: number;
    annualInterestRatePct: number;
    monthlyLoanPayment: number;
    monthlyDepreciation: number;
    taxRatePct: number;
    monthlyCapex: number;
    otherMonthlyIncome: number;
  };
  workingCapital: {
    inventory: number;
    receivables: number;
    payables: number;
  };
  goals: {
    monthlyRevenueTarget: number;
    ownerDrawings: number;
  };
}

export interface WebsiteSnapshot {
  title: string;
  description: string;
  headings: string[];
  bodyText?: string;
  scanned: boolean;
  note: string;
}

export interface ProductMetrics {
  id: string;
  name: string;
  unitsSold: number;
  unitPrice: number;
  unitCost: number;
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMarginPct: number;
  unitProfit: number;
  revenueSharePct: number;
  allocatedOverhead: number;
  allocatedMarketing: number;
  allocatedDepreciation: number;
  allocatedInterest: number;
  allocatedFixedCosts: number;
  netProfit: number;
  netMarginPct: number;
  breakEvenUnits: number | null;
  maxLossPerUnit: number;
  status: "gross-loss" | "net-loss" | "thin" | "healthy";
  verdict: string;
  action: string;
  targetPrice: number | null;
  targetUnits: number | null;
}

export interface MarketingChannel {
  name: string;
  spend: number;
  leads: number;
  customers: number;
  revenue: number;
  cac: number | null;
  mer: number | null;
}

export interface MarketingMetrics {
  spend: number;
  pctOfRevenue: number;
  visitors: number;
  leads: number;
  newCustomers: number;
  returningCustomers: number;
  orders: number;
  conversionRatePct: number;
  leadConversionPct: number;
  cac: number | null;
  aov: number;
  mer: number | null;
  roas: number | null;
  estimatedGrossProfitPerNewCustomer: number | null;
  paybackOnFirstOrder: boolean | null;
}

export interface Metrics {
  currency: string;
  totalRevenue: number;
  totalCogs: number;
  grossProfit: number;
  grossMarginPct: number;
  markupPct: number | null;
  overheadsTotal: number;
  operatingCosts: number;
  marketingSpend: number;
  depreciation: number;
  interest: number;
  totalFixedCosts: number;
  ebitda: number;
  ebitdaMarginPct: number;
  ebit: number;
  ebitMarginPct: number;
  interestCoverage: number | null;
  taxableProfit: number;
  tax: number;
  netProfit: number;
  netMarginPct: number;
  freeCashFlow: number;
  principalRepaid: number;
  monthlyCapex: number;
  otherMonthlyIncome: number;
  netWorkingCapital: number;
  ownerDrawings: number;
  ownerPayCoverage: number | null;
  revenueTarget: number;
  revenueTargetGap: number;
  revenueTargetGapPct: number | null;
  revenuePerVisitor: number | null;
  cacPaybackMonths: number | null;
  debtServiceCoverage: number | null;
  loanBalance: number;
  monthlyLoanPayment: number;
  netDebt: number;
  breakEvenRevenue: number | null;
  breakEvenGap: number;
  cashBalance: number;
  cashRunwayMonths: number | null;
  cashRunwayLabel: string;
  previousMonthRevenue: number | null;
  revenueGrowthPct: number | null;
  profitableProducts: number;
  totalProducts: number;
  profitableRevenueSharePct: number;
  healthScore: number;
  healthLabel: string;
  products: ProductMetrics[];
  marketing: MarketingMetrics;
  totalOrders: number;
}

export interface CriticalFinding {
  title: string;
  detail: string;
  severity: "critical" | "warning" | "good";
}

export interface KpiCorrection {
  kpi: string;
  headline: string;
  formula: string;
  note: string;
}

export interface ProductVerdict {
  productId: string;
  name: string;
  verdict: string;
  action: string;
  severity: "critical" | "warning" | "good";
}

export interface MarketingPlan {
  positioning: string;
  budgetRecommendation: string;
  channels: { name: string; why: string; budgetSharePct: number; firstAction: string }[];
  campaigns: { name: string; audience: string; message: string; metric: string }[];
  measurement: string[];
}

export interface ActionStep {
  horizon: "Today" | "This week" | "This month" | "Next 90 days";
  title: string;
  detail: string;
  expectedImpact: string;
}

export interface StakeholderBrief {
  role: string;
  caresAbout: string;
  headline: string;
  talkTrack: string;
  askThemToApprove: string;
}

export interface ExecutiveBrief {
  openingLine: string;
  meetingGoal: string;
  stakeholders: StakeholderBrief[];
  questionsToAsk: string[];
  whatToAcquire: { item: string; why: string; budget: string; owner: string }[];
  proposalOutline: string[];
  closeLine: string;
}

export interface DeepSignal {
  title: string;
  headline: string;
  detail: string;
  severity: "critical" | "warning" | "opportunity" | "good";
}

export interface MarketComparison {
  metric: string;
  companyValue: string;
  companyNumber: number | null;
  benchmarkLow: number | null;
  benchmarkHigh: number | null;
  benchmarkRange: string;
  gap: string;
  status: "above" | "within" | "below" | "unknown";
  description: string;
  source: string;
}

export interface DataQualityWarning {
  field: string;
  severity: "info" | "warning" | "critical";
  message: string;
}

export interface CompetitorCheck {
  name: string;
  url: string;
  scanned: boolean;
  summary: string;
}

export interface WebSearchSnippet {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface MarketResearch {
  sector: string;
  country: string;
  basis: string;
  sources: { name: string; url: string }[];
  comparisons: MarketComparison[];
  growth: {
    value: number | null;
    note: string;
    companyGrowthPct: number | null;
    status: "above" | "within" | "below" | "unknown";
  };
  competitors: CompetitorCheck[];
  positioning: string;
  limitations: string[];
  researchedAt: string;
  webSearchResults?: WebSearchSnippet[];
  webSearchQuery?: string;
  webSearchSource?: string;
}

export interface SupportItem {
  need: string;
  support: string;
  proof: string;
  owner: string;
}

export interface StakeholderAlignment {
  primaryStakeholder: string;
  mission: string;
  goals: string[];
  requirements: string[];
  constraints: string[];
  successMetrics: string[];
  supportPlan: SupportItem[];
  summary: string;
}

export interface AnalysisReport {
  generatedAt: string;
  source: "ai" | "rules";
  model: string | null;
  provider: string | null;
  healthScore: number;
  healthLabel: string;
  executiveSummary: string;
  criticalFindings: CriticalFinding[];
  deepSignals: DeepSignal[];
  productVerdicts: ProductVerdict[];
  kpiCorrections: KpiCorrection[];
  marketingPlan: MarketingPlan;
  actionPlan: ActionStep[];
  dataGaps: string[];
  dataQualityWarnings?: DataQualityWarning[];
  executiveBrief: ExecutiveBrief;
  marketResearch: MarketResearch;
  stakeholderAlignment: StakeholderAlignment;
}

export interface BusinessRecord {
  id: string;
  name: string;
  sector: Sector;
  country: string;
  currencyCode: string;
  website: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface EmailResult {
  status: "sent" | "not_configured" | "failed" | "no_recipient";
  message: string;
  id?: string;
  to?: string;
}

export type AccessTier = "locked" | "diagnostic" | "retainer";

export interface BusinessAccess {
  tier: AccessTier;
  paid: boolean;
  planName: string;
  paidAt: string | null;
  expiresAt: string | null;
  autoRenew: boolean;
}

export interface BusinessDetail {
  locked?: false;
  business: BusinessRecord;
  input: BusinessInput;
  websiteSnapshot: WebsiteSnapshot | null;
  metrics: Metrics;
  report: AnalysisReport;
  shareUrl?: string;
  advisorName?: string;
  emailStatus?: EmailResult;
  access: BusinessAccess;
}

export interface LockedBusinessDetail {
  locked: true;
  business: BusinessRecord;
  input: BusinessInput;
  advisorName?: string;
  access: BusinessAccess;
  emailStatus?: EmailResult;
}

export type BusinessDetailResponse = BusinessDetail | LockedBusinessDetail;

export interface PlanInfo {
  key: "diagnostic" | "retainer";
  name: string;
  priceLabel: string;
  billing: string;
  tagline: string;
  features: string[];
}

export const PLANS: PlanInfo[] = [
  {
    key: "diagnostic",
    name: "Growth Diagnostic",
    priceLabel: "$497",
    billing: "one-time per business",
    tagline: "A full senior-analyst review of one business, ready for the boardroom.",
    features: [
      "Full product profit and loss review after all costs",
      "X-Ray Signals, corrected KPIs, and the 14-day action plan",
      "Marketing plan and Boardroom Mode presentation",
      "Rescue Lab and private read-only client link",
      "Power BI CSV pack and report email",
    ],
  },
  {
    key: "retainer",
    name: "Boardroom Partner",
    priceLabel: "$997",
    billing: "per month",
    tagline: "Ongoing analyst access for founders and growth teams who meet every month.",
    features: [
      "Everything in Growth Diagnostic for your businesses",
      "Fresh analysis and Boardroom Mode each month",
      "Unlimited analyst questions on your numbers",
      "Outbound calling desk and client share links",
      "Priority email support",
    ],
  },
];

export interface SharedReport {
  business: {
    id: string;
    name: string;
    sector: Sector;
    country: string;
    currencyCode: string;
    website: string;
    description: string;
    updatedAt: string;
  };
  metrics: Metrics;
  report: AnalysisReport;
  advisorName: string;
  meetingLink: string;
}

export interface BusinessSummary {
  id: string;
  name: string;
  sector: Sector;
  country: string;
  currency: string;
  netProfit: number;
  revenue: number;
  healthScore: number;
  healthLabel: string;
  updatedAt: string;
  locked: boolean;
  accessTier: AccessTier;
}

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface AdminInsights {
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

export interface AdminClient {
  id: string;
  name: string;
  sector: string;
  country: string;
  currency: string;
  ownerName: string;
  ownerEmail: string;
  ownerId: string;
  accessTier: AccessTier;
  paid: boolean;
  planName: string;
  paidAt: string | null;
  expiresAt: string | null;
  autoRenew: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: User;
}

export interface MetaResponse {
  aiProvider: "gemini" | "openai" | "rules";
  aiModel: string | null;
  aiReady: boolean;
  aiLabel: string;
  googleSheetReady?: boolean;
  outboundReady: boolean;
  outboundProvider: "bland" | null;
  emailReady: boolean;
  emailFrom: string | null;
  stripeReady: boolean;
  paymentInstructions: string;
  bankDetails: { bankName: string; accountName: string; accountNumber: string; routing: string; swift: string };
  plans: PlanInfo[];
  advisorWhatsapp: string;
  advisorWhatsappPhone: string;
}

export type ProspectStatus =
  | "new"
  | "script_ready"
  | "calling"
  | "called"
  | "follow_up"
  | "meeting_booked"
  | "not_interested";

export interface CallBrief {
  opener: string;
  whyNow: string;
  discoveryQuestions: string[];
  valueHook: string;
  objectionHandling: { objection: string; response: string }[];
  close: string;
  voicemail: string;
  complianceLine: string;
  scriptText: string;
}

export interface Prospect {
  id: string;
  company: string;
  contactName: string;
  role: string;
  phone: string;
  email: string;
  website: string;
  sector: string;
  status: ProspectStatus;
  notes: string;
  brief: CallBrief;
  callId: string | null;
  callProvider: string | null;
  callStatus: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OutreachPayload {
  prospects: Prospect[];
  outboundReady: boolean;
  outboundProvider: "bland" | null;
}

export const EMPTY_PRODUCT: ProductInput = {
  id: "",
  name: "",
  unitsSold: 0,
  unitPrice: 0,
  unitCost: 0,
};

export function emptyInput(): BusinessInput {
  return {
    businessName: "",
    sector: "Retail & E-commerce",
    country: "Bangladesh",
    currency: "BDT",
    website: "",
    description: "",
    stakeholder: {
      primaryStakeholder: "",
      decisionMakers: "",
      mission: "",
      goals: "",
      requirements: "",
      constraints: "",
      successMetrics: "",
      timeline: "",
      budgetAvailable: 0,
      riskTolerance: "medium",
      supportNeeds: "",
      competitors: "",
    },
    products: [{ ...EMPTY_PRODUCT, id: crypto.randomUUID() }],
    overheads: { payroll: 0, rent: 0, software: 0, other: 0 },
    marketing: {
      monthlySpend: 0,
      websiteVisitors: 0,
      leads: 0,
      newCustomers: 0,
      orders: 0,
      returningCustomers: 0,
    },
    cash: { cashBalance: 0, previousMonthRevenue: 0 },
    finance: {
      loanBalance: 0,
      annualInterestRatePct: 0,
      monthlyLoanPayment: 0,
      monthlyDepreciation: 0,
      taxRatePct: 0,
      monthlyCapex: 0,
      otherMonthlyIncome: 0,
    },
    workingCapital: { inventory: 0, receivables: 0, payables: 0 },
    goals: { monthlyRevenueTarget: 0, ownerDrawings: 0 },
    contactEmail: "",
    meetingLink: "",
  };
}

/** Fill missing fields from older records or partial Excel imports. */
export function withInputDefaults(raw: Partial<BusinessInput> | null | undefined): BusinessInput {
  const base = emptyInput();
  if (!raw || typeof raw !== "object") return base;
  return {
    ...base,
    ...raw,
    stakeholder: { ...base.stakeholder, ...(raw.stakeholder ?? {}) },
    products: Array.isArray(raw.products) && raw.products.length > 0 ? raw.products : base.products,
    overheads: { ...base.overheads, ...(raw.overheads ?? {}) },
    marketing: { ...base.marketing, ...(raw.marketing ?? {}) },
    cash: { ...base.cash, ...(raw.cash ?? {}) },
    finance: { ...base.finance, ...(raw.finance ?? {}) },
    workingCapital: { ...base.workingCapital, ...(raw.workingCapital ?? {}) },
    goals: { ...base.goals, ...(raw.goals ?? {}) },
  };
}

export function currencySymbol(code: string): string {
  return CURRENCIES.find((c) => c.code === code)?.symbol ?? code;
}

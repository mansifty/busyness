import {
  CURRENCIES,
  SECTORS,
  type BusinessInput,
  type ProductInput,
  type Sector,
} from "../shared/types";

export class ValidationError extends Error {
  status = 400;
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

/** Keep line breaks so one-per-line stakeholder goals, requirements, and limits stay separate. */
function cleanLines(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, maxLength);
}

function numberInRange(value: unknown, min: number, max: number, label: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) throw new ValidationError(`${label} must be a number.`);
  if (n < min || n > max) throw new ValidationError(`${label} is outside the allowed range.`);
  return Math.round(n * 100) / 100;
}

export function normalizeWebsite(value: unknown): string {
  const raw = cleanText(value, 300);
  if (!raw) return "";
  let candidate = raw;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new ValidationError("Website must be a valid link, for example https://example.com.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ValidationError("Website must start with http:// or https://.");
  }
  if (url.username || url.password) {
    throw new ValidationError("Website link must not contain a username or password.");
  }
  if (url.href.length > 300) throw new ValidationError("Website link is too long.");
  return url.href;
}

export function validateBusinessInput(raw: unknown): BusinessInput {
  if (!raw || typeof raw !== "object") throw new ValidationError("Business data is missing.");
  const data = raw as Record<string, unknown>;

  const businessName = cleanText(data.businessName, 90);
  if (businessName.length < 2) throw new ValidationError("Enter a business name with at least 2 characters.");

  const sector = cleanText(data.sector, 60) as Sector;
  if (!SECTORS.includes(sector)) throw new ValidationError("Choose a valid sector.");

  const country = cleanText(data.country, 60) || "Other";
  const currency = cleanText(data.currency, 3).toUpperCase();
  if (!CURRENCIES.some((c) => c.code === currency)) throw new ValidationError("Choose a supported currency.");

  const website = normalizeWebsite(data.website);
  const description = cleanText(data.description, 700);
  const rawContactEmail = cleanText(data.contactEmail, 254).toLowerCase();
  if (rawContactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rawContactEmail)) {
    throw new ValidationError("Enter a valid report email address.");
  }
  const rawMeeting = cleanText(data.meetingLink, 500);
  let meetingLink = "";
  if (rawMeeting) {
    let parsedMeeting: URL;
    try {
      parsedMeeting = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(rawMeeting) ? rawMeeting : `https://${rawMeeting}`);
    } catch {
      throw new ValidationError("Meeting link must be a valid link, for example https://meet.google.com/...");
    }
    if (parsedMeeting.protocol !== "https:" && parsedMeeting.protocol !== "http:") {
      throw new ValidationError("Meeting link must start with https://.");
    }
    meetingLink = parsedMeeting.href.slice(0, 500);
  }

  const stakeholderRaw = (data.stakeholder ?? {}) as Record<string, unknown>;
  const riskRaw = cleanText(stakeholderRaw.riskTolerance, 10).toLowerCase();
  const stakeholder = {
    primaryStakeholder: cleanText(stakeholderRaw.primaryStakeholder, 160),
    decisionMakers: cleanLines(stakeholderRaw.decisionMakers, 400),
    mission: cleanText(stakeholderRaw.mission, 500),
    goals: cleanLines(stakeholderRaw.goals, 600),
    requirements: cleanLines(stakeholderRaw.requirements, 600),
    constraints: cleanLines(stakeholderRaw.constraints, 500),
    successMetrics: cleanLines(stakeholderRaw.successMetrics, 400),
    timeline: cleanText(stakeholderRaw.timeline, 160),
    budgetAvailable: numberInRange(stakeholderRaw.budgetAvailable ?? 0, 0, 1e15, "Budget available for change"),
    riskTolerance: (riskRaw === "low" || riskRaw === "high" ? riskRaw : "medium") as "low" | "medium" | "high",
    supportNeeds: cleanLines(stakeholderRaw.supportNeeds, 500),
    competitors: cleanText(stakeholderRaw.competitors, 500),
  };

  const rawProducts = Array.isArray(data.products) ? data.products : [];
  if (rawProducts.length < 1) throw new ValidationError("Add at least one product or service.");
  if (rawProducts.length > 40) throw new ValidationError("Use up to 40 products or services.");

  const products: ProductInput[] = rawProducts.map((entry, index) => {
    if (!entry || typeof entry !== "object") throw new ValidationError(`Product ${index + 1} is invalid.`);
    const p = entry as Record<string, unknown>;
    const name = cleanText(p.name, 80);
    if (name.length < 1) throw new ValidationError(`Enter a name for product ${index + 1}.`);
    const id = cleanText(p.id, 60) || crypto.randomUUID();
    return {
      id,
      name,
      unitsSold: numberInRange(p.unitsSold, 0, 1_000_000_000, `${name}: units sold`),
      unitPrice: numberInRange(p.unitPrice, 0, 100_000_000_000, `${name}: price`),
      unitCost: numberInRange(p.unitCost, 0, 100_000_000_000, `${name}: unit cost`),
    };
  });

  const ids = new Set(products.map((p) => p.id));
  if (ids.size !== products.length) {
    products.forEach((p) => (p.id = crypto.randomUUID()));
  }

  const overheadsRaw = (data.overheads ?? {}) as Record<string, unknown>;
  const marketingRaw = (data.marketing ?? {}) as Record<string, unknown>;
  const cashRaw = (data.cash ?? {}) as Record<string, unknown>;
  const financeRaw = (data.finance ?? {}) as Record<string, unknown>;
  const workingCapitalRaw = (data.workingCapital ?? {}) as Record<string, unknown>;
  const goalsRaw = (data.goals ?? {}) as Record<string, unknown>;

  const input: BusinessInput = {
    businessName,
    sector,
    country,
    currency,
    website,
    description,
    contactEmail: rawContactEmail,
    meetingLink,
    stakeholder,
    products,
    overheads: {
      payroll: numberInRange(overheadsRaw.payroll ?? 0, 0, 1e15, "Payroll"),
      rent: numberInRange(overheadsRaw.rent ?? 0, 0, 1e15, "Rent"),
      software: numberInRange(overheadsRaw.software ?? 0, 0, 1e15, "Software"),
      other: numberInRange(overheadsRaw.other ?? 0, 0, 1e15, "Other overheads"),
    },
    marketing: {
      monthlySpend: numberInRange(marketingRaw.monthlySpend ?? 0, 0, 1e15, "Monthly marketing spend"),
      websiteVisitors: numberInRange(marketingRaw.websiteVisitors ?? 0, 0, 1e12, "Website visitors"),
      leads: numberInRange(marketingRaw.leads ?? 0, 0, 1e12, "Leads"),
      newCustomers: numberInRange(marketingRaw.newCustomers ?? 0, 0, 1e12, "New customers"),
      orders: numberInRange(marketingRaw.orders ?? 0, 0, 1e12, "Orders"),
      returningCustomers: numberInRange(marketingRaw.returningCustomers ?? 0, 0, 1e12, "Returning customers"),
    },
    cash: {
      cashBalance: numberInRange(cashRaw.cashBalance ?? 0, 0, 1e15, "Cash balance"),
      previousMonthRevenue: numberInRange(
        cashRaw.previousMonthRevenue ?? 0,
        0,
        1e15,
        "Previous month revenue",
      ),
    },
    finance: {
      loanBalance: numberInRange(financeRaw.loanBalance ?? 0, 0, 1e15, "Loan balance"),
      annualInterestRatePct: numberInRange(
        financeRaw.annualInterestRatePct ?? 0,
        0,
        100,
        "Annual interest rate",
      ),
      monthlyLoanPayment: numberInRange(
        financeRaw.monthlyLoanPayment ?? 0,
        0,
        1e15,
        "Monthly loan repayment",
      ),
      monthlyDepreciation: numberInRange(
        financeRaw.monthlyDepreciation ?? 0,
        0,
        1e15,
        "Monthly depreciation",
      ),
      taxRatePct: numberInRange(financeRaw.taxRatePct ?? 0, 0, 100, "Tax rate"),
      monthlyCapex: numberInRange(financeRaw.monthlyCapex ?? 0, 0, 1e15, "Monthly capex"),
      otherMonthlyIncome: numberInRange(financeRaw.otherMonthlyIncome ?? 0, 0, 1e15, "Other monthly income"),
    },
    workingCapital: {
      inventory: numberInRange(workingCapitalRaw.inventory ?? 0, 0, 1e15, "Inventory"),
      receivables: numberInRange(workingCapitalRaw.receivables ?? 0, 0, 1e15, "Receivables"),
      payables: numberInRange(workingCapitalRaw.payables ?? 0, 0, 1e15, "Payables"),
    },
    goals: {
      monthlyRevenueTarget: numberInRange(goalsRaw.monthlyRevenueTarget ?? 0, 0, 1e15, "Monthly revenue target"),
      ownerDrawings: numberInRange(goalsRaw.ownerDrawings ?? 0, 0, 1e15, "Owner drawings"),
    },
  };

  const totalRevenue = products.reduce((sum, p) => sum + p.unitsSold * p.unitPrice, 0);
  if (totalRevenue <= 0) {
    throw new ValidationError(
      "Add at least one product with units sold and a price above zero, so the analyst has revenue to work with.",
    );
  }

  return input;
}

export function validateEmail(value: unknown): string {
  const email = cleanText(value, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new ValidationError("Enter a valid email address.");
  return email;
}

export function validatePassword(value: unknown): string {
  if (typeof value !== "string") throw new ValidationError("Password is required.");
  if (value.length < 8) throw new ValidationError("Password must have at least 8 characters.");
  if (value.length > 200) throw new ValidationError("Password is too long.");
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    throw new ValidationError("Password must include at least one letter and one number.");
  }
  return value;
}

export function validateName(value: unknown): string {
  const name = cleanText(value, 70);
  if (name.length < 2) throw new ValidationError("Enter your name with at least 2 characters.");
  return name;
}

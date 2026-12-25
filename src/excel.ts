import * as XLSX from "xlsx";
import { SECTORS, emptyInput, withInputDefaults, type BusinessInput, type ProductInput, type Sector } from "../shared/types";

const SUMMARY_ROWS: { key: string; label: string }[] = [
  { key: "businessName", label: "Business name" },
  { key: "sector", label: "Sector" },
  { key: "country", label: "Country" },
  { key: "currency", label: "Currency" },
  { key: "website", label: "Website" },
  { key: "description", label: "Description" },
  { key: "contactEmail", label: "Report email" },
  { key: "meetingLink", label: "Meeting link" },
  { key: "payroll", label: "Payroll" },
  { key: "rent", label: "Rent and utilities" },
  { key: "software", label: "Software" },
  { key: "other", label: "Other overheads" },
  { key: "cashBalance", label: "Cash in bank" },
  { key: "previousMonthRevenue", label: "Previous month revenue" },
  { key: "monthlySpend", label: "Monthly marketing spend" },
  { key: "websiteVisitors", label: "Website visitors" },
  { key: "leads", label: "Leads" },
  { key: "newCustomers", label: "New customers" },
  { key: "orders", label: "Orders" },
  { key: "returningCustomers", label: "Returning customers" },
  { key: "loanBalance", label: "Loan balance" },
  { key: "annualInterestRatePct", label: "Annual interest rate %" },
  { key: "monthlyLoanPayment", label: "Monthly loan repayment" },
  { key: "monthlyDepreciation", label: "Monthly depreciation" },
  { key: "taxRatePct", label: "Tax rate %" },
  { key: "monthlyCapex", label: "Monthly capex" },
  { key: "otherMonthlyIncome", label: "Other monthly income" },
  { key: "inventory", label: "Inventory value" },
  { key: "receivables", label: "Receivables" },
  { key: "payables", label: "Payables" },
  { key: "monthlyRevenueTarget", label: "Monthly revenue target" },
  { key: "ownerDrawings", label: "Owner drawings" },
];

export function downloadExcelTemplate(input: BusinessInput): void {
  const wb = XLSX.utils.book_new();
  const summary = XLSX.utils.aoa_to_sheet([["Field", "Value"], ...SUMMARY_ROWS.map((r) => [r.label, readSummaryValue(input, r.key)])]);
  summary["!cols"] = [{ wch: 30 }, { wch: 46 }];
  XLSX.utils.book_append_sheet(wb, summary, "Business");

  const products = [
    ["Name", "Units sold / month", "Price per unit", "Unit cost per unit"],
    ...input.products.map((p) => [p.name, p.unitsSold, p.unitPrice, p.unitCost]),
  ];
  const productsSheet = XLSX.utils.aoa_to_sheet(products);
  productsSheet["!cols"] = [{ wch: 28 }, { wch: 18 }, { wch: 18 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, productsSheet, "Products");

  const guide = XLSX.utils.aoa_to_sheet([
    ["How to use this file"],
    ["1. Fill the Products sheet. One row per product or service."],
    ["2. Fill the Business sheet. Use monthly numbers in your currency."],
    ["3. Leave unknown cells at 0. The report will flag the gap."],
    ["4. Save as .xlsx or .csv and upload it in Busyness."],
    ["Your file is parsed in your browser. It is not uploaded as a file."],
  ]);
  guide["!cols"] = [{ wch: 96 }];
  XLSX.utils.book_append_sheet(wb, guide, "Read me");

  XLSX.writeFile(wb, "busyness-input-template.xlsx");
}

function readSummaryValue(input: BusinessInput, key: string): string | number {
  switch (key) {
    case "businessName": return input.businessName;
    case "sector": return input.sector;
    case "country": return input.country;
    case "currency": return input.currency;
    case "website": return input.website;
    case "description": return input.description;
    case "contactEmail": return input.contactEmail;
    case "meetingLink": return input.meetingLink;
    case "payroll": return input.overheads.payroll;
    case "rent": return input.overheads.rent;
    case "software": return input.overheads.software;
    case "other": return input.overheads.other;
    case "cashBalance": return input.cash.cashBalance;
    case "previousMonthRevenue": return input.cash.previousMonthRevenue;
    case "monthlySpend": return input.marketing.monthlySpend;
    case "websiteVisitors": return input.marketing.websiteVisitors;
    case "leads": return input.marketing.leads;
    case "newCustomers": return input.marketing.newCustomers;
    case "orders": return input.marketing.orders;
    case "returningCustomers": return input.marketing.returningCustomers;
    case "loanBalance": return input.finance.loanBalance;
    case "annualInterestRatePct": return input.finance.annualInterestRatePct;
    case "monthlyLoanPayment": return input.finance.monthlyLoanPayment;
    case "monthlyDepreciation": return input.finance.monthlyDepreciation;
    case "taxRatePct": return input.finance.taxRatePct;
    case "monthlyCapex": return input.finance.monthlyCapex;
    case "otherMonthlyIncome": return input.finance.otherMonthlyIncome;
    case "inventory": return input.workingCapital.inventory;
    case "receivables": return input.workingCapital.receivables;
    case "payables": return input.workingCapital.payables;
    case "monthlyRevenueTarget": return input.goals.monthlyRevenueTarget;
    case "ownerDrawings": return input.goals.ownerDrawings;
    default: return "";
  }
}

function normalizeKey(value: unknown): string {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

const KEY_ALIASES: Record<string, string[]> = {
  businessName: ["businessname", "companyname", "company", "name"],
  sector: ["sector", "industry"],
  country: ["country", "market", "countrymarket"],
  currency: ["currency", "currencycode"],
  website: ["website", "websitelink", "url", "site"],
  description: ["description", "whatdoesthebusinesssell", "about", "businessdescription"],
  contactEmail: ["reportemail", "contactemail", "email", "owneremail"],
  meetingLink: ["meetinglink", "yourmeetinglink", "bookinglink", "calendly"],
  payroll: ["payroll", "payrollandsalaries", "salaries", "wages"],
  rent: ["rentandutilities", "rent", "utilities"],
  software: ["softwareandsubscriptions", "software", "subscriptions"],
  other: ["otheroverheads", "otheroverhead", "other"],
  cashBalance: ["cashinthebank", "cashinbank", "cashbalance", "cash"],
  previousMonthRevenue: ["lastmonthsrevenue", "previousmonthrevenue", "lastmonthrevenue", "priorrevenue"],
  monthlySpend: ["monthlymarketingspend", "marketingspend", "adspend", "monthlyspend"],
  websiteVisitors: ["websitevisitorssessions", "websitevisitors", "visitors", "sessions", "traffic"],
  leads: ["leads", "enquiries", "inquiries"],
  newCustomers: ["newcustomers", "newclients"],
  orders: ["orderstransactions", "orders", "transactions", "order"],
  returningCustomers: ["returningcustomers", "repeatcustomers"],
  loanBalance: ["loanbalance", "totalloan", "loan", "debt"],
  annualInterestRatePct: ["annualinterestrate", "annualinterestratepct", "interestrate", "interestratepct"],
  monthlyLoanPayment: ["monthlyloanrepayment", "monthlyloanpayment", "loanrepayment", "emi"],
  monthlyDepreciation: ["monthlydepreciation", "depreciation"],
  taxRatePct: ["taxrateonprofit", "taxratepct", "taxrate", "tax"],
  monthlyCapex: ["monthlycapex", "capex", "capitalexpenditure"],
  otherMonthlyIncome: ["othermonthlyincome", "otherincome"],
  inventory: ["inventoryvalue", "inventory", "stock", "stockvalue"],
  receivables: ["receivables", "accountsreceivable", "arrears"],
  payables: ["payables", "accountspayable"],
  monthlyRevenueTarget: ["monthlyrevenuetarget", "revenuetarget", "targetrevenue", "salestarget"],
  ownerDrawings: ["ownerdrawings", "drawings", "ownersalary", "ownerpay"],
};

function keyFor(label: unknown): string | null {
  const n = normalizeKey(label);
  if (!n) return null;
  for (const [key, aliases] of Object.entries(KEY_ALIASES)) {
    if (key === "other") continue;
    if (aliases.includes(n)) return key;
  }
  if (["other", "otheroverheads", "othercosts"].includes(n)) return "other";
  return null;
}

function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? Math.max(0, value) : 0;
  if (typeof value === "string") {
    const cleaned = value.replace(/[^0-9.\-]/g, "");
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }
  return 0;
}

function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

export async function parseBusinessWorkbook(file: File, current: BusinessInput): Promise<{ input: BusinessInput; notes: string[] }> {
  if (file.size > 8 * 1024 * 1024) {
    throw new Error("That file is larger than 8 MB. Remove extra sheets and try again.");
  }
  if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
    throw new Error("Upload an Excel file (.xlsx, .xls) or a CSV file.");
  }
  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  } catch {
    throw new Error("Could not read this file. Save it as .xlsx or .csv and try again.");
  }
  const data = structuredClone(withInputDefaults(current));
  const notes: string[] = [];
  const unrecognized: string[] = [];
  let recognized = 0;

  const productsSheetName = wb.SheetNames.find((n) => normalizeKey(n).includes("product"));
  const productSheet = productsSheetName ? wb.Sheets[productsSheetName] : null;

  // Parse every sheet for label/value rows (Business sheet or user's own sheets).
  for (const name of wb.SheetNames) {
    if (productSheet && name === productsSheetName) continue;
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, blankrows: false, defval: "" });
    for (const row of rows) {
      if (!Array.isArray(row) || row.length < 2) continue;
      const key = keyFor(row[0]);
      if (!key) {
        const label = toText(row[0]);
        if (label && !unrecognized.includes(label)) unrecognized.push(label);
        continue;
      }
      const raw = row[1];
      if (raw === "" || raw === null || raw === undefined) continue;
      if (key === "sector") {
        const sector = SECTORS.find((s) => normalizeKey(s) === normalizeKey(raw) || normalizeKey(s).includes(normalizeKey(raw)));
        if (sector) data.sector = sector;
        else notes.push(`Sector "${toText(raw)}" was not recognized. It kept the previous sector.`);
        recognized += 1;
        continue;
      }
      if (["businessName", "country", "currency", "website", "description", "contactEmail", "meetingLink"].includes(key)) {
        const text = toText(raw).slice(0, key === "description" ? 700 : 300);
        if (key === "currency") data.currency = text.toUpperCase().slice(0, 3);
        else if (key === "businessName") data.businessName = text;
        else if (key === "country") data.country = text;
        else if (key === "website") data.website = text;
        else if (key === "description") data.description = text;
        else if (key === "contactEmail") data.contactEmail = text;
        else if (key === "meetingLink") data.meetingLink = text;
      } else {
        const n = toNumber(raw);
        switch (key) {
          case "payroll": data.overheads.payroll = n; break;
          case "rent": data.overheads.rent = n; break;
          case "software": data.overheads.software = n; break;
          case "other": data.overheads.other = n; break;
          case "cashBalance": data.cash.cashBalance = n; break;
          case "previousMonthRevenue": data.cash.previousMonthRevenue = n; break;
          case "monthlySpend": data.marketing.monthlySpend = n; break;
          case "websiteVisitors": data.marketing.websiteVisitors = n; break;
          case "leads": data.marketing.leads = n; break;
          case "newCustomers": data.marketing.newCustomers = n; break;
          case "orders": data.marketing.orders = n; break;
          case "returningCustomers": data.marketing.returningCustomers = n; break;
          case "loanBalance": data.finance.loanBalance = n; break;
          case "annualInterestRatePct": data.finance.annualInterestRatePct = n; break;
          case "monthlyLoanPayment": data.finance.monthlyLoanPayment = n; break;
          case "monthlyDepreciation": data.finance.monthlyDepreciation = n; break;
          case "taxRatePct": data.finance.taxRatePct = n; break;
          case "monthlyCapex": data.finance.monthlyCapex = n; break;
          case "otherMonthlyIncome": data.finance.otherMonthlyIncome = n; break;
          case "inventory": data.workingCapital.inventory = n; break;
          case "receivables": data.workingCapital.receivables = n; break;
          case "payables": data.workingCapital.payables = n; break;
          case "monthlyRevenueTarget": data.goals.monthlyRevenueTarget = n; break;
          case "ownerDrawings": data.goals.ownerDrawings = n; break;
        }
      }
      recognized += 1;
    }
  }

  // Parse products from the Products sheet or the first sheet with matching headers.
  let productRows: unknown[][] | null = null;
  if (productSheet) {
    productRows = XLSX.utils.sheet_to_json<unknown[]>(productSheet, { header: 1, blankrows: false, defval: "" });
  } else {
    for (const name of wb.SheetNames) {
      const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, blankrows: true, defval: "" });
      const header = (rows[0] || []).map(normalizeKey);
      if (header.some((h) => h.includes("price")) && header.some((h) => h.includes("cost"))) {
        productRows = rows;
        break;
      }
    }
  }

  if (productRows && productRows.length > 1) {
    const headerRow = productRows[0].map(normalizeKey);
    const findCol = (tests: string[]) => headerRow.findIndex((h) => tests.some((t) => h.includes(t)));
    const nameCol = findCol(["name", "product", "item", "service"]);
    const unitsCol = findCol(["unitssold", "units", "qty", "quantity", "sold", "volume"]);
    const priceCol = findCol(["price", "rate", "revenueper"]);
    const costCol = findCol(["unitcost", "cost", "cogs", "expense"]);
    if (nameCol >= 0 && priceCol >= 0) {
      const parsed: ProductInput[] = [];
      for (const row of productRows.slice(1)) {
        const name = toText(row[nameCol]);
        if (!name) continue;
        parsed.push({
          id: crypto.randomUUID(),
          name: name.slice(0, 80),
          unitsSold: unitsCol >= 0 ? toNumber(row[unitsCol]) : 0,
          unitPrice: toNumber(row[priceCol]),
          unitCost: costCol >= 0 ? toNumber(row[costCol]) : 0,
        });
      }
      if (parsed.length > 0) {
        data.products = parsed.slice(0, 40);
        notes.push(`${parsed.length} product${parsed.length === 1 ? "" : "s"} loaded from the sheet.`);
        recognized += parsed.length;
      }
    }
  }

  if (unrecognized.length > 0) {
    notes.push(`Skipped unrecognized fields: ${unrecognized.slice(0, 8).join(", ")}${unrecognized.length > 8 ? "…" : ""}. Map them manually if needed.`);
  }
  if (recognized === 0) {
    throw new Error("No Busyness fields were found. Download the template and keep the sheet names or field labels.");
  }
  notes.unshift(`Loaded ${recognized} data point${recognized === 1 ? "" : "s"} from ${file.name}. Check every step before you continue.`);
  return { input: data, notes };
}

export function blankWorkbookInput(): BusinessInput {
  return emptyInput();
}

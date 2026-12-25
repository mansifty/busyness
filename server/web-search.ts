import { scanWebsite } from "./website";

export interface SearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface WebSearchResult {
  query: string;
  results: SearchResult[];
  searchedAt: string;
  source: "brave" | "serper" | "duckduckgo" | "fallback";
}

// Free search APIs that require API keys.
const BRAVE_API_KEY = process.env.BRAVE_SEARCH_API_KEY || "";
const SERPER_API_KEY = process.env.SERPER_API_KEY || "";

async function searchBrave(query: string): Promise<SearchResult[]> {
  if (!BRAVE_API_KEY) return [];
  try {
    const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`;
    const response = await fetch(url, {
      headers: {
        "Accept": "application/json",
        "X-Subscription-Token": BRAVE_API_KEY,
      },
    });
    if (!response.ok) return [];
    const data = await response.json();
    const results: SearchResult[] = [];
    for (const r of data.web?.results || []) {
      results.push({
        title: r.title || "",
        url: r.url || "",
        snippet: r.description || "",
        source: "brave",
      });
    }
    return results;
  } catch {
    return [];
  }
}

async function searchSerper(query: string): Promise<SearchResult[]> {
  if (!SERPER_API_KEY) return [];
  try {
    const response = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: {
        "X-API-KEY": SERPER_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ q: query, num: 5 }),
    });
    if (!response.ok) return [];
    const data = await response.json();
    const results: SearchResult[] = [];
    for (const r of data.organic || []) {
      results.push({
        title: r.title || "",
        url: r.link || "",
        snippet: r.snippet || "",
        source: "serper",
      });
    }
    return results;
  } catch {
    return [];
  }
}

// Fallback: fetch known industry data pages.
async function searchFallback(sector: string, country: string): Promise<SearchResult[]> {
  const urls: { url: string; title: string }[] = [];

  // Industry-specific data sources.
  const sectorUrls: Record<string, string[]> = {
    "Retail & E-commerce": [
      "https://www.census.gov/retail/marts/www/marts_current.html",
    ],
    "Food & Restaurant": [
      "https://restaurant.org/research-and-media/research/industry-statistics/",
    ],
    "SaaS & Technology": [
      "https://saas-capital.com/blog-posts/spending-benchmarks-for-private-b2b-saas-companies/",
    ],
    "Healthcare & Wellness": [
      "https://www.census.gov/services/qss/qss-current.pdf",
    ],
  };

  const urlsToFetch = sectorUrls[sector] || [];
  const results: SearchResult[] = [];

  for (const url of urlsToFetch.slice(0, 2)) {
    try {
      const snapshot = await scanWebsite(url);
      if (snapshot.scanned && snapshot.bodyText) {
        results.push({
          title: snapshot.title || sector,
          url,
          snippet: snapshot.bodyText.slice(0, 300),
          source: "fallback",
        });
      }
    } catch {
      // Skip failed fetches.
    }
  }

  return results;
}

export async function searchWeb(query: string, sector: string, country: string): Promise<WebSearchResult> {
  // Try Brave first, then Serper, then fallback.
  let results = await searchBrave(query);
  let source: WebSearchResult["source"] = "brave";

  if (results.length === 0) {
    results = await searchSerper(query);
    source = "serper";
  }

  if (results.length === 0) {
    results = await searchFallback(sector, country);
    source = "fallback";
  }

  return {
    query,
    results,
    searchedAt: new Date().toISOString(),
    source,
  };
}

export async function searchIndustryData(sector: string, country: string): Promise<WebSearchResult> {
  const query = `${sector} industry benchmarks margin pricing regulations ${country} 2026`;
  return searchWeb(query, sector, country);
}

export async function searchCompetitorPricing(competitorName: string, sector: string): Promise<WebSearchResult> {
  const query = `${competitorName} ${sector} pricing plans cost 2026`;
  return searchWeb(query, sector, "US");
}

export async function searchRegulations(sector: string, country: string): Promise<WebSearchResult> {
  const query = `${sector} business regulations compliance ${country} 2026`;
  return searchWeb(query, sector, country);
}

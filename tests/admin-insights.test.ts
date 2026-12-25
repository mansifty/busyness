import { describe, expect, test } from "bun:test";
import { computeAdminInsights } from "../server/admin-insights";
import type { AdminClient } from "../shared/types";

function makeClient(overrides: Partial<AdminClient> = {}): AdminClient {
  return {
    id: "test-id",
    name: "Test Business",
    sector: "Retail & E-commerce",
    country: "United States",
    currency: "USD",
    ownerName: "Test Owner",
    ownerEmail: "test@example.com",
    ownerId: "owner-1",
    accessTier: "diagnostic",
    paid: true,
    planName: "diagnostic",
    paidAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    autoRenew: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("computeAdminInsights", () => {
  test("empty clients list", () => {
    const result = computeAdminInsights([]);
    expect(result.total).toBe(0);
    expect(result.paid).toBe(0);
    expect(result.locked).toBe(0);
    expect(result.payingRatio).toBe(0);
    expect(result.revenuePotential).toBe(0);
    expect(result.retentionRisk).toBe(0);
    expect(result.topSector).toBeNull();
  });

  test("single paid client", () => {
    const clients = [makeClient()];
    const result = computeAdminInsights(clients);
    expect(result.total).toBe(1);
    expect(result.paid).toBe(1);
    expect(result.locked).toBe(0);
    expect(result.payingRatio).toBe(100);
    expect(result.revenuePotential).toBe(0);
  });

  test("locked clients increase revenue potential", () => {
    const clients = [
      makeClient({ paid: false, accessTier: "locked" }),
      makeClient({ paid: false, accessTier: "locked" }),
    ];
    const result = computeAdminInsights(clients);
    expect(result.locked).toBe(2);
    expect(result.revenuePotential).toBe(994);
    expect(result.payingRatio).toBe(0);
  });

  test("expired client counted", () => {
    const clients = [
      makeClient({ expiresAt: new Date(Date.now() - 1000).toISOString() }),
    ];
    const result = computeAdminInsights(clients);
    expect(result.expired).toBe(1);
    expect(result.retentionRisk).toBe(1);
  });

  test("expiring soon counted", () => {
    const clients = [
      makeClient({ expiresAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString() }),
    ];
    const result = computeAdminInsights(clients);
    expect(result.expiringSoon).toBe(1);
    expect(result.retentionRisk).toBe(1);
  });

  test("top sector computed", () => {
    const clients = [
      makeClient({ sector: "Retail & E-commerce" }),
      makeClient({ sector: "Retail & E-commerce" }),
      makeClient({ sector: "SaaS & Technology" }),
    ];
    const result = computeAdminInsights(clients);
    expect(result.topSector?.name).toBe("Retail & E-commerce");
    expect(result.topSector?.count).toBe(2);
  });

  test("diagnosed issues generated for locked clients", () => {
    const clients = [makeClient({ paid: false, accessTier: "locked" })];
    const result = computeAdminInsights(clients);
    expect(result.diagnosedIssues.length).toBeGreaterThan(0);
    expect(result.diagnosedIssues.some((d) => d.includes("locked"))).toBe(true);
  });

  test("next steps and ai upgrades are non-empty", () => {
    const result = computeAdminInsights([makeClient()]);
    expect(result.nextSteps.length).toBeGreaterThan(0);
    expect(result.aiUpgrades.length).toBeGreaterThan(0);
  });
});

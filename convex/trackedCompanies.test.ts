/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function setupTrackedCompanyFixture() {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|tracked-user",
    name: "Tracked User",
  });

  await identity.mutation(api.users.upsertUser, {});

  const companyId = await t.run(async (ctx) => {
    return await ctx.db.insert("companies", {
      name: "Trackable Inc",
      industry: "SaaS",
      description: "Test company",
      logoUrl: "https://example.com/logo.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 0,
      isSpotlight: false,
      tags: ["SaaS"],
    });
  });

  return { t, identity, companyId };
}

test("track increments followerCount and no-ops on double-track", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();

  await identity.mutation(api.trackedCompanies.track, { companyId });
  await identity.mutation(api.trackedCompanies.track, { companyId });

  const tracked = await identity.query(api.trackedCompanies.listTrackedByMe, {});
  expect(tracked).toHaveLength(1);
  expect(tracked[0]?.name).toBe("Trackable Inc");
  expect(tracked[0]?.followerCount).toBe(1);

  const company = await t.query(api.companies.getById, { companyId });
  expect(company?.followerCount).toBe(1);
});

test("untrack decrements followerCount and no-ops when not tracked", async () => {
  const { t, identity, companyId } = await setupTrackedCompanyFixture();

  await identity.mutation(api.trackedCompanies.track, { companyId });
  await identity.mutation(api.trackedCompanies.untrack, { companyId });
  await identity.mutation(api.trackedCompanies.untrack, { companyId });

  const tracked = await identity.query(api.trackedCompanies.listTrackedByMe, {});
  expect(tracked).toHaveLength(0);

  const company = await t.query(api.companies.getById, { companyId });
  expect(company?.followerCount).toBe(0);
});

/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

async function setupAlertsFixture() {
  const t = convexTest(schema, modules);
  const identity = t.withIdentity({
    tokenIdentifier: "token|alerts-user",
    name: "Alerts User",
  });

  await identity.mutation(api.users.upsertUser, {});
  const me = await identity.query(api.users.getMe, {});
  if (!me) {
    throw new Error("Expected user to exist");
  }

  const { companyId, jobId, alertIdUnread, alertIdRead } = await t.run(async (ctx) => {
    const companyId = await ctx.db.insert("companies", {
      name: "Alert Co",
      industry: "Fintech",
      description: "Alert fixture company",
      logoUrl: "https://example.com/logo.png",
      location: "Remote",
      followerCount: 0,
      openRoleCount: 1,
      isSpotlight: false,
      tags: ["Fintech"],
    });

    const jobId = await ctx.db.insert("jobs", {
      companyId,
      title: "Product Manager",
      description: "Lead product execution",
      requirements: "5+ years PM experience",
      location: "Remote",
      salaryRange: "$150k-$190k",
      employmentType: "Full-time",
      applicationUrl: "https://example.com/jobs/pm",
    });

    const alertIdUnread = await ctx.db.insert("jobAlerts", {
      userId: me._id,
      jobId,
      companyId,
      relevanceScore: 88,
      matchReasons: ["Your target role aligns with this position"],
      isRead: false,
    });

    const alertIdRead = await ctx.db.insert("jobAlerts", {
      userId: me._id,
      jobId,
      companyId,
      relevanceScore: 72,
      matchReasons: ["Your skill in SQL is directly mentioned in this role"],
      isRead: true,
    });

    return { companyId, jobId, alertIdUnread, alertIdRead };
  });

  return { t, identity, companyId, jobId, alertIdUnread, alertIdRead };
}

test("markRead sets isRead to true", async () => {
  const { identity, alertIdUnread } = await setupAlertsFixture();

  await identity.mutation(api.jobAlerts.markRead, { alertId: alertIdUnread });

  const unread = await identity.query(api.jobAlerts.listMyUnreadAlerts, {});
  expect(
    unread.find((alert: (typeof unread)[number]) => alert._id === alertIdUnread),
  ).toBeUndefined();
});

test("listMyUnreadAlerts excludes read alerts", async () => {
  const { identity, alertIdUnread, alertIdRead } = await setupAlertsFixture();

  const unread = await identity.query(api.jobAlerts.listMyUnreadAlerts, {});
  const unreadIds = unread.map((alert: (typeof unread)[number]) => alert._id);

  expect(unreadIds).toContain(alertIdUnread);
  expect(unreadIds).not.toContain(alertIdRead);
});

test("getAlertCounts returns correct total and unread counts", async () => {
  const { identity } = await setupAlertsFixture();

  const counts = await identity.query(api.jobAlerts.getAlertCounts, {});
  expect(counts).toEqual({ total: 2, unread: 1 });
});

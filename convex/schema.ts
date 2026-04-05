import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    role: v.optional(v.union(v.literal("user"), v.literal("admin"))),
    name: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    email: v.optional(v.string()),
    avatarUrl: v.optional(v.string()),
    targetJobTitle: v.optional(v.string()),
    targetRoleKey: v.optional(v.string()),
    degree: v.optional(v.string()),
    positionLevel: v.optional(
      v.union(
        v.literal("intern"),
        v.literal("junior"),
        v.literal("mid"),
        v.literal("senior"),
      ),
    ),
    skills: v.optional(v.array(v.string())),
    locationPreference: v.optional(
      v.union(v.literal("remote"), v.literal("hybrid"), v.literal("onsite")),
    ),
    locationCity: v.optional(v.string()),
    locationCountry: v.optional(v.string()),
    generatedCrawlKeys: v.optional(v.array(v.string())),
    expoPushToken: v.optional(v.string()),
    emailNotificationsEnabled: v.optional(v.boolean()),
  }).index("by_token_identifier", ["tokenIdentifier"]),

  companies: defineTable({
    name: v.string(),
    industry: v.string(),
    description: v.string(),
    logoUrl: v.optional(v.string()),
    location: v.optional(v.string()),
    careerPageUrl: v.optional(v.string()),
    followerCount: v.number(),
    openRoleCount: v.number(),
    isSpotlight: v.boolean(),
    tags: v.array(v.string()),
  })
    .index("by_name", ["name"])
    .searchIndex("search_companies", {
      searchField: "name",
      filterFields: ["industry"],
    }),

  jobs: defineTable({
    companyId: v.id("companies"),
    crawlKey: v.optional(v.string()),
    title: v.string(),
    description: v.string(),
    requirements: v.string(),
    location: v.string(),
    salaryRange: v.optional(v.string()),
    employmentType: v.string(),
    applicationUrl: v.string(),
  })
    .index("by_company", ["companyId"])
    .index("by_crawl_key", ["crawlKey"]),

  trackedCompanies: defineTable({
    userId: v.id("users"),
    companyId: v.id("companies"),
    crawlKey: v.string(),
  })
    .index("by_company", ["companyId"])
    .index("by_user", ["userId"])
    .index("by_user_and_company", ["userId", "companyId"])
    .index("by_crawl_key", ["crawlKey"]),

  jobAlerts: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    companyId: v.id("companies"),
    relevanceScore: v.number(),
    matchReasons: v.array(v.string()),
    isRead: v.boolean(),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_read", ["userId", "isRead"])
    .index("by_user_and_job", ["userId", "jobId"]),

  emailNotifications: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
    companyId: v.id("companies"),
    status: v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("failed"),
    ),
    providerMessageId: v.optional(v.string()),
    lastError: v.optional(v.string()),
    lastAttemptAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_status", ["status"])
    .index("by_user_and_job", ["userId", "jobId"]),

  savedJobs: defineTable({
    userId: v.id("users"),
    jobId: v.id("jobs"),
  })
    .index("by_user", ["userId"])
    .index("by_user_and_job", ["userId", "jobId"]),

  targetRoles: defineTable({
    key: v.string(),
    label: v.string(),
    normalizedLabel: v.string(),
    createdByUserId: v.id("users"),
  })
    .index("by_key", ["key"])
    .index("by_normalized_label", ["normalizedLabel"]),

  crawlOptimisation: defineTable({
    companyId: v.id("companies"),
    companyName: v.string(),
    crawlKey: v.string(),
    crawlurl: v.string(),
    targetRole: v.string(),
    position: v.string(),
    locationPreference: v.string(),
    city: v.string(),
    country: v.string(),
  })
    .index("by_company_id", ["companyId"])
    .index("by_companyname", ["companyName"])
    .index("by_crawl_key", ["crawlKey"]),

  crawlQueue: defineTable({
    crawlKey: v.string(),
    companyId: v.id("companies"),
    status: v.union(
      v.literal("pending"),
      v.literal("running"),
      v.literal("completed"),
      v.literal("failed"),
      v.literal("cancelled"),
    ),
    attempt: v.number(),
    nextRunAt: v.number(),
    lockedAt: v.union(v.number(), v.null()),
    workerId: v.union(v.string(), v.null()),
    lastError: v.union(v.string(), v.null()),
    lastRunAt: v.union(v.number(), v.null()),
    resultCount: v.union(v.number(), v.null()),
  })
    .index("by_crawl_key", ["crawlKey"])
    .index("by_status_and_nextRunAt", ["status", "nextRunAt"])
    .index("by_company_id", ["companyId"]),
});

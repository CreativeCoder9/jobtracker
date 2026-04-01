import { v } from "convex/values";
import { query } from "./_generated/server";

export const list = query({
  args: {
    industry: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const companies = [];

    for await (const company of ctx.db.query("companies").withIndex("by_name")) {
      if (args.industry && company.industry !== args.industry) {
        continue;
      }
      companies.push(company);
      if (companies.length >= 50) {
        break;
      }
    }

    return companies;
  },
});

export const search = query({
  args: {
    query: v.string(),
  },
  handler: async (ctx, args) => {
    const normalized = args.query.trim();
    if (!normalized) {
      return await ctx.db.query("companies").withIndex("by_name").take(20);
    }

    return await ctx.db
      .query("companies")
      .withSearchIndex("search_companies", (q) => q.search("name", normalized))
      .take(20);
  },
});

export const getById = query({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.companyId);
  },
});

export const getSpotlight = query({
  args: {},
  handler: async (ctx) => {
    for await (const company of ctx.db.query("companies").withIndex("by_name")) {
      if (company.isSpotlight) {
        return company;
      }
    }
    return null;
  },
});

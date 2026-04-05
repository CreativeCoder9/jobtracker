import { v } from "convex/values";
import { query } from "./_generated/server";
import { internalMutation, internalQuery } from "./_generated/server";

const INDUSTRY_BY_COMPANY: Record<string, string> = {
  Accenture: "IT Services & Consulting",
  Adidas: "Apparel & Footwear",
  Adobe: "Software",
  Aldi: "Retail - Grocery",
  Allianz: "Insurance",
  Amazon: "E-commerce & Cloud",
  "American Express": "Financial Services",
  Apple: "Consumer Electronics",
  "AT and T": "Telecommunications",
  "Bank of America": "Banking",
  Barilla: "Food & Beverage",
  BMW: "Automotive",
  Bosch: "Industrial Engineering",
  Canon: "Imaging & Electronics",
  Caterpillar: "Heavy Equipment",
  Chanel: "Luxury Goods",
  Chase: "Banking",
  Cisco: "Networking & Cybersecurity",
  Citibank: "Banking",
  "Coca Cola": "Food & Beverage",
  Costco: "Retail - Warehouse",
  Danone: "Food & Beverage",
  "Dell Technologies": "Computer Hardware",
  Deloitte: "Professional Services",
  Disney: "Media & Entertainment",
  Doritos: "Food & Beverage",
  "Dr Pepper": "Food & Beverage",
  EY: "Professional Services",
  Facebook: "Social Media",
  FedEx: "Logistics",
  Ferrari: "Automotive",
  Ford: "Automotive",
  Gatorade: "Food & Beverage",
  "General Electric": "Industrial Engineering",
  Google: "Internet & Software",
  "Harley Davidson": "Automotive",
  "Hermes Paris": "Luxury Goods",
  "Hilton Hotels and Resorts": "Hospitality",
  Honda: "Automotive",
  HP: "Computer Hardware",
  HSBC: "Banking",
  Huawei: "Telecommunications & Electronics",
  IBM: "IT Services & Software",
  IKEA: "Retail - Furniture",
  Instagram: "Social Media",
  Intel: "Semiconductors",
  "JP Morgan": "Banking",
  Kelloggs: "Food & Beverage",
  "Kentucky Fried Chicken": "Restaurants (QSR)",
  Lays: "Food & Beverage",
  Lego: "Toys",
  LOreal: "Beauty & Personal Care",
  "Louis Vuitton": "Luxury Goods",
  Lowes: "Home Improvement Retail",
  Marlboro: "Tobacco",
  "Marriott International": "Hospitality",
  MasterCard: "Payments",
  McDonalds: "Restaurants (QSR)",
  "Mercedes Benz": "Automotive",
  Microsoft: "Software",
  "Monster Energy": "Food & Beverage",
  Nescafe: "Food & Beverage",
  Nestle: "Food & Beverage",
  Netflix: "Media & Entertainment",
  Nike: "Apparel & Footwear",
  Nintendo: "Gaming",
  "Nongfu Spring": "Food & Beverage",
  Nvidia: "Semiconductors",
  Oracle: "Software",
  PayPal: "Payments",
  Pepsi: "Food & Beverage",
  Porsche: "Automotive",
  PwC: "Professional Services",
  "Red Bull": "Food & Beverage",
  Rolex: "Luxury Goods",
  "Rolls Royce": "Aerospace & Engineering",
  Salesforce: "Software",
  Samsung: "Consumer Electronics",
  Santander: "Banking",
  SAP: "Enterprise Software",
  Siemens: "Industrial Engineering",
  Sony: "Consumer Electronics",
  Starbucks: "Food & Beverage",
  "Synchrony Financial": "Financial Services",
  "The Home Depot": "Home Improvement Retail",
  TikTok: "Social Media",
  "T Mobile": "Telecommunications",
  Toyota: "Automotive",
  "Tyson Foods": "Food Processing",
  "Uni President": "Food & Beverage",
  UPS: "Logistics",
  Verizon: "Telecommunications",
  Visa: "Payments",
  "VW Volkswagen": "Automotive",
  Walmart: "Retail - General Merchandise",
  "Wegmans Food Markets": "Retail - Grocery",
  "Wells Fargo": "Banking",
  Yili: "Food & Beverage",
  YouTube: "Media & Entertainment",
  ZARA: "Apparel & Fashion Retail",
};

const NON_MULTINATIONAL_LOCATIONS: Record<string, string> = {
  "Nongfu Spring": "China",
  Lowes: "United States",
  "Synchrony Financial": "United States",
  "Tyson Foods": "United States",
  "Wegmans Food Markets": "United States",
};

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

export const getByIdInternal = internalQuery({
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

export const listIndustries = query({
  args: {},
  handler: async (ctx) => {
    const industries = new Set<string>();

    for await (const company of ctx.db.query("companies").withIndex("by_name")) {
      if (company.industry) {
        industries.add(company.industry);
      }
      if (industries.size >= 100) {
        break;
      }
    }

    return Array.from(industries).sort((a, b) => a.localeCompare(b));
  },
});

export const backfillCompanyIndustryAndLocation = internalMutation({
  args: {},
  handler: async (ctx) => {
    let updated = 0;
    let missingIndustryMapping = 0;

    for await (const company of ctx.db.query("companies").withIndex("by_name")) {
      const industry = INDUSTRY_BY_COMPANY[company.name];
      const location = NON_MULTINATIONAL_LOCATIONS[company.name] ?? "Multinational";

      if (!industry) {
        missingIndustryMapping += 1;
        continue;
      }

      await ctx.db.patch(company._id, {
        industry,
        location,
      });
      updated += 1;
    }

    return {
      updated,
      missingIndustryMapping,
      totalMappings: Object.keys(INDUSTRY_BY_COMPANY).length,
    };
  },
});

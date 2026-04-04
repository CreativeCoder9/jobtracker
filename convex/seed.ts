import { internalMutation } from "./_generated/server";
import { Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { buildCrawlKey } from "./lib/crawlKey";

type SeedCompany = {
  name: string;
  industry: string;
  description: string;
  logoUrl: string;
  location: string;
  careerPageUrl?: string;
  followerCount: number;
  isSpotlight: boolean;
  tags: string[];
};

type SeedJob = {
  companyName: string;
  title: string;
  description: string;
  requirements: string;
  location: string;
  salaryRange: string;
  employmentType: string;
  applicationUrl: string;
};

const seedCompanies: SeedCompany[] = [
  {
    name: "ArcPay",
    industry: "Fintech",
    description:
      "Building modern payment rails and merchant intelligence for SMB growth.",
    logoUrl: "https://logo.clearbit.com/stripe.com",
    location: "New York, NY",
    careerPageUrl: "https://careers.arcpay.example",
    followerCount: 3140,
    isSpotlight: true,
    tags: ["Payments", "Risk", "Platform"],
  },
  {
    name: "LedgerNest",
    industry: "Fintech",
    description:
      "Automating accounting workflows with AI-first reconciliation tooling.",
    logoUrl: "https://logo.clearbit.com/plaid.com",
    location: "San Francisco, CA",
    followerCount: 1890,
    isSpotlight: false,
    tags: ["Accounting", "Automation", "SMB"],
  },
  {
    name: "PipelineHQ",
    industry: "SaaS",
    description:
      "Revenue operations software helping GTM teams forecast and execute faster.",
    logoUrl: "https://logo.clearbit.com/hubspot.com",
    location: "Austin, TX",
    followerCount: 2510,
    isSpotlight: false,
    tags: ["RevenueOps", "CRM", "Analytics"],
  },
  {
    name: "OpsAtlas",
    industry: "SaaS",
    description:
      "Operational planning platform for distributed product and engineering teams.",
    logoUrl: "https://logo.clearbit.com/notion.so",
    location: "Seattle, WA",
    followerCount: 1725,
    isSpotlight: false,
    tags: ["Planning", "Collaboration", "B2B"],
  },
  {
    name: "NeuronForge",
    industry: "AI/ML",
    description:
      "Applied AI products for knowledge discovery and document automation.",
    logoUrl: "https://logo.clearbit.com/openai.com",
    location: "Remote",
    followerCount: 4620,
    isSpotlight: false,
    tags: ["NLP", "LLMs", "Automation"],
  },
  {
    name: "VisionCore",
    industry: "AI/ML",
    description:
      "Computer vision infrastructure powering safety and quality workflows.",
    logoUrl: "https://logo.clearbit.com/nvidia.com",
    location: "Boston, MA",
    followerCount: 2070,
    isSpotlight: false,
    tags: ["Computer Vision", "MLOps", "Infra"],
  },
  {
    name: "VoltLeaf",
    industry: "Green Energy",
    description:
      "Battery intelligence software optimizing storage fleets and uptime.",
    logoUrl: "https://logo.clearbit.com/tesla.com",
    location: "Denver, CO",
    followerCount: 2280,
    isSpotlight: false,
    tags: ["Storage", "Grid", "Optimization"],
  },
  {
    name: "GridSpring",
    industry: "Green Energy",
    description:
      "Tools for utility-scale renewable project planning and operations.",
    logoUrl: "https://logo.clearbit.com/enphase.com",
    location: "Portland, OR",
    followerCount: 1450,
    isSpotlight: false,
    tags: ["Utilities", "Renewables", "Operations"],
  },
  {
    name: "CarbonLoop",
    industry: "Sustainability",
    description:
      "Carbon measurement and reporting workflows for modern supply chains.",
    logoUrl: "https://logo.clearbit.com/salesforce.com",
    location: "Chicago, IL",
    followerCount: 1995,
    isSpotlight: false,
    tags: ["ESG", "Supply Chain", "Reporting"],
  },
  {
    name: "TerraPulse",
    industry: "Sustainability",
    description:
      "Climate resilience intelligence for real estate and infrastructure teams.",
    logoUrl: "https://logo.clearbit.com/esri.com",
    location: "Washington, DC",
    followerCount: 1360,
    isSpotlight: false,
    tags: ["Climate", "Risk", "Data"],
  },
];

const seedJobs: SeedJob[] = [
  {
    companyName: "ArcPay",
    title: "Senior Product Manager, Payments",
    description: "Lead roadmap execution for checkout, fraud, and settlements.",
    requirements:
      "5+ years PM experience in fintech, strong SQL, and payments domain knowledge.",
    location: "New York, NY",
    salaryRange: "$170k-$210k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.arcpay.example/jobs/pm-payments",
  },
  {
    companyName: "ArcPay",
    title: "Backend Engineer, Risk Platform",
    description: "Build high-throughput risk decisioning services.",
    requirements:
      "TypeScript or Go, distributed systems fundamentals, and cloud infrastructure.",
    location: "Remote",
    salaryRange: "$160k-$205k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.arcpay.example/jobs/backend-risk",
  },
  {
    companyName: "ArcPay",
    title: "Data Analyst, Merchant Insights",
    description: "Create analytics products for merchant performance insights.",
    requirements:
      "SQL, BI tooling, experimentation mindset, and stakeholder communication.",
    location: "New York, NY",
    salaryRange: "$120k-$145k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.arcpay.example/jobs/data-analyst",
  },
  {
    companyName: "LedgerNest",
    title: "Product Designer, Workflow Automation",
    description: "Design intuitive accounting automation experiences.",
    requirements:
      "4+ years product design, Figma proficiency, and B2B SaaS portfolio.",
    location: "San Francisco, CA",
    salaryRange: "$145k-$185k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.ledgernest.example/jobs/product-designer",
  },
  {
    companyName: "LedgerNest",
    title: "Full Stack Engineer, Core App",
    description: "Ship customer-facing features across frontend and backend.",
    requirements:
      "React, TypeScript, API design, and relational/NoSQL data modeling.",
    location: "Remote",
    salaryRange: "$150k-$190k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.ledgernest.example/jobs/fullstack",
  },
  {
    companyName: "PipelineHQ",
    title: "Staff Product Manager, Forecasting",
    description: "Own forecasting experiences for RevOps teams.",
    requirements:
      "B2B SaaS PM leadership, analytics fluency, and roadmap execution at scale.",
    location: "Austin, TX",
    salaryRange: "$185k-$230k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.pipelinehq.example/jobs/staff-pm",
  },
  {
    companyName: "PipelineHQ",
    title: "Solutions Engineer",
    description: "Partner with enterprise prospects to design GTM workflows.",
    requirements:
      "Pre-sales experience, API integration skills, and SQL fundamentals.",
    location: "Remote",
    salaryRange: "$135k-$165k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.pipelinehq.example/jobs/solutions-engineer",
  },
  {
    companyName: "PipelineHQ",
    title: "Data Engineer, Analytics Platform",
    description: "Develop pipelines and models powering customer analytics.",
    requirements:
      "Python, dbt, warehouse tooling, and strong data modeling practices.",
    location: "Austin, TX",
    salaryRange: "$150k-$185k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.pipelinehq.example/jobs/data-engineer",
  },
  {
    companyName: "OpsAtlas",
    title: "Frontend Engineer, Planning UI",
    description: "Build high-performance planning interfaces for complex teams.",
    requirements:
      "React Native/Web, TypeScript, and data-heavy UI optimization experience.",
    location: "Seattle, WA",
    salaryRange: "$145k-$180k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.opsatlas.example/jobs/frontend-engineer",
  },
  {
    companyName: "OpsAtlas",
    title: "Product Marketing Manager",
    description: "Translate product capabilities into clear market narratives.",
    requirements:
      "B2B SaaS positioning, launch planning, and customer storytelling.",
    location: "Remote",
    salaryRange: "$130k-$160k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.opsatlas.example/jobs/pmm",
  },
  {
    companyName: "NeuronForge",
    title: "ML Engineer, Retrieval Systems",
    description: "Build and optimize retrieval pipelines for AI applications.",
    requirements:
      "Python, vector databases, evaluation frameworks, and production ML systems.",
    location: "Remote",
    salaryRange: "$175k-$225k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.neuronforge.example/jobs/ml-engineer",
  },
  {
    companyName: "NeuronForge",
    title: "Applied Scientist, LLM Safety",
    description: "Research and deploy safety techniques for enterprise LLMs.",
    requirements:
      "NLP research background, model evaluation, and policy/safety rigor.",
    location: "San Francisco, CA",
    salaryRange: "$190k-$240k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.neuronforge.example/jobs/applied-scientist",
  },
  {
    companyName: "NeuronForge",
    title: "Developer Advocate, AI Platform",
    description: "Create technical content and demos for developer adoption.",
    requirements:
      "Strong coding background, public speaking, and API-first product mindset.",
    location: "Remote",
    salaryRange: "$145k-$175k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.neuronforge.example/jobs/dev-advocate",
  },
  {
    companyName: "VisionCore",
    title: "Computer Vision Engineer",
    description:
      "Train and deploy vision models for manufacturing quality assurance.",
    requirements:
      "PyTorch, MLOps, model optimization, and edge deployment experience.",
    location: "Boston, MA",
    salaryRange: "$165k-$205k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.visioncore.example/jobs/cv-engineer",
  },
  {
    companyName: "VisionCore",
    title: "Technical Program Manager",
    description:
      "Drive cross-functional execution for enterprise deployment programs.",
    requirements:
      "Program leadership, stakeholder communication, and enterprise delivery.",
    location: "Hybrid - Boston, MA",
    salaryRange: "$150k-$185k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.visioncore.example/jobs/tpm",
  },
  {
    companyName: "VoltLeaf",
    title: "Energy Data Scientist",
    description: "Model battery health and dispatch optimization strategies.",
    requirements:
      "Time-series modeling, Python, and energy systems analytics background.",
    location: "Denver, CO",
    salaryRange: "$155k-$195k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.voltleaf.example/jobs/data-scientist",
  },
  {
    companyName: "VoltLeaf",
    title: "Product Manager, Grid Optimization",
    description: "Define product strategy for utility optimization workflows.",
    requirements:
      "Product leadership in energy or infra tech and strong quantitative skills.",
    location: "Remote",
    salaryRange: "$170k-$210k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.voltleaf.example/jobs/product-manager",
  },
  {
    companyName: "GridSpring",
    title: "Backend Engineer, Forecast API",
    description:
      "Develop forecasting services used by renewable operations teams.",
    requirements:
      "Node.js or Go, API architecture, and event-driven systems experience.",
    location: "Portland, OR",
    salaryRange: "$150k-$185k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.gridspring.example/jobs/backend-engineer",
  },
  {
    companyName: "GridSpring",
    title: "Customer Success Manager",
    description: "Drive enterprise adoption and outcomes for utility customers.",
    requirements:
      "B2B success experience, technical onboarding, and account growth skills.",
    location: "Remote",
    salaryRange: "$110k-$140k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.gridspring.example/jobs/csm",
  },
  {
    companyName: "CarbonLoop",
    title: "Climate Product Analyst",
    description: "Build reporting logic for emissions accounting workflows.",
    requirements:
      "Analytics background, climate reporting familiarity, and SQL skills.",
    location: "Chicago, IL",
    salaryRange: "$120k-$150k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.carbonloop.example/jobs/product-analyst",
  },
  {
    companyName: "CarbonLoop",
    title: "Senior Backend Engineer, Data Platform",
    description: "Scale ingestion and reporting pipelines across customer data.",
    requirements:
      "TypeScript, distributed systems, and data pipeline reliability expertise.",
    location: "Remote",
    salaryRange: "$165k-$210k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.carbonloop.example/jobs/senior-backend",
  },
  {
    companyName: "CarbonLoop",
    title: "Implementation Consultant",
    description:
      "Lead onboarding and systems integration for enterprise sustainability teams.",
    requirements:
      "Client delivery experience, APIs, and workflow design across stakeholders.",
    location: "Chicago, IL",
    salaryRange: "$125k-$155k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.carbonloop.example/jobs/implementation",
  },
  {
    companyName: "TerraPulse",
    title: "GIS Data Engineer",
    description: "Build geospatial pipelines for climate risk intelligence.",
    requirements:
      "GIS tooling, Python, ETL pipelines, and spatial data modeling expertise.",
    location: "Washington, DC",
    salaryRange: "$145k-$180k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.terrapulse.example/jobs/gis-engineer",
  },
  {
    companyName: "TerraPulse",
    title: "Account Executive, Mid-Market",
    description: "Own full-cycle sales for climate intelligence solutions.",
    requirements:
      "SaaS sales track record, discovery rigor, and value-based selling.",
    location: "Remote",
    salaryRange: "$110k-$140k + OTE",
    employmentType: "Full-time",
    applicationUrl: "https://careers.terrapulse.example/jobs/account-executive",
  },
  {
    companyName: "TerraPulse",
    title: "UX Researcher",
    description:
      "Run mixed-method research to inform product direction and usability.",
    requirements:
      "Research planning, synthesis, and communication for B2B products.",
    location: "Hybrid - Washington, DC",
    salaryRange: "$130k-$165k",
    employmentType: "Full-time",
    applicationUrl: "https://careers.terrapulse.example/jobs/ux-researcher",
  },
];

export const seedAll = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db.query("companies").withIndex("by_name").take(1);
    if (existing.length > 0) {
      return {
        seeded: false,
        companies: 0,
        jobs: 0,
        reason: "companies_already_exist",
      } as const;
    }

    const companyIdsByName = new Map<string, Id<"companies">>();
    const openRolesByName = new Map<string, number>();

    for (const company of seedCompanies) {
      const companyId = await ctx.db.insert("companies", {
        ...company,
        openRoleCount: 0,
      });
      companyIdsByName.set(company.name, companyId);
      openRolesByName.set(company.name, 0);
    }

    let insertedJobs = 0;
    for (const job of seedJobs) {
      const companyId = companyIdsByName.get(job.companyName);
      if (!companyId) {
        continue;
      }

      await ctx.db.insert("jobs", {
        companyId,
        title: job.title,
        description: job.description,
        requirements: job.requirements,
        location: job.location,
        salaryRange: job.salaryRange,
        employmentType: job.employmentType,
        applicationUrl: job.applicationUrl,
      });
      insertedJobs += 1;
      openRolesByName.set(job.companyName, (openRolesByName.get(job.companyName) ?? 0) + 1);
    }

    for (const [companyName, companyId] of companyIdsByName.entries()) {
      await ctx.db.patch(companyId, {
        openRoleCount: openRolesByName.get(companyName) ?? 0,
      });
    }

    return {
      seeded: true,
      companies: seedCompanies.length,
      jobs: insertedJobs,
    } as const;
  },
});

export const insertMockCrawlOptimisationRow = internalMutation({
  args: {
    companyId: v.optional(v.id("companies")),
  },
  handler: async (ctx, args) => {
    let companyId = args.companyId;
    if (!companyId) {
      const firstCompany = await ctx.db.query("companies").withIndex("by_name").take(1);
      companyId = firstCompany[0]?._id;
    }

    if (!companyId) {
      throw new Error("No companies found. Seed companies first.");
    }

    const company = await ctx.db.get(companyId);
    if (!company) {
      throw new Error("Company not found");
    }

    const mockRow = {
      companyId,
      companyName: company.name,
      crawlKey: buildCrawlKey({
        companyId,
        crawlurl:
          company.careerPageUrl ??
          `https://careers.${company.name.toLowerCase().replace(/\s+/g, "-")}.example`,
        targetRole: "Backend Engineer",
        position: "senior",
        locationPreference: "remote",
        city: "Bengaluru",
        country: "India",
      }),
      crawlurl: company.careerPageUrl ?? `https://careers.${company.name.toLowerCase().replace(/\s+/g, "-")}.example`,
      targetRole: "Backend Engineer",
      position: "senior",
      locationPreference: "remote",
      city: "Bengaluru",
      country: "India",
    };

    const existing = await ctx.db
      .query("crawlOptimisation")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", mockRow.crawlKey))
      .unique();

    if (existing) {
      return {
        inserted: false,
        rowId: existing._id,
        row: existing,
      } as const;
    }

    const rowId = await ctx.db.insert("crawlOptimisation", mockRow);
    const row = await ctx.db.get(rowId);

    return {
      inserted: true,
      rowId,
      row,
    } as const;
  },
});

export const clearCrawlOptimisation = internalMutation({
  args: {},
  handler: async (ctx) => {
    let deleted = 0;

    while (true) {
      const batch = await ctx.db.query("crawlOptimisation").take(100);
      if (batch.length === 0) {
        break;
      }

      for (const row of batch) {
        await ctx.db.delete(row._id);
        deleted += 1;
      }
    }

    return { deleted } as const;
  },
});

export const backfillCrawlKeys = internalMutation({
  args: {},
  handler: async (ctx) => {
    let crawlRowsUpdated = 0;
    for await (const row of ctx.db.query("crawlOptimisation")) {
      let companyId = row.companyId;
      if (!companyId) {
        const company = await ctx.db
          .query("companies")
          .withIndex("by_name", (q) => q.eq("name", row.companyName))
          .unique();
        if (!company) {
          continue;
        }
        companyId = company._id;
      }

      const crawlKey = buildCrawlKey({
        companyId,
        crawlurl: row.crawlurl,
        targetRole: row.targetRole,
        position: row.position,
        locationPreference: row.locationPreference,
        city: row.city,
        country: row.country,
      });
      if (row.crawlKey === crawlKey) {
        if (!row.companyId) {
          await ctx.db.patch(row._id, { companyId });
          crawlRowsUpdated += 1;
        }
        continue;
      }
      await ctx.db.patch(row._id, { companyId, crawlKey });
      crawlRowsUpdated += 1;
    }

    let trackedRowsUpdated = 0;
    for await (const row of ctx.db.query("trackedCompanies").withIndex("by_user")) {
      const company = await ctx.db.get(row.companyId);
      const user = await ctx.db.get(row.userId);
      if (!company || !user) {
        continue;
      }

      const crawlKey = buildCrawlKey({
        companyId: row.companyId,
        crawlurl: company.careerPageUrl ?? "",
        targetRole: user.targetJobTitle ?? "",
        position: user.positionLevel ?? "",
        locationPreference: user.locationPreference ?? "",
        city: user.locationCity ?? "",
        country: user.locationCountry ?? "",
      });
      if (row.crawlKey === crawlKey) {
        continue;
      }
      await ctx.db.patch(row._id, { crawlKey });
      trackedRowsUpdated += 1;
    }

    return {
      crawlRowsUpdated,
      trackedRowsUpdated,
    } as const;
  },
});

export const recalculateCompanyFollowerCounts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const countsByCompanyId: Record<string, number> = {};

    for await (const tracked of ctx.db.query("trackedCompanies").withIndex("by_company")) {
      const companyId = String(tracked.companyId);
      countsByCompanyId[companyId] = (countsByCompanyId[companyId] ?? 0) + 1;
    }

    let scanned = 0;
    let updated = 0;
    for await (const company of ctx.db.query("companies").withIndex("by_name")) {
      scanned += 1;
      const nextFollowerCount = countsByCompanyId[String(company._id)] ?? 0;
      if (company.followerCount === nextFollowerCount) {
        continue;
      }

      await ctx.db.patch(company._id, {
        followerCount: nextFollowerCount,
      });
      updated += 1;
    }

    return { scanned, updated } as const;
  },
});

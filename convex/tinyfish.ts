"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { action, internalAction } from "./_generated/server";

type TinyFishRunResponse = {
  id?: string;
  status?: string;
  result?: unknown;
  data?: unknown;
  [key: string]: unknown;
};

type CrawlRow = {
  companyName: string;
  crawlurl: string;
  targetRole: string;
  position: string;
  locationPreference: string;
  city: string;
  country: string;
};

function buildJobOutputFormatPrompt() {
  return [
    "Extract job postings from the target careers page.",
    "Before typing into any input, verify the purpose of that field by nearby label/placeholder/context.",
    "Never type role text into a location field and never type location text into a role/title field.",
    "If the site has separate role and location fields, fill both correctly and submit once.",
    "If the site has a single global search field, combine role and location in one query and submit once.",
    "Do not submit multiple times for partial filters unless the UI requires it.",
    "Return only strict JSON. Do not add markdown, comments, or extra text.",
    "Output format:",
    JSON.stringify(
      {
        jobs: [
          {
            title: "string",
            description: "string",
            requirements: "string",
            location: "string",
            employmentType: "string",
            salaryRange: "string | null",
            applicationUrl: "string",
          },
        ],
      },
      null,
      2,
    ),
    "Rules:",
    "- Include only currently open jobs.",
    "- applicationUrl must be an absolute URL.",
    "- Use empty string for unknown string fields.",
    "- Use null for unknown salaryRange.",
  ].join("\n");
}

export function buildTinyFishGoal(crawlRow: CrawlRow): string {
  return [
    `Company: ${crawlRow.companyName}`,
    `Target role: ${crawlRow.targetRole}`,
    `Position: ${crawlRow.position}`,
    `Location preference: ${crawlRow.locationPreference}`,
    `City: ${crawlRow.city}`,
    `Country: ${crawlRow.country}`,
    "",
    buildJobOutputFormatPrompt(),
  ].join("\n");
}

export const runCrawlByKey = internalAction({
  args: {
    crawlKey: v.string(),
  },
  handler: async (
    ctx,
    args,
  ): Promise<{
    crawlKey: string;
    request: { url: string; goal: string };
    response: TinyFishRunResponse;
  }> => {
    const crawlRow = (await ctx.runQuery(internal.crawlOptimisation.getByCrawlKey, {
      crawlKey: args.crawlKey,
    })) as CrawlRow | null;
    if (!crawlRow) {
      throw new Error("Crawl row not found");
    }

    const apiKey = process.env.TINYFISH_API_KEY;
    if (!apiKey) {
      throw new Error("TINYFISH_API_KEY is not set");
    }

    const baseUrl = process.env.TINYFISH_BASE_URL ?? "https://agent.tinyfish.ai/v1/automation";
    const endpoint = `${baseUrl.replace(/\/$/, "")}/run`;

    const goal = buildTinyFishGoal(crawlRow);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        url: crawlRow.crawlurl,
        goal,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`TinyFish request failed: ${response.status} ${text}`);
    }

    const run = (await response.json()) as TinyFishRunResponse;
    return {
      crawlKey: args.crawlKey,
      request: {
        url: crawlRow.crawlurl,
        goal,
      },
      response: run,
    };
  },
});

export const runCrawlById = internalAction({
  args: {
    crawlOptimisationId: v.id("crawlOptimisation"),
  },
  handler: async (ctx, args) => {
    const crawlRow = (await ctx.runQuery(internal.crawlOptimisation.getById, {
      crawlOptimisationId: args.crawlOptimisationId,
    })) as CrawlRow | null;
    if (!crawlRow) {
      throw new Error("Crawl row not found");
    }

    const apiKey = process.env.TINYFISH_API_KEY;
    if (!apiKey) {
      throw new Error("TINYFISH_API_KEY is not set");
    }

    const baseUrl = process.env.TINYFISH_BASE_URL ?? "https://agent.tinyfish.ai/v1/automation";
    const endpoint = `${baseUrl.replace(/\/$/, "")}/run`;

    const goal = buildTinyFishGoal(crawlRow);

    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify({
        url: crawlRow.crawlurl,
        goal,
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`TinyFish request failed: ${response.status} ${text}`);
    }

    const run = (await response.json()) as TinyFishRunResponse;
    return {
      crawlOptimisationId: args.crawlOptimisationId,
      request: {
        url: crawlRow.crawlurl,
        goal,
      },
      response: run,
    };
  },
});

export const runDemo = internalAction({
  args: {},
  handler: async (ctx) => {
    const crawlRow = (await ctx.runQuery(internal.crawlOptimisation.getFirst, {})) as
      | (CrawlRow & { _id: string })
      | null;
    if (!crawlRow) {
      throw new Error("No crawlOptimisation rows found");
    }

    return await ctx.runAction(internal.tinyfish.runCrawlById, {
      crawlOptimisationId: crawlRow._id as any,
    });
  },
});

export const runPublicDemo = action({
  args: {},
  handler: async (ctx) => {
    const crawlRow = (await ctx.runQuery(internal.crawlOptimisation.getFirst, {})) as
      | (CrawlRow & { _id: string })
      | null;
    if (!crawlRow) {
      throw new Error("No crawlOptimisation rows found");
    }

    return await ctx.runAction(internal.tinyfish.runCrawlById, {
      crawlOptimisationId: crawlRow._id as any,
    });
  },
});

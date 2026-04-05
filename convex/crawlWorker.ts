"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Doc } from "./_generated/dataModel";
import { internalAction } from "./_generated/server";

type TinyFishRunResult = {
  response?: {
    result?: {
      jobs?: unknown;
    };
  };
};

type NormalizedJob = {
  title: string;
  description: string;
  requirements: string;
  location: string;
  employmentType: string;
  salaryRange: string | null;
  applicationUrl: string;
};

function isTransientError(message: string): boolean {
  const normalized = message.toLowerCase();
  return (
    normalized.includes("429") ||
    normalized.includes("timeout") ||
    normalized.includes("timed out") ||
    normalized.includes("502") ||
    normalized.includes("503") ||
    normalized.includes("504")
  );
}

function normalizeJobs(rawJobs: unknown): NormalizedJob[] {
  if (!Array.isArray(rawJobs)) {
    return [];
  }

  const jobs: NormalizedJob[] = [];
  for (const entry of rawJobs) {
    if (!entry || typeof entry !== "object") {
      continue;
    }
    const obj = entry as Record<string, unknown>;
    jobs.push({
      title: String(obj.title ?? "").trim(),
      description: String(obj.description ?? "").trim(),
      requirements: String(obj.requirements ?? "").trim(),
      location: String(obj.location ?? "").trim(),
      employmentType: String(obj.employmentType ?? "").trim(),
      salaryRange:
        obj.salaryRange === null || obj.salaryRange === undefined
          ? null
          : String(obj.salaryRange).trim(),
      applicationUrl: String(obj.applicationUrl ?? "").trim(),
    });
  }

  return jobs.filter((job) => job.title && job.location && job.employmentType);
}

export const runOne = internalAction({
  args: {
    queueId: v.id("crawlQueue"),
  },
  handler: async (
    ctx,
    args,
  ): Promise<
    | { skipped: true; reason: string }
    | { cancelled: true }
    | { completed: true; jobs: number }
    | { retried: true; attempt: number }
    | { failed: true; attempt: number }
  > => {
    const queueRow: Doc<"crawlQueue"> | null = await ctx.runQuery(internal.crawlQueue.getById, {
      queueId: args.queueId,
    });
    if (!queueRow) {
      return { skipped: true, reason: "queue row missing" };
    }

    const company = await ctx.runQuery(internal.companies.getByIdInternal, {
      companyId: queueRow.companyId,
    });
    if (!company || company.followerCount <= 0) {
      await ctx.runMutation(internal.crawlQueue.markRunningCancelled, {
        queueId: queueRow._id,
        reason: "company missing or followerCount is zero",
      });
      return { cancelled: true };
    }

    try {
      const runResult = (await ctx.runAction(internal.tinyfish.runCrawlByKey, {
        crawlKey: queueRow.crawlKey,
      })) as TinyFishRunResult;

      const jobs = normalizeJobs(runResult?.response?.result?.jobs);
      const ingestResult: {
        ingested: number;
        inserted: number;
        updated: number;
        alertsCreated: number;
      } = await ctx.runMutation(internal.crawlIngestion.ingestJobsFromCrawl, {
        crawlKey: queueRow.crawlKey,
        companyId: queueRow.companyId,
        jobs,
      });

      await ctx.runMutation(internal.crawlQueue.markRunningSuccess, {
        queueId: queueRow._id,
        resultCount: ingestResult.ingested,
      });

      return {
        completed: true,
        jobs: ingestResult.ingested,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const maxAttempts = 3;
      const nextAttempt = queueRow.attempt + 1;
      const transient = isTransientError(message);

      if (transient && nextAttempt < maxAttempts) {
        const baseDelayMs = 30_000;
        const delayMs = Math.min(15 * 60_000, baseDelayMs * 2 ** queueRow.attempt);
        await ctx.runMutation(internal.crawlQueue.markRunningRetry, {
          queueId: queueRow._id,
          error: message,
          delayMs,
        });
        return { retried: true, attempt: nextAttempt };
      }

      await ctx.runMutation(internal.crawlQueue.markRunningFailure, {
        queueId: queueRow._id,
        error: message,
      });
      return { failed: true, attempt: nextAttempt };
    }
  },
});

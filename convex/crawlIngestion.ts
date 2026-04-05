import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { internalMutation } from "./_generated/server";
import { calculateRelevance } from "./jobs";

type IncomingJob = {
  title: string;
  description: string;
  requirements: string;
  location: string;
  employmentType: string;
  salaryRange: string | null;
  applicationUrl: string;
};

function normalizeSegment(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function fingerprint(companyId: Id<"companies">, job: IncomingJob): string {
  return [
    normalizeSegment(String(companyId)),
    normalizeSegment(job.title),
    normalizeSegment(job.location),
    normalizeSegment(job.employmentType),
  ].join("|");
}

function buildJobCrawlKey(
  crawlKey: string,
  companyId: Id<"companies">,
  job: IncomingJob,
): string {
  return `job|${normalizeSegment(crawlKey)}|${fingerprint(companyId, job)}`;
}

export const ingestJobsFromCrawl = internalMutation({
  args: {
    crawlKey: v.string(),
    companyId: v.id("companies"),
    jobs: v.array(
      v.object({
        title: v.string(),
        description: v.string(),
        requirements: v.string(),
        location: v.string(),
        employmentType: v.string(),
        salaryRange: v.union(v.string(), v.null()),
        applicationUrl: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const company = await ctx.db.get(args.companyId);
    if (!company) {
      throw new Error("Company not found");
    }

    const existingByFp = new Map<string, Doc<"jobs">>();
    const existingByCrawlKey = new Map<string, Doc<"jobs">>();
    for await (const existing of ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))) {
      const fp = fingerprint(args.companyId, {
        title: existing.title,
        description: existing.description,
        requirements: existing.requirements,
        location: existing.location,
        employmentType: existing.employmentType,
        salaryRange: existing.salaryRange ?? null,
        applicationUrl: existing.applicationUrl,
      });
      if (!existingByFp.has(fp)) {
        existingByFp.set(fp, existing);
      }
      if (existing.crawlKey && !existingByCrawlKey.has(existing.crawlKey)) {
        existingByCrawlKey.set(existing.crawlKey, existing);
      }
    }

    const touchedJobIds = new Set<Id<"jobs">>();
    const insertedByFp = new Map<string, Id<"jobs">>();
    let inserted = 0;
    let updated = 0;

    for (const incoming of args.jobs.slice(0, 200)) {
      const normalized: IncomingJob = {
        title: incoming.title.trim(),
        description: incoming.description.trim(),
        requirements: incoming.requirements.trim(),
        location: incoming.location.trim(),
        employmentType: incoming.employmentType.trim(),
        salaryRange: incoming.salaryRange,
        applicationUrl: incoming.applicationUrl.trim(),
      };

      if (!normalized.title || !normalized.location || !normalized.employmentType) {
        continue;
      }

      const fp = fingerprint(args.companyId, normalized);
      const jobCrawlKey = buildJobCrawlKey(args.crawlKey, args.companyId, normalized);
      const existing = existingByFp.get(fp);

      if (existing) {
        await ctx.db.patch(existing._id, {
          crawlKey: jobCrawlKey,
          title: normalized.title,
          description: normalized.description,
          requirements: normalized.requirements,
          location: normalized.location,
          employmentType: normalized.employmentType,
          salaryRange: normalized.salaryRange ?? undefined,
          applicationUrl: normalized.applicationUrl,
        });
        touchedJobIds.add(existing._id);
        updated += 1;
        continue;
      }

      const existingByUniqueCrawlKey =
        existingByCrawlKey.get(jobCrawlKey) ??
        (await ctx.db
          .query("jobs")
          .withIndex("by_crawl_key", (q) => q.eq("crawlKey", jobCrawlKey))
          .unique());
      if (existingByUniqueCrawlKey) {
        if (!existingByCrawlKey.has(jobCrawlKey)) {
          existingByCrawlKey.set(jobCrawlKey, existingByUniqueCrawlKey);
        }
        await ctx.db.patch(existingByUniqueCrawlKey._id, {
          crawlKey: jobCrawlKey,
          title: normalized.title,
          description: normalized.description,
          requirements: normalized.requirements,
          location: normalized.location,
          employmentType: normalized.employmentType,
          salaryRange: normalized.salaryRange ?? undefined,
          applicationUrl: normalized.applicationUrl,
        });
        touchedJobIds.add(existingByUniqueCrawlKey._id);
        updated += 1;
        continue;
      }

      const insertedExistingId = insertedByFp.get(fp);
      if (insertedExistingId) {
        await ctx.db.patch(insertedExistingId, {
          crawlKey: jobCrawlKey,
          title: normalized.title,
          description: normalized.description,
          requirements: normalized.requirements,
          location: normalized.location,
          employmentType: normalized.employmentType,
          salaryRange: normalized.salaryRange ?? undefined,
          applicationUrl: normalized.applicationUrl,
        });
        touchedJobIds.add(insertedExistingId);
        updated += 1;
        continue;
      }

      const jobId = await ctx.db.insert("jobs", {
        companyId: args.companyId,
        crawlKey: jobCrawlKey,
        title: normalized.title,
        description: normalized.description,
        requirements: normalized.requirements,
        location: normalized.location,
        employmentType: normalized.employmentType,
        salaryRange: normalized.salaryRange ?? undefined,
        applicationUrl: normalized.applicationUrl,
      });
      insertedByFp.set(fp, jobId);
      touchedJobIds.add(jobId);
      inserted += 1;
    }

    const userIds = await ctx.runQuery(internal.trackedCompanies.listTrackedUserIdsByCrawlKey, {
      crawlKey: args.crawlKey,
    });

    let alertsCreated = 0;
    for (const userId of userIds as Id<"users">[]) {
      const user = await ctx.db.get(userId);
      if (!user) {
        continue;
      }

      for (const jobId of touchedJobIds) {
        const job = await ctx.db.get(jobId);
        if (!job) {
          continue;
        }

        const existingAlert = await ctx.db
          .query("jobAlerts")
          .withIndex("by_user_and_job", (q) => q.eq("userId", user._id).eq("jobId", jobId))
          .unique();
        if (existingAlert) {
          continue;
        }

        const relevance = calculateRelevance(job, user);
        if (relevance.score < 70) {
          continue;
        }

        await ctx.db.insert("jobAlerts", {
          userId: user._id,
          jobId,
          companyId: args.companyId,
          relevanceScore: relevance.score,
          matchReasons: relevance.matchReasons,
          isRead: false,
        });
        alertsCreated += 1;

        if (relevance.score >= 85 && user.expoPushToken) {
          await ctx.scheduler.runAfter(0, internal.notifications.sendPushNotification, {
            expoPushToken: user.expoPushToken,
            title: `${company.name} posted a new role`,
            body: `${job.title} looks highly relevant to your profile.`,
            jobId,
          });
        }

        if (
          relevance.score >= 85 &&
          user.email &&
          (user.emailNotificationsEnabled ?? true)
        ) {
          // Per-user daily email cap (max 10 emails/24h)
          const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
          const recentEmails = await ctx.db
            .query("emailNotifications")
            .withIndex("by_user", (q) => q.eq("userId", user._id))
            .order("desc")
            .take(11);
          const dailyEmailCount = recentEmails.filter(
            (e) => e._creationTime > oneDayAgo,
          ).length;
          if (dailyEmailCount >= 10) {
            continue;
          }

          const existingEmailNotification = await ctx.db
            .query("emailNotifications")
            .withIndex("by_user_and_job", (q) => q.eq("userId", user._id).eq("jobId", jobId))
            .unique();

          let emailNotificationId = existingEmailNotification?._id;
          const shouldScheduleEmail =
            !existingEmailNotification || existingEmailNotification.status === "failed";
          if (!existingEmailNotification) {
            emailNotificationId = await ctx.db.insert("emailNotifications", {
              userId: user._id,
              jobId,
              companyId: args.companyId,
              status: "pending",
              lastAttemptAt: Date.now(),
            });
          } else if (existingEmailNotification.status === "failed") {
            emailNotificationId = existingEmailNotification._id;
            await ctx.db.patch(existingEmailNotification._id, {
              status: "pending",
              lastError: undefined,
              lastAttemptAt: Date.now(),
            });
          }

          if (shouldScheduleEmail) {
            if (!emailNotificationId) {
              throw new Error("Email notification id missing");
            }
            await ctx.scheduler.runAfter(0, internal.emailNotificationsActions.sendJobAlertEmail, {
              emailNotificationId,
              toEmail: user.email,
              recipientName: user.firstName ?? user.name ?? undefined,
              companyName: company.name,
              jobTitle: job.title,
              jobId,
            });
          }
        }
      }
    }

    await ctx.db.patch(args.companyId, {
      openRoleCount: existingByFp.size + inserted,
    });

    return {
      ingested: touchedJobIds.size,
      inserted,
      updated,
      alertsCreated,
    };
  },
});

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  internalQuery,
  MutationCtx,
} from "./_generated/server";

const QUEUE_STATUS = {
  pending: "pending",
  running: "running",
  completed: "completed",
  failed: "failed",
  cancelled: "cancelled",
} as const;

type QueueStatus = (typeof QUEUE_STATUS)[keyof typeof QUEUE_STATUS];

async function upsertQueueRow(
  ctx: MutationCtx,
  args: {
    crawlKey: string;
    companyId: Id<"companies">;
    now: number;
  },
) {
  const existing = await ctx.db
    .query("crawlQueue")
    .withIndex("by_crawl_key", (q) => q.eq("crawlKey", args.crawlKey))
    .unique();

  if (!existing) {
    await ctx.db.insert("crawlQueue", {
      crawlKey: args.crawlKey,
      companyId: args.companyId,
      status: QUEUE_STATUS.pending,
      attempt: 0,
      nextRunAt: args.now,
      lockedAt: null,
      workerId: null,
      lastError: null,
      lastRunAt: null,
      resultCount: null,
    });
    return { created: 1, updated: 0 };
  }

  if (existing.status === QUEUE_STATUS.pending || existing.status === QUEUE_STATUS.running) {
    return { created: 0, updated: 0 };
  }

  await ctx.db.patch(existing._id, {
    status: QUEUE_STATUS.pending,
    nextRunAt: args.now,
    workerId: null,
    lockedAt: null,
    lastError: null,
  });
  return { created: 0, updated: 1 };
}

async function cleanupOrphanedCrawlKey(
  ctx: MutationCtx,
  args: {
    crawlOptimisationId: Id<"crawlOptimisation">;
    crawlKey: string;
  },
) {
  const queueRow = await ctx.db
    .query("crawlQueue")
    .withIndex("by_crawl_key", (q) => q.eq("crawlKey", args.crawlKey))
    .unique();

  if (queueRow) {
    await ctx.db.delete(queueRow._id);
  }

  await ctx.db.delete(args.crawlOptimisationId);

  return {
    crawlOptimisationDeleted: 1,
    crawlQueueDeleted: queueRow ? 1 : 0,
  };
}

export const enqueueFromCrawlOptimisation = internalMutation({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const limit = Math.max(1, Math.min(args.limit ?? 200, 500));
    let scanned = 0;
    let created = 0;
    let updated = 0;

    for await (const row of ctx.db.query("crawlOptimisation").withIndex("by_company_id")) {
      if (scanned >= limit) {
        break;
      }
      scanned += 1;
      const upserted = await upsertQueueRow(ctx, {
        crawlKey: row.crawlKey,
        companyId: row.companyId,
        now,
      });
      created += upserted.created;
      updated += upserted.updated;
    }

    return { scanned, created, updated };
  },
});

export const enqueueFullSweep = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let scanned = 0;
    let created = 0;
    let updated = 0;
    let orphanedRemoved = 0;
    let orphanedQueueRowsRemoved = 0;

    for await (const row of ctx.db.query("crawlOptimisation").withIndex("by_company_id")) {
      scanned += 1;

      const trackedRows = await ctx.db
        .query("trackedCompanies")
        .withIndex("by_crawl_key", (q) => q.eq("crawlKey", row.crawlKey))
        .take(1);

      if (trackedRows.length === 0) {
        const removed = await cleanupOrphanedCrawlKey(ctx, {
          crawlOptimisationId: row._id,
          crawlKey: row.crawlKey,
        });
        orphanedRemoved += removed.crawlOptimisationDeleted;
        orphanedQueueRowsRemoved += removed.crawlQueueDeleted;
        continue;
      }

      const upserted = await upsertQueueRow(ctx, {
        crawlKey: row.crawlKey,
        companyId: row.companyId,
        now,
      });
      created += upserted.created;
      updated += upserted.updated;
    }

    return {
      scanned,
      created,
      updated,
      orphanedRemoved,
      orphanedQueueRowsRemoved,
    };
  },
});

export const enqueueIncremental = internalMutation({
  args: {
    crawlKeys: v.array(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    let created = 0;
    let updated = 0;

    for (const crawlKey of args.crawlKeys) {
      const crawlRow = await ctx.db
        .query("crawlOptimisation")
        .withIndex("by_crawl_key", (q) => q.eq("crawlKey", crawlKey))
        .unique();
      if (!crawlRow) {
        continue;
      }
      const upserted = await upsertQueueRow(ctx, {
        crawlKey: crawlRow.crawlKey,
        companyId: crawlRow.companyId,
        now,
      });
      created += upserted.created;
      updated += upserted.updated;
    }

    return { requested: args.crawlKeys.length, created, updated };
  },
});

export const leasePending = internalMutation({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const requestedLimit = Math.max(1, Math.min(args.limit ?? 2, 2));

    const runningNow = await ctx.db
      .query("crawlQueue")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", QUEUE_STATUS.running))
      .take(3);
    const availableSlots = Math.max(0, 2 - runningNow.length);
    const limit = Math.min(requestedLimit, availableSlots);
    if (limit <= 0) {
      return [];
    }

    const rows = await ctx.db
      .query("crawlQueue")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", QUEUE_STATUS.pending))
      .take(100);

    const leasable = rows
      .filter((row) => row.nextRunAt <= now)
      .sort((a, b) => a.nextRunAt - b.nextRunAt)
      .slice(0, limit);

    const workerId = `worker_${now}_${Math.random().toString(36).slice(2, 8)}`;
    for (const row of leasable) {
      await ctx.db.patch(row._id, {
        status: QUEUE_STATUS.running,
        lockedAt: now,
        workerId,
        lastRunAt: now,
      });
    }

    return leasable.map((row) => ({
      queueId: row._id,
      crawlKey: row.crawlKey,
      companyId: row.companyId,
      attempt: row.attempt,
      workerId,
      lockedAt: now,
    }));
  },
});

export const reapStaleLocks = internalMutation({
  args: {
    lockTimeoutMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const timeout = Math.max(60_000, args.lockTimeoutMs ?? 10 * 60_000);
    const running = await ctx.db
      .query("crawlQueue")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", QUEUE_STATUS.running))
      .take(200);

    let requeued = 0;
    for (const row of running) {
      if (row.lockedAt === null) {
        continue;
      }
      if (now - row.lockedAt <= timeout) {
        continue;
      }
      await ctx.db.patch(row._id, {
        status: QUEUE_STATUS.pending,
        nextRunAt: now,
        lockedAt: null,
        workerId: null,
        lastError: "stale lock reaped",
      });
      requeued += 1;
    }

    return { scanned: running.length, requeued };
  },
});

export const markRunningSuccess = internalMutation({
  args: {
    queueId: v.id("crawlQueue"),
    resultCount: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.queueId);
    if (!row) {
      return null;
    }
    await ctx.db.patch(row._id, {
      status: QUEUE_STATUS.completed,
      lockedAt: null,
      workerId: null,
      resultCount: args.resultCount,
      lastError: null,
    });
    return row._id;
  },
});

export const markRunningRetry = internalMutation({
  args: {
    queueId: v.id("crawlQueue"),
    error: v.string(),
    delayMs: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.queueId);
    if (!row) {
      return null;
    }
    await ctx.db.patch(row._id, {
      status: QUEUE_STATUS.pending,
      attempt: row.attempt + 1,
      nextRunAt: Date.now() + Math.max(1_000, args.delayMs),
      lockedAt: null,
      workerId: null,
      lastError: args.error,
    });
    return row._id;
  },
});

export const markRunningFailure = internalMutation({
  args: {
    queueId: v.id("crawlQueue"),
    error: v.string(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.queueId);
    if (!row) {
      return null;
    }
    await ctx.db.patch(row._id, {
      status: QUEUE_STATUS.failed,
      lockedAt: null,
      workerId: null,
      lastError: args.error,
    });
    return row._id;
  },
});

export const markRunningCancelled = internalMutation({
  args: {
    queueId: v.id("crawlQueue"),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.queueId);
    if (!row) {
      return null;
    }
    await ctx.db.patch(row._id, {
      status: QUEUE_STATUS.cancelled,
      lockedAt: null,
      workerId: null,
      lastError: args.reason,
    });
    return row._id;
  },
});

export const runDispatcher = internalAction({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    leased: number;
    processed: number;
  }> => {
    const leased: Array<{
      queueId: Id<"crawlQueue">;
      crawlKey: string;
      companyId: Id<"companies">;
      attempt: number;
      workerId: string;
      lockedAt: number;
    }> = await ctx.runMutation(internal.crawlQueue.leasePending, { limit: 2 });

    for (const item of leased) {
      await ctx.scheduler.runAfter(5 * 60 * 1000, internal.crawlQueue.timeoutIfStillRunning, {
        queueId: item.queueId,
        workerId: item.workerId,
        lockedAt: item.lockedAt,
      });
    }

    await Promise.all(
      leased.map((item) =>
        ctx.runAction(internal.crawlWorker.runOne, {
          queueId: item.queueId,
        }),
      ),
    );
    const processed = leased.length;
    return { leased: leased.length, processed };
  },
});

export const timeoutIfStillRunning = internalMutation({
  args: {
    queueId: v.id("crawlQueue"),
    workerId: v.string(),
    lockedAt: v.number(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.queueId);
    if (!row) {
      return { timedOut: false, reason: "missing" as const };
    }

    if (row.status !== QUEUE_STATUS.running) {
      return { timedOut: false, reason: "not_running" as const };
    }

    if (row.workerId !== args.workerId || row.lockedAt !== args.lockedAt) {
      return { timedOut: false, reason: "lease_changed" as const };
    }

    await ctx.db.patch(row._id, {
      status: QUEUE_STATUS.pending,
      nextRunAt: Date.now(),
      lockedAt: null,
      workerId: null,
      lastError: "timed out after 5 minutes watchdog",
    });

    return { timedOut: true, reason: "watchdog_requeued" as const };
  },
});

export const getStats = internalQuery({
  args: {},
  handler: async (ctx) => {
    const counts: Record<QueueStatus, number> = {
      pending: 0,
      running: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
    };

    for await (const row of ctx.db.query("crawlQueue").withIndex("by_crawl_key")) {
      counts[row.status] += 1;
    }
    return counts;
  },
});

export const getById = internalQuery({
  args: {
    queueId: v.id("crawlQueue"),
  },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.queueId);
  },
});

export const listFailures = internalQuery({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.max(1, Math.min(args.limit ?? 50, 200));
    const failed = await ctx.db
      .query("crawlQueue")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", QUEUE_STATUS.failed))
      .order("desc")
      .take(limit);
    return failed;
  },
});

export const requeueFailed = internalMutation({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const limit = Math.max(1, Math.min(args.limit ?? 100, 500));
    const failed = await ctx.db
      .query("crawlQueue")
      .withIndex("by_status_and_nextRunAt", (q) => q.eq("status", QUEUE_STATUS.failed))
      .take(limit);
    let updated = 0;
    const now = Date.now();
    for (const row of failed) {
      await ctx.db.patch(row._id, {
        status: QUEUE_STATUS.pending,
        nextRunAt: now,
        lockedAt: null,
        workerId: null,
        lastError: null,
      });
      updated += 1;
    }
    return { scanned: failed.length, updated };
  },
});

export const cancelByCompanyId = internalMutation({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query("crawlQueue")
      .withIndex("by_company_id", (q) => q.eq("companyId", args.companyId))
      .take(500);
    let updated = 0;
    for (const row of rows) {
      if (row.status === QUEUE_STATUS.completed || row.status === QUEUE_STATUS.cancelled) {
        continue;
      }
      await ctx.db.patch(row._id, {
        status: QUEUE_STATUS.cancelled,
        lockedAt: null,
        workerId: null,
        lastError: "cancelled by company",
      });
      updated += 1;
    }
    return { scanned: rows.length, updated };
  },
});

export const requeueByCrawlKey = internalMutation({
  args: {
    crawlKey: v.string(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("crawlQueue")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", args.crawlKey))
      .unique();
    if (!row) {
      return null;
    }
    await ctx.db.patch(row._id, {
      status: QUEUE_STATUS.pending,
      nextRunAt: Date.now(),
      lockedAt: null,
      workerId: null,
      lastError: null,
    });
    return row._id;
  },
});

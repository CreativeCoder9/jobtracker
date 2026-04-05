import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("crawl_queue_dispatcher_every_minute", { minutes: 1 }, internal.crawlQueue.runDispatcher, {});
crons.interval("crawl_queue_reap_stale_locks_every_thirty_minutes", { minutes: 30 }, internal.crawlQueue.reapStaleLocks, {
  lockTimeoutMs: 10 * 60 * 1000,
});
crons.interval(
  "email_notifications_retry_pending_every_hour",
  { hours: 1 },
  internal.emailNotifications.retryPendingHourly,
  {},
);
crons.cron(
  "email_notifications_clear_older_than_seven_days_weekly",
  "30 3 * * 0",
  internal.emailNotifications.clearOlderThanSevenDays,
  { cursor: null },
);
crons.cron(
  "crawl_queue_daily_full_sweep_off_peak",
  "15 2 * * *",
  internal.crawlQueue.enqueueFullSweep,
  {},
);

export default crons;

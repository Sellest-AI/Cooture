import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";
import { FEED_CONFIG } from "./functions/feed";

const crons = cronJobs();

// @limitation The app is in maintenance mode: every cron below runs far less often
// than it was designed for, to keep function calls and stored rows low.
// Restore the original frequencies (noted on each job) if the app becomes active again.

// @limitation Was two jobs: 0-72h every hour and 72h-(freeze + 24h) every 24 hours.
// Now one job covering every post until it freezes. The window ends 24h after the
// freeze age, longer than the 12h interval, so every post is still frozen.
crons.interval(
  "update feed scores (0h to freeze + 24h)",
  { hours: 12 },
  internal.crons.feedRecentUpdate._internal,
  { minAgeHours: 0, maxAgeHours: FEED_CONFIG.FREEZE_AGE_HOURS + 24 }
)

// @limitation Was every 24 hours. The "last 24h" admin figure is now up to a week old.
crons.weekly(
  "update admin statistics",
  { dayOfWeek: "monday", hourUTC: 12, minuteUTC: 0 },
  internal.crons.updateStatistics._internal,
)

// @limitation Was every 12 hours. Each prediction in review is still notified at
// least twice within its 3-day window.
crons.interval(
  "send notifications for predictions in review for less than 3 days",
  { hours: 24 },
  internal.crons.notifyInReviews._internal,
  { maxAgeDays: 3 }
)

// @limitation The app is in maintenance, we don't need so many cron jobs.
// Was daily: each run starts 51 workflows (3 palettes x 17 styles), and each one scans
// the whole items table. Now once a year, on January 1st at 02:00 UTC.
crons.cron(
  "generate yearly suggested wardrobes",
  "0 2 1 1 *",
  internal.crons.generateWardrobe._internal,
  {}
)

// Finished workflows are never cleaned up by the workflow component: their journal
// (`steps` table) stays forever. Purge them once a week, on Sunday so the Monday
// statistics run is long finished and the next one has not started.
crons.weekly(
  "purge finished workflows",
  { dayOfWeek: "sunday", hourUTC: 3, minuteUTC: 0 },
  internal.crons.purgeWorkflows._internal,
  {}
)

export default crons;

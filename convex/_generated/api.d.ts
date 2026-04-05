/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as companies from "../companies.js";
import type * as crawlIngestion from "../crawlIngestion.js";
import type * as crawlOptimisation from "../crawlOptimisation.js";
import type * as crawlQueue from "../crawlQueue.js";
import type * as crawlWorker from "../crawlWorker.js";
import type * as crons from "../crons.js";
import type * as emailNotifications from "../emailNotifications.js";
import type * as emailNotificationsActions from "../emailNotificationsActions.js";
import type * as jobAlerts from "../jobAlerts.js";
import type * as jobs from "../jobs.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_crawlKey from "../lib/crawlKey.js";
import type * as lib_roles from "../lib/roles.js";
import type * as notifications from "../notifications.js";
import type * as savedJobs from "../savedJobs.js";
import type * as seed from "../seed.js";
import type * as tinyfish from "../tinyfish.js";
import type * as trackedCompanies from "../trackedCompanies.js";
import type * as users from "../users.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  companies: typeof companies;
  crawlIngestion: typeof crawlIngestion;
  crawlOptimisation: typeof crawlOptimisation;
  crawlQueue: typeof crawlQueue;
  crawlWorker: typeof crawlWorker;
  crons: typeof crons;
  emailNotifications: typeof emailNotifications;
  emailNotificationsActions: typeof emailNotificationsActions;
  jobAlerts: typeof jobAlerts;
  jobs: typeof jobs;
  "lib/auth": typeof lib_auth;
  "lib/crawlKey": typeof lib_crawlKey;
  "lib/roles": typeof lib_roles;
  notifications: typeof notifications;
  savedJobs: typeof savedJobs;
  seed: typeof seed;
  tinyfish: typeof tinyfish;
  trackedCompanies: typeof trackedCompanies;
  users: typeof users;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};

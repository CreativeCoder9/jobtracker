import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Doc } from "./_generated/dataModel";
import { internalMutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";
import {
  getRoleLabelByKey,
  inferRoleKeyFromJobTitle,
  normalizeRoleKey,
} from "./lib/roles";

type RelevanceScore = {
  score: number;
  titleScore: number;
  positionLevelScore: number;
  skillsScore: number;
  locationScore: number;
  degreeScore: number;
  matchReasons: string[];
};

type PositionLevel = "intern" | "junior" | "mid" | "senior";

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "of", "in", "on", "at", "to", "for", "with", "is", "are", "as",
]);

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .map((token) => token.trim())
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
}

const LEVEL_PREFIXES = new Set([
  "intern", "junior", "mid", "senior", "staff", "lead", "principal", "associate", "entry", "sr", "jr",
]);

const ROLE_FAMILIES: Record<string, string[]> = {
  software_engineer: ["frontend_engineer", "backend_engineer", "fullstack_engineer", "mobile_engineer"],
  frontend_engineer: ["software_engineer", "fullstack_engineer"],
  backend_engineer: ["software_engineer", "fullstack_engineer"],
  fullstack_engineer: ["software_engineer", "frontend_engineer", "backend_engineer"],
  mobile_engineer: ["software_engineer"],
  data_scientist: ["machine_learning_engineer", "data_engineer"],
  machine_learning_engineer: ["data_scientist", "data_engineer"],
  data_engineer: ["data_scientist", "machine_learning_engineer"],
};

function calculateTitleScore(
  jobTitle: string,
  targetJobTitle?: string,
  targetRoleKey?: string,
): number {
  const resolvedTargetRoleKey = targetRoleKey ?? normalizeRoleKey(targetJobTitle);
  if (resolvedTargetRoleKey) {
    const matchedJobRoleKey = inferRoleKeyFromJobTitle(jobTitle);
    if (matchedJobRoleKey === resolvedTargetRoleKey) {
      return 40;
    }
    // Related role family gets partial credit
    if (
      matchedJobRoleKey &&
      ROLE_FAMILIES[resolvedTargetRoleKey]?.includes(matchedJobRoleKey)
    ) {
      return 20;
    }

    // Score based on how many role-label keywords appear in the job title.
    // More keywords matched → higher score, up to 40 (exact match).
    // e.g. "Frontend Engineer" (2 keywords) vs "Frontend Software Engineer" → 2/2 = 40
    // e.g. "Machine Learning Engineer" (3 keywords) vs "Staff Engineer" → 1/3 = ~13
    const roleLabel = getRoleLabelByKey(resolvedTargetRoleKey);
    if (roleLabel) {
      const roleLabelTokens = tokenize(roleLabel).filter(
        (t) => !LEVEL_PREFIXES.has(t),
      );
      const jobTitleTokens = new Set(
        tokenize(jobTitle).filter((t) => !LEVEL_PREFIXES.has(t)),
      );
      if (roleLabelTokens.length > 0) {
        const matched = roleLabelTokens.filter((t) => jobTitleTokens.has(t)).length;
        const ratio = matched / roleLabelTokens.length;
        // Require at least 50% keyword overlap to award any points
        if (ratio >= 0.5) {
          return Math.round(ratio * 40);
        }
      }
    }
  }

  if (!targetJobTitle) {
    return 0;
  }

  // Strip seniority prefixes so "Staff Backend Engineer" vs "Backend Engineer" isn't penalised
  const jobTokens = new Set(
    tokenize(jobTitle).filter((t) => !LEVEL_PREFIXES.has(t)),
  );
  const userTokens = new Set(
    tokenize(targetJobTitle).filter((t) => !LEVEL_PREFIXES.has(t)),
  );
  if (jobTokens.size === 0 || userTokens.size === 0) {
    return 0;
  }

  let intersection = 0;
  for (const token of userTokens) {
    if (jobTokens.has(token)) {
      intersection += 1;
    }
  }

  const union = new Set([...jobTokens, ...userTokens]).size;
  const jaccard = union === 0 ? 0 : intersection / union;
  return Math.round(jaccard * 40);
}

function calculateSkillsScore(
  textCorpus: string,
  skills?: string[],
): { score: number; topSkill: string | null } {
  if (!skills || skills.length === 0) {
    return { score: 0, topSkill: null };
  }

  // Normalize hyphens/dots so "react-native" matches "React Native"
  const normalizedCorpus = textCorpus.toLowerCase().replace(/[-_.]/g, " ");

  // Deduplicate skills to avoid inflating the ratio
  const uniqueSkills = [
    ...new Set(
      skills
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0),
    ),
  ];
  if (uniqueSkills.length === 0) {
    return { score: 0, topSkill: null };
  }

  let matchedCount = 0;
  let topSkill: string | null = null;

  for (const normalizedSkill of uniqueSkills) {
    const isShortAlphanumericSkill =
      normalizedSkill.length <= 3 && /^[a-z0-9]+$/.test(normalizedSkill);
    // Use word-boundary regex for short skills (<=3 chars) to avoid
    // false positives like "Go" matching "Google"
    const matched =
      isShortAlphanumericSkill
        ? new RegExp(`\\b${escapeRegExp(normalizedSkill)}\\b`).test(normalizedCorpus)
        : normalizedCorpus.includes(normalizedSkill);
    if (matched) {
      matchedCount += 1;
      if (!topSkill) {
        topSkill =
          skills.find((s) => s.trim().toLowerCase() === normalizedSkill) ??
          normalizedSkill;
      }
    }
  }

  const ratio = Math.min(matchedCount / uniqueSkills.length, 1);
  return { score: Math.round(ratio * 40), topSkill };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeCrawlKeyForJobPrefix(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

const LEVEL_PATTERNS: Array<{ level: PositionLevel; patterns: RegExp[] }> = [
  {
    level: "intern",
    patterns: [/\bintern\b/, /\binternship\b/, /\btrainee\b/, /\bco.?op\b/],
  },
  {
    level: "junior",
    patterns: [/\bjunior\b/, /\bentry.level\b/, /\bjr\b/],
  },
  {
    level: "senior",
    patterns: [/\bsenior\b/, /\bstaff\b/, /\bprincipal\b/, /\blead\b/, /\bsr\b/],
  },
  {
    level: "mid",
    patterns: [/\bmid\b/, /\bmid.level\b/, /\bmiddle\b/],
  },
];

function inferPositionLevelFromText(text: string): PositionLevel | null {
  const normalized = text.toLowerCase();
  for (const { level, patterns } of LEVEL_PATTERNS) {
    if (patterns.some((p) => p.test(normalized))) {
      return level;
    }
  }
  return null;
}

const POSITION_ADJACENCY: Record<PositionLevel, PositionLevel[]> = {
  intern: ["junior"],
  junior: ["intern", "mid"],
  mid: ["junior", "senior"],
  senior: ["mid"],
};

function calculatePositionLevelScore(
  job: Pick<Doc<"jobs">, "title" | "description" | "requirements">,
  positionLevel?: PositionLevel,
): number {
  if (!positionLevel) {
    return 0;
  }

  // Prioritise title — if title has a clear level, use it
  const detectedLevel =
    inferPositionLevelFromText(job.title) ??
    inferPositionLevelFromText(`${job.description} ${job.requirements}`);
  if (!detectedLevel) {
    return 0;
  }

  if (detectedLevel === positionLevel) {
    return 10;
  }
  // Partial credit for adjacent levels (e.g. mid user → senior job)
  if (POSITION_ADJACENCY[positionLevel]?.includes(detectedLevel)) {
    return 5;
  }
  return 0;
}

const CITY_ALIASES: Record<string, string[]> = {
  bangalore: ["bengaluru"],
  bengaluru: ["bangalore"],
  sf: ["san francisco"],
  "san francisco": ["sf"],
  nyc: ["new york", "new york city"],
  "new york": ["nyc", "new york city"],
  la: ["los angeles"],
  "los angeles": ["la"],
  dc: ["washington", "washington dc"],
  washington: ["dc", "washington dc"],
  mumbai: ["bombay"],
  bombay: ["mumbai"],
  chennai: ["madras"],
  madras: ["chennai"],
};

function cityMatches(jobLocation: string, city: string): boolean {
  const normalizedJob = jobLocation.toLowerCase();
  const normalizedCity = city.toLowerCase().trim();
  if (!normalizedCity) {
    return false;
  }
  if (normalizedJob.includes(normalizedCity)) {
    return true;
  }
  const aliases = CITY_ALIASES[normalizedCity];
  return aliases ? aliases.some((a) => normalizedJob.includes(a)) : false;
}

function calculateLocationScore(
  jobLocation: string,
  locationPreference?: "remote" | "hybrid" | "onsite",
  locationCity?: string,
  locationCountry?: string,
): number {
  if (!locationPreference) {
    // No location preference means the user is open to any location — full score.
    return 20;
  }

  const normalizedLocation = jobLocation.toLowerCase();
  const isRemoteJob = normalizedLocation.includes("remote");
  const isHybridJob = normalizedLocation.includes("hybrid");
  const cityMatch =
    locationCity ? cityMatches(jobLocation, locationCity) : false;
  const countryMatch =
    locationCountry
      ? normalizedLocation.includes(locationCountry.toLowerCase().trim())
      : false;

  if (locationPreference === "remote") {
    if (isRemoteJob) return 20;
    return 0;
  }

  if (locationPreference === "hybrid") {
    if (isHybridJob) return 20;
    // Hybrid user + job in their city (even if not labelled hybrid) → partial
    if (cityMatch) return 15;
    return 0;
  }

  if (locationPreference === "onsite") {
    if (cityMatch || countryMatch) return 20;
    // Onsite user + remote job → small credit (they can still apply)
    if (isRemoteJob) return 5;
    return 0;
  }

  return 0;
}

function normalizeEducationText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,/()\-''\u2018\u2019\u201C\u201D]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toDegreeKeywords(degree: string): string[] {
  const normalized = normalizeEducationText(degree);
  const keywords = new Set<string>(
    normalized.split(" ").filter((token) => token.length >= 2),
  );

  if (normalized.includes("computer science")) {
    keywords.add("computer science");
    keywords.add("cs");
  }
  if (normalized.includes("software engineering")) {
    keywords.add("software engineering");
    keywords.add("software");
  }
  if (normalized.includes("information technology")) {
    keywords.add("information technology");
    keywords.add("it");
  }
  if (normalized.includes("btech") || normalized.includes("b tech")) {
    keywords.add("btech");
    keywords.add("b tech");
    keywords.add("bachelor");
  }
  if (normalized.includes("mtech") || normalized.includes("m tech")) {
    keywords.add("mtech");
    keywords.add("m tech");
    keywords.add("master");
  }
  if (normalized.includes("bsc") || normalized.includes("b sc")) {
    keywords.add("bsc");
    keywords.add("b sc");
    keywords.add("bachelor");
  }
  if (normalized.includes("msc") || normalized.includes("m sc")) {
    keywords.add("msc");
    keywords.add("m sc");
    keywords.add("master");
  }
  if (normalized.includes("phd") || normalized.includes("doctorate")) {
    keywords.add("phd");
    keywords.add("doctorate");
    keywords.add("doctoral");
  }
  if (normalized.includes("bachelor")) {
    keywords.add("bachelor");
  }
  if (normalized.includes("master")) {
    keywords.add("master");
  }
  if (normalized.includes("mba")) {
    keywords.add("mba");
  }

  // Generic fallback — any degree text implies the user has a degree
  keywords.add("degree");
  keywords.add("graduate");

  return Array.from(keywords);
}

const SPECIFIC_DEGREE_KEYWORDS = new Set([
  "computer science",
  "software engineering",
  "information technology",
]);
const GENERIC_DEGREE_KEYWORDS = new Set([
  "degree",
  "graduate",
  "bachelor",
  "master",
]);

function calculateDegreeScore(
  job: Pick<Doc<"jobs">, "description" | "requirements">,
  degree?: string,
): { score: number; matchedKeyword: string | null } {
  if (!degree || degree.trim().length === 0) {
    return { score: 0, matchedKeyword: null };
  }

  const jobText = normalizeEducationText(
    `${job.description} ${job.requirements}`,
  );
  if (!jobText) {
    return { score: 0, matchedKeyword: null };
  }

  // Exact full-degree match (highest confidence)
  const degreeText = normalizeEducationText(degree);
  if (degreeText && jobText.includes(degreeText)) {
    return { score: 10, matchedKeyword: degree.trim() };
  }

  const keywords = toDegreeKeywords(degree);
  let matchedKeyword: string | null = null;
  for (const keyword of keywords) {
    if (!keyword) {
      continue;
    }
    if (jobText.includes(keyword)) {
      matchedKeyword = keyword;
      break;
    }
  }

  if (!matchedKeyword) {
    return { score: 0, matchedKeyword: null };
  }

  // Specific field match — high relevance
  if (SPECIFIC_DEGREE_KEYWORDS.has(matchedKeyword)) {
    return { score: 10, matchedKeyword };
  }
  // Generic match like "degree" or "graduate" — low relevance
  if (GENERIC_DEGREE_KEYWORDS.has(matchedKeyword)) {
    return { score: 4, matchedKeyword };
  }

  return { score: 7, matchedKeyword };
}

export function calculateRelevance(
  job: Pick<Doc<"jobs">, "title" | "description" | "requirements" | "location">,
  user: Pick<
    Doc<"users">,
    | "targetJobTitle"
    | "targetRoleKey"
    | "positionLevel"
    | "skills"
    | "degree"
    | "locationPreference"
    | "locationCity"
    | "locationCountry"
  >,
): RelevanceScore {
  const titleScore = calculateTitleScore(
    job.title,
    user.targetJobTitle,
    user.targetRoleKey,
  );
  const positionLevelScore = calculatePositionLevelScore(job, user.positionLevel);
  const skills = calculateSkillsScore(
    `${job.title} ${job.requirements} ${job.description}`,
    user.skills,
  );
  const locationScore = calculateLocationScore(
    job.location,
    user.locationPreference,
    user.locationCity,
    user.locationCountry,
  );
  const degree = calculateDegreeScore(job, user.degree);

  const score = Math.round(
    titleScore + positionLevelScore + skills.score + locationScore + degree.score,
  );

  const preferredRoleLabel =
    (user.targetRoleKey && getRoleLabelByKey(user.targetRoleKey)) ??
    user.targetJobTitle;

  // Build specific title reason based on score tier
  let titleReason: string | null = null;
  if (titleScore >= 40 && preferredRoleLabel) {
    titleReason = `Your target role '${preferredRoleLabel}' is a direct match for this position`;
  } else if (titleScore >= 20 && preferredRoleLabel) {
    titleReason = `This role is closely related to your target '${preferredRoleLabel}'`;
  } else if (titleScore >= 10 && preferredRoleLabel) {
    titleReason = `This role has some overlap with your target '${preferredRoleLabel}'`;
  }

  // Build specific position level reason
  let positionReason: string | null = null;
  if (positionLevelScore === 10 && user.positionLevel) {
    positionReason = `This role matches your ${user.positionLevel} level preference`;
  } else if (positionLevelScore === 5 && user.positionLevel) {
    positionReason = `This role is close to your ${user.positionLevel} level`;
  }

  // Build specific location reason
  let locationReason: string | null = null;
  if (locationScore >= 20 && user.locationPreference) {
    locationReason = `This role matches your ${user.locationPreference} preference`;
  } else if (locationScore >= 20 && !user.locationPreference) {
    locationReason = `You're open to any location — this role is a match`;
  } else if (locationScore >= 15 && user.locationPreference) {
    locationReason = `This role is in your preferred city`;
  } else if (locationScore >= 5 && user.locationPreference) {
    locationReason = `This remote role is open to your location`;
  }

  const reasonCandidates = [
    { points: titleScore, reason: titleReason, priority: 0 },
    { points: positionLevelScore, reason: positionReason, priority: 1 },
    {
      points: skills.score,
      reason: skills.topSkill
        ? `Your skill in ${skills.topSkill} is directly mentioned in this role`
        : null,
      priority: 2,
    },
    { points: locationScore, reason: locationReason, priority: 3 },
    {
      points: degree.score,
      reason:
        degree.score > 0 && user.degree
          ? `Your degree (${user.degree}) aligns with this role's qualification requirements`
          : null,
      priority: 4,
    },
  ]
    .filter((candidate) => candidate.reason !== null)
    .sort((a, b) => {
      if (b.points !== a.points) {
        return b.points - a.points;
      }
      return a.priority - b.priority;
    });

  const matchReasons = reasonCandidates
    .slice(0, 2)
    .map((candidate) => candidate.reason ?? "");

  return {
    score,
    titleScore,
    positionLevelScore,
    skillsScore: skills.score,
    locationScore,
    degreeScore: degree.score,
    matchReasons,
  };
}

export const getById = query({
  args: {
    jobId: v.id("jobs"),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job) {
      return null;
    }

    const company = await ctx.db.get(job.companyId);
    return {
      ...job,
      company,
    };
  },
});

export const listByCompany = query({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(20);
  },
});

export const listRelevantByCompanyForMe = query({
  args: {
    companyId: v.id("companies"),
  },
  handler: async (ctx, args) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return [];
    }

    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(50);

    return jobs
      .map((job) => {
        const relevance = calculateRelevance(job, user);
        return {
          ...job,
          relevanceScore: relevance.score,
          matchReasons: relevance.matchReasons,
        };
      })
      .filter((job) => job.relevanceScore > 50)
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  },
});

export const listByMyCrawlKeys = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) {
      return [];
    }

    const trackedRows = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .take(100);

    if (trackedRows.length === 0) {
      return [];
    }

    const crawlKeyPrefixes = (user.generatedCrawlKeys ?? [])
      .map((crawlKey) => normalizeCrawlKeyForJobPrefix(crawlKey))
      .filter((crawlKey) => crawlKey.length > 0)
      .map((crawlKey) => `job|${crawlKey}|`);

    if (crawlKeyPrefixes.length === 0) {
      return [];
    }

    const grouped = [];
    for (const trackedRow of trackedRows) {
      const company = await ctx.db.get(trackedRow.companyId);
      if (!company) {
        continue;
      }

      const companyJobs = await ctx.db
        .query("jobs")
        .withIndex("by_company", (q) => q.eq("companyId", company._id))
        .order("desc")
        .take(100);

      const matchingJobs = companyJobs.filter((job) =>
        typeof job.crawlKey === "string" &&
        crawlKeyPrefixes.some((prefix) => job.crawlKey?.startsWith(prefix)),
      );

      if (matchingJobs.length === 0) {
        continue;
      }

      grouped.push({
        company,
        trackedAt: trackedRow._creationTime,
        jobs: matchingJobs,
      });
    }

    return grouped.sort((a, b) => {
      const aNewest = a.jobs[0]?._creationTime ?? 0;
      const bNewest = b.jobs[0]?._creationTime ?? 0;
      return bNewest - aNewest;
    });
  },
});

export const getByCrawlKey = query({
  args: {
    crawlKey: v.string(),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db
      .query("jobs")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", args.crawlKey))
      .unique();
    if (!job) {
      return null;
    }

    const company = await ctx.db.get(job.companyId);
    return {
      ...job,
      company,
    };
  },
});

export const createJob = internalMutation({
  args: {
    companyId: v.id("companies"),
    crawlKey: v.optional(v.string()),
    title: v.string(),
    description: v.string(),
    requirements: v.string(),
    location: v.string(),
    salaryRange: v.optional(v.string()),
    employmentType: v.string(),
    applicationUrl: v.string(),
  },
  handler: async (ctx, args) => {
    const company = await ctx.db.get(args.companyId);
    if (!company) {
      throw new Error("Company not found");
    }

    const crawlKey =
      args.crawlKey?.trim() ||
      `manual|${String(args.companyId)}|${Date.now()}|${Math.random().toString(36).slice(2, 10)}`;

    const existingByCrawlKey = await ctx.db
      .query("jobs")
      .withIndex("by_crawl_key", (q) => q.eq("crawlKey", crawlKey))
      .unique();

    if (existingByCrawlKey) {
      if (existingByCrawlKey.companyId !== args.companyId) {
        throw new Error("crawlKey is already used by another company");
      }

      await ctx.db.patch(existingByCrawlKey._id, {
        crawlKey,
        title: args.title,
        description: args.description,
        requirements: args.requirements,
        location: args.location,
        salaryRange: args.salaryRange,
        employmentType: args.employmentType,
        applicationUrl: args.applicationUrl,
      });

      await ctx.scheduler.runAfter(0, internal.jobs.fanoutAlerts, {
        companyId: args.companyId,
        jobId: existingByCrawlKey._id,
        cursor: null,
      });

      return existingByCrawlKey._id;
    }

    const jobId = await ctx.db.insert("jobs", {
      companyId: args.companyId,
      crawlKey,
      title: args.title,
      description: args.description,
      requirements: args.requirements,
      location: args.location,
      salaryRange: args.salaryRange,
      employmentType: args.employmentType,
      applicationUrl: args.applicationUrl,
    });

    await ctx.db.patch(company._id, {
      openRoleCount: company.openRoleCount + 1,
    });

    await ctx.scheduler.runAfter(0, internal.jobs.fanoutAlerts, {
      companyId: args.companyId,
      jobId,
      cursor: null,
    });

    return jobId;
  },
});

export const fanoutAlerts = internalMutation({
  args: {
    companyId: v.id("companies"),
    jobId: v.id("jobs"),
    cursor: v.optional(v.union(v.string(), v.null())),
  },
  handler: async (ctx, args) => {
    const job = await ctx.db.get(args.jobId);
    if (!job || job.companyId !== args.companyId) {
      return { processed: 0, scheduledNextBatch: false };
    }

    const company = await ctx.db.get(args.companyId);
    if (!company) {
      return { processed: 0, scheduledNextBatch: false };
    }

    const batchSize = 50;
    let processed = 0;
    const page = await ctx.db
      .query("trackedCompanies")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .paginate({
        cursor: args.cursor ?? null,
        numItems: batchSize,
      });

    const trackers: Doc<"trackedCompanies">[] = page.page;

    for (const tracked of trackers) {
      const user = await ctx.db.get(tracked.userId);
      if (!user) {
        continue;
      }

      const existingAlert = await ctx.db
        .query("jobAlerts")
        .withIndex("by_user_and_job", (q) =>
          q.eq("userId", user._id).eq("jobId", args.jobId),
        )
        .unique();
      if (existingAlert) {
        processed += 1;
        continue;
      }

      const relevance = calculateRelevance(job, user);
      if (relevance.score < 70) {
        processed += 1;
        continue;
      }

      await ctx.db.insert("jobAlerts", {
        userId: user._id,
        jobId: args.jobId,
        companyId: args.companyId,
        relevanceScore: relevance.score,
        matchReasons: relevance.matchReasons,
        isRead: false,
      });

      if (relevance.score >= 85 && user.expoPushToken) {
        await ctx.scheduler.runAfter(0, internal.notifications.sendPushNotification, {
          expoPushToken: user.expoPushToken,
          title: `${company.name} posted a new role`,
          body: `${job.title} looks highly relevant to your profile.`,
          jobId: job._id,
        });
      }

      if (
        relevance.score >= 85 &&
        user.email &&
        (user.emailNotificationsEnabled ?? true)
      ) {
        const existingEmailNotification = await ctx.db
          .query("emailNotifications")
          .withIndex("by_user_and_job", (q) =>
            q.eq("userId", user._id).eq("jobId", args.jobId),
          )
          .unique();

        let emailNotificationId = existingEmailNotification?._id;
        const shouldScheduleEmail =
          !existingEmailNotification || existingEmailNotification.status === "failed";
        if (!existingEmailNotification) {
          emailNotificationId = await ctx.db.insert("emailNotifications", {
            userId: user._id,
            jobId: args.jobId,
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
            jobId: args.jobId,
          });
        }
      }

      processed += 1;
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.jobs.fanoutAlerts, {
        companyId: args.companyId,
        jobId: args.jobId,
        cursor: page.continueCursor,
      });
    }

    return {
      processed,
      scheduledNextBatch: !page.isDone,
    };
  },
});

export const backfillJobCrawlKeys = internalMutation({
  args: {
    cursor: v.optional(v.union(v.string(), v.null())),
    batchSize: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const batchSize = Math.max(1, Math.min(args.batchSize ?? 100, 250));
    const page = await ctx.db
      .query("jobs")
      .paginate({
        cursor: args.cursor ?? null,
        numItems: batchSize,
      });

    let updated = 0;
    for (const job of page.page) {
      if (job.crawlKey && job.crawlKey.trim().length > 0) {
        continue;
      }

      const candidate = `legacy|${String(job.companyId)}|${String(job._id)}`;
      const existing = await ctx.db
        .query("jobs")
        .withIndex("by_crawl_key", (q) => q.eq("crawlKey", candidate))
        .unique();
      if (existing && existing._id !== job._id) {
        throw new Error(`crawlKey collision while backfilling job ${job._id}`);
      }

      await ctx.db.patch(job._id, {
        crawlKey: candidate,
      });
      updated += 1;
    }

    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.jobs.backfillJobCrawlKeys, {
        cursor: page.continueCursor,
        batchSize,
      });
    }

    return {
      scanned: page.page.length,
      updated,
      scheduledNextBatch: !page.isDone,
      nextCursor: page.isDone ? null : page.continueCursor,
    };
  },
});


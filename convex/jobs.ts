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

function tokenize(value: string): string[] {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .map((token) => token.trim())
    .filter((token) => token.length > 0);
}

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
  }

  if (!targetJobTitle) {
    return 0;
  }

  const jobTokens = new Set(tokenize(jobTitle));
  const userTokens = new Set(tokenize(targetJobTitle));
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

  const normalizedCorpus = textCorpus.toLowerCase();
  let matchedCount = 0;
  let topSkill: string | null = null;

  for (const skill of skills) {
    const normalizedSkill = skill.trim().toLowerCase();
    if (!normalizedSkill) {
      continue;
    }
    if (normalizedCorpus.includes(normalizedSkill)) {
      matchedCount += 1;
      if (!topSkill) {
        topSkill = skill;
      }
    }
  }

  const ratio = Math.min(matchedCount / Math.max(skills.length, 1), 1);
  return { score: Math.round(ratio * 40), topSkill };
}

function inferPositionLevelFromText(text: string): PositionLevel | null {
  const normalized = text.toLowerCase();

  if (
    normalized.includes("intern") ||
    normalized.includes("internship") ||
    normalized.includes("trainee")
  ) {
    return "intern";
  }
  if (
    normalized.includes("junior") ||
    normalized.includes("entry level") ||
    normalized.includes("associate")
  ) {
    return "junior";
  }
  if (
    normalized.includes("senior") ||
    normalized.includes("staff") ||
    normalized.includes("principal") ||
    normalized.includes("lead")
  ) {
    return "senior";
  }
  if (normalized.includes("mid") || normalized.includes("mid level")) {
    return "mid";
  }

  return null;
}

function calculatePositionLevelScore(
  job: Pick<Doc<"jobs">, "title" | "description" | "requirements">,
  positionLevel?: PositionLevel,
): number {
  if (!positionLevel) {
    return 0;
  }

  const detectedLevel = inferPositionLevelFromText(
    `${job.title} ${job.description} ${job.requirements}`,
  );
  if (!detectedLevel) {
    return 0;
  }

  return detectedLevel === positionLevel ? 10 : 0;
}

function calculateLocationScore(
  jobLocation: string,
  locationPreference?: "remote" | "hybrid" | "onsite",
  locationCity?: string,
  locationCountry?: string,
): number {
  const normalizedLocation = jobLocation.toLowerCase();

  if (locationPreference === "remote" && normalizedLocation.includes("remote")) {
    return 20;
  }

  if (locationPreference === "hybrid" && normalizedLocation.includes("hybrid")) {
    return 20;
  }

  if (
    locationPreference === "onsite" &&
    ((locationCity && normalizedLocation.includes(locationCity.toLowerCase())) ||
      (locationCountry &&
        normalizedLocation.includes(locationCountry.toLowerCase())))
  ) {
    return 20;
  }

  return 0;
}

function normalizeEducationText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[.,/()\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toDegreeKeywords(degree: string): string[] {
  const normalized = normalizeEducationText(degree);
  const keywords = new Set<string>(normalized.split(" ").filter((token) => token.length >= 2));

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
  if (normalized.includes("bachelor")) {
    keywords.add("bachelor");
  }
  if (normalized.includes("master")) {
    keywords.add("master");
  }
  if (normalized.includes("mba")) {
    keywords.add("mba");
  }

  return Array.from(keywords);
}

function calculateDegreeScore(
  job: Pick<Doc<"jobs">, "description" | "requirements">,
  degree?: string,
): { score: number; matchedKeyword: string | null } {
  if (!degree || degree.trim().length === 0) {
    return { score: 0, matchedKeyword: null };
  }

  const jobText = normalizeEducationText(`${job.description} ${job.requirements}`);
  if (!jobText) {
    return { score: 0, matchedKeyword: null };
  }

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

  if (
    matchedKeyword.includes("computer science") ||
    matchedKeyword.includes("software engineering") ||
    matchedKeyword.includes("information technology")
  ) {
    return { score: 10, matchedKeyword };
  }

  return { score: 6, matchedKeyword };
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

  const reasonCandidates = [
    {
      points: titleScore,
      reason:
        titleScore >= 20 && preferredRoleLabel
          ? `Your target role '${preferredRoleLabel}' aligns with this position`
          : null,
      priority: 0,
    },
    {
      points: positionLevelScore,
      reason:
        positionLevelScore > 0 && user.positionLevel
          ? `This role matches your ${user.positionLevel} level preference`
          : null,
      priority: 1,
    },
    {
      points: skills.score,
      reason: skills.topSkill
        ? `Your skill in ${skills.topSkill} is directly mentioned in this role`
          : null,
      priority: 2,
    },
    {
      points: locationScore,
      reason:
        locationScore === 20 && user.locationPreference
          ? `This role matches your ${user.locationPreference} preference`
          : null,
      priority: 3,
    },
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
    const jobs = await ctx.db
      .query("jobs")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))
      .order("desc")
      .take(50);

    const user = await getCurrentUser(ctx);
    if (!user) {
      return jobs.map((job) => ({
        ...job,
        relevanceScore: 0,
        matchReasons: [],
      }));
    }

    return jobs
      .map((job) => {
        const relevance = calculateRelevance(job, user);
        return {
          ...job,
          relevanceScore: relevance.score,
          matchReasons: relevance.matchReasons,
        };
      })
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  },
});

export const createJob = internalMutation({
  args: {
    companyId: v.id("companies"),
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

    const jobId = await ctx.db.insert("jobs", {
      companyId: args.companyId,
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
      offset: 0,
    });

    return jobId;
  },
});

export const fanoutAlerts = internalMutation({
  args: {
    companyId: v.id("companies"),
    jobId: v.id("jobs"),
    offset: v.optional(v.number()),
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

    const offset = args.offset ?? 0;
    const batchSize = 50;
    let skipped = 0;
    let processed = 0;
    let hasMore = false;
    const trackers: Doc<"trackedCompanies">[] = [];

    for await (const tracked of ctx.db
      .query("trackedCompanies")
      .withIndex("by_company", (q) => q.eq("companyId", args.companyId))) {
      if (skipped < offset) {
        skipped += 1;
        continue;
      }
      if (trackers.length >= batchSize) {
        hasMore = true;
        break;
      }
      trackers.push(tracked);
    }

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

      processed += 1;
    }

    if (hasMore) {
      await ctx.scheduler.runAfter(0, internal.jobs.fanoutAlerts, {
        companyId: args.companyId,
        jobId: args.jobId,
        offset: offset + batchSize,
      });
    }

    return {
      processed,
      scheduledNextBatch: hasMore,
    };
  },
});


export type TargetRole = {
  key: string;
  label: string;
  synonyms: string[];
};

export type TargetRoleOption = {
  key: string;
  label: string;
};

const targetRoles: TargetRole[] = [
  { key: "software_engineer", label: "Software Engineer", synonyms: ["software engineer", "software developer", "sde", "developer"] },
  { key: "frontend_engineer", label: "Frontend Engineer", synonyms: ["frontend engineer", "front end engineer", "frontend developer", "ui engineer", "react developer"] },
  { key: "backend_engineer", label: "Backend Engineer", synonyms: ["backend engineer", "back end engineer", "backend developer", "api engineer"] },
  { key: "fullstack_engineer", label: "Full Stack Engineer", synonyms: ["full stack engineer", "fullstack engineer", "full stack developer", "fullstack developer"] },
  { key: "mobile_engineer", label: "Mobile Engineer", synonyms: ["mobile engineer", "ios developer", "android developer", "react native developer"] },
  { key: "devops_engineer", label: "DevOps Engineer", synonyms: ["devops engineer", "site reliability engineer", "sre", "platform engineer"] },
  { key: "qa_engineer", label: "QA Engineer", synonyms: ["qa engineer", "test engineer", "quality assurance engineer", "sdet"] },
  { key: "data_engineer", label: "Data Engineer", synonyms: ["data engineer", "etl engineer", "analytics engineer"] },
  { key: "data_scientist", label: "Data Scientist", synonyms: ["data scientist", "ml scientist", "machine learning scientist"] },
  { key: "machine_learning_engineer", label: "Machine Learning Engineer", synonyms: ["machine learning engineer", "ml engineer", "ai engineer"] },
  { key: "product_manager", label: "Product Manager", synonyms: ["product manager", "pm", "senior product manager", "staff product manager"] },
  { key: "product_designer", label: "Product Designer", synonyms: ["product designer", "ux designer", "ui ux designer", "ui designer"] },
  { key: "ux_researcher", label: "UX Researcher", synonyms: ["ux researcher", "user researcher"] },
  { key: "business_analyst", label: "Business Analyst", synonyms: ["business analyst", "ba"] },
  { key: "solutions_engineer", label: "Solutions Engineer", synonyms: ["solutions engineer", "sales engineer", "pre sales engineer"] },
  { key: "customer_success_manager", label: "Customer Success Manager", synonyms: ["customer success manager", "csm"] },
  { key: "account_executive", label: "Account Executive", synonyms: ["account executive", "ae", "sales executive"] },
  { key: "marketing_manager", label: "Marketing Manager", synonyms: ["marketing manager", "product marketing manager", "growth marketing manager"] },
  { key: "operations_manager", label: "Operations Manager", synonyms: ["operations manager", "program manager", "technical program manager", "tpm"] },
];

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function toTitleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

export function normalizeRoleLabel(value: string): string {
  return normalize(value);
}

export function buildRoleKeyFromLabel(value: string): string {
  return normalizeRoleLabel(value).replace(/\s+/g, "_");
}

export function formatRoleLabel(value: string): string {
  return toTitleCase(normalizeRoleLabel(value));
}

export function listTargetRoles(): TargetRoleOption[] {
  return targetRoles.map((role) => ({ key: role.key, label: role.label }));
}

export function getRoleLabelByKey(key: string): string | null {
  const role = targetRoles.find((item) => item.key === key);
  return role?.label ?? null;
}

export function isBuiltInRoleKey(key: string): boolean {
  return targetRoles.some((role) => role.key === key);
}

export function normalizeRoleKey(input: string | undefined): string | null {
  if (!input) {
    return null;
  }

  const normalizedInput = normalize(input);
  if (!normalizedInput) {
    return null;
  }

  for (const role of targetRoles) {
    if (normalize(role.label) === normalizedInput) {
      return role.key;
    }
    if (role.synonyms.some((synonym) => normalize(synonym) === normalizedInput)) {
      return role.key;
    }
  }

  return null;
}

export function inferRoleKeyFromJobTitle(jobTitle: string): string | null {
  const normalizedTitle = normalize(jobTitle);
  if (!normalizedTitle) {
    return null;
  }

  for (const role of targetRoles) {
    if (normalizedTitle.includes(normalize(role.label))) {
      return role.key;
    }
    if (
      role.synonyms.some((synonym) => normalizedTitle.includes(normalize(synonym)))
    ) {
      return role.key;
    }
  }

  return null;
}

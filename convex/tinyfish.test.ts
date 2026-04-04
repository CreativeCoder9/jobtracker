/// <reference types="vite/client" />
import { expect, test } from "vitest";

import { buildTinyFishGoal } from "./tinyfish";

test("tinyfish goal includes field-purpose guardrails and single-submit guidance", () => {
  const goal = buildTinyFishGoal({
    companyName: "Allianz",
    crawlurl: "https://careers.allianz.com/",
    targetRole: "Software Engineer",
    position: "junior",
    locationPreference: "onsite",
    city: "Bengaluru",
    country: "India",
  });

  expect(goal).toContain("verify the purpose of that field");
  expect(goal).toContain("Never type role text into a location field");
  expect(goal).toContain("If the site has separate role and location fields, fill both correctly and submit once.");
  expect(goal).toContain("If the site has a single global search field, combine role and location in one query and submit once.");
  expect(goal).toContain("Return only strict JSON");
});


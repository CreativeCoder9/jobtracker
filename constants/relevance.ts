import { colors } from "./theme";

const LOW_RELEVANCE_MAX = 50;
const HIGH_RELEVANCE_MIN = 80;

export function getRelevanceRingColor(score: number) {
  if (score > HIGH_RELEVANCE_MIN) {
    return colors.secondaryContainer;
  }

  if (score > LOW_RELEVANCE_MAX) {
    return colors.primaryContainer;
  }

  return colors.outline;
}

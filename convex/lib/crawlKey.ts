type CrawlKeyInput = {
  companyName: string;
  crawlurl: string;
  targetRole: string;
  position: string;
  locationPreference: string;
  city: string;
  country: string;
};

function normalizeSegment(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function buildCrawlKey(input: CrawlKeyInput): string {
  return [
    normalizeSegment(input.companyName),
    normalizeSegment(input.crawlurl),
    normalizeSegment(input.targetRole),
    normalizeSegment(input.position),
    normalizeSegment(input.locationPreference),
    normalizeSegment(input.city),
    normalizeSegment(input.country),
  ].join("|");
}


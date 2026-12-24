const SIGNALS = [
  [/\bbreaking change/i, 30, "breaking change"],
  [/\bdeprecat/i, 25, "deprecation"],
  [/\bsecurity (?:fix|advisory|vulnerabilit)/i, 25, "security"],
  [/\bremoved?\b|\bremoval\b/i, 15, "removal"],
  [/\brenamed?\b/i, 12, "rename"],
  [/\bmigrat(?:e|ion)\b/i, 12, "migration"],
  [/\bsunset\b|\bend[- ]of[- ]life\b|\bEOL\b/i, 18, "sunset"],
  [/\bchangelog\b|\brelease notes\b/i, 10, "changelog"],
  [/\bv?\d+\.\d+\.\d+\b/, 6, "version"],
];

const TRUSTED_HINTS = [
  "github.com", "docs.", "/docs", "changelog", "releases", "blog.", "/blog",
];

/**
 * Score one search result for one dependency, 0-100.
 * Returns { score, severity, signals }.
 */
export function scoreResult(dep, result, now = Date.now()) {
  const haystack = `${result.title}\n${result.url}\n${(result.highlights || []).join("\n")}\n${result.text || ""}`;
  let score = 0;
  const signals = [];

  for (const [pattern, weight, label] of SIGNALS) {
    if (pattern.test(haystack)) {
      score += weight;
      signals.push(label);
    }
  }

  const bare = dep.name.replace(/^@[^/]+\//, "").toLowerCase();
  const titleUrl = `${result.title} ${result.url}`.toLowerCase();
  if (titleUrl.includes(bare)) score += 15;
  else if (haystack.toLowerCase().includes(bare)) score += 5;
  else score -= 20; // probably not about this package at all

  if (TRUSTED_HINTS.some((h) => result.url.toLowerCase().includes(h))) score += 8;

  if (result.publishedDate) {
    const ageDays = (now - new Date(result.publishedDate).getTime()) / 86400_000;
    if (ageDays <= 7) score += 10;
    else if (ageDays <= 30) score += 5;
    else if (ageDays > 180) score -= 10;
  }

  if (dep.usedIn.length >= 5) score += 8;
  else if (dep.usedIn.length >= 1) score += 4;

  score = Math.max(0, Math.min(100, score));
  const severity = score >= 70 ? "high" : score >= 45 ? "medium" : "low";
  return { score, severity, signals };
}

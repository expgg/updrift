/**
 * Minimal Exa Search client (zero dependencies).
 * API reference: https://exa.ai/docs/reference/search.md
 */
export async function exaSearch({ apiKey, query, lookbackDays = 30, numResults = 5, includeDomains, type = "auto", fetchImpl = fetch }) {
  const startPublishedDate = new Date(Date.now() - lookbackDays * 86400_000).toISOString();
  const body = {
    query,
    type,
    numResults,
    startPublishedDate,
    contents: { highlights: true },
  };
  if (includeDomains?.length) body.includeDomains = includeDomains;

  const res = await fetchImpl("https://api.exa.ai/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Exa search failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  const data = await res.json();
  return (data.results || []).map((r) => ({
    title: r.title || r.url,
    url: r.url,
    publishedDate: r.publishedDate || null,
    highlights: r.highlights || [],
    text: r.text || "",
  }));
}

export function buildQuery(dep) {
  const bare = dep.name.replace(/^@[^/]+\//, "");
  return `${dep.name} ${bare} changelog release notes breaking changes deprecation migration guide`;
}

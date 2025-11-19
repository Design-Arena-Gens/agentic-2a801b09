import { NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

const SOURCES: Record<string, { name: string; url: string }> = {
  hn: { name: "Hacker News", url: "https://hnrss.org/frontpage" },
  bbc: { name: "BBC World", url: "http://feeds.bbci.co.uk/news/world/rss.xml" },
  verge: { name: "The Verge", url: "https://www.theverge.com/rss/index.xml" },
  nyt: { name: "NYTimes World", url: "https://rss.nytimes.com/services/xml/rss/nyt/World.xml" },
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
});

function parseDate(value: any): string | null {
  if (!value) return null;
  const d = new Date(value);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

function normalizeItems(obj: any, sourceKey: string) {
  // Try to support common RSS/Atom shapes
  const items: any[] =
    obj?.rss?.channel?.item ??
    obj?.feed?.entry ??
    obj?.channel?.item ??
    obj?.items ??
    [];

  return (Array.isArray(items) ? items : [items])
    .filter(Boolean)
    .map((raw) => {
      const title = raw.title?._text || raw.title || raw["media:title"] || "Untitled";
      const link =
        (typeof raw.link === "string" ? raw.link : raw.link?.href || raw.link?.[0]?.href) ||
        raw.guid?._text ||
        raw.guid ||
        "";
      const pub = raw.pubDate || raw.published || raw.updated || raw["dc:date"]; 
      const publishedAt = parseDate(pub) || new Date().toISOString();
      const description = raw.description || raw.summary || "";

      return {
        id: link || `${sourceKey}:${title}:${publishedAt}`,
        title: typeof title === "string" ? title : String(title),
        link: typeof link === "string" ? link : String(link),
        source: SOURCES[sourceKey]?.name || sourceKey,
        publishedAt,
        description: typeof description === "string" ? description : undefined,
      };
    });
}

async function fetchWithTimeout(url: string, ms: number): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { signal: controller.signal, headers: { "user-agent": "NEWSAGENT/1.0" } });
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const sourcesParam = (searchParams.get("sources") || "").split(",").map((s) => s.trim()).filter(Boolean);
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const limit = Math.min(200, Math.max(10, Number(searchParams.get("limit") || 100)));

  const activeKeys = sourcesParam.length > 0 ? sourcesParam : Object.keys(SOURCES);

  const results = await Promise.allSettled(
    activeKeys.map(async (key) => {
      const s = SOURCES[key];
      if (!s) return [];
      const res = await fetchWithTimeout(s.url, 12_000);
      if (!res.ok) return [];
      const xml = await res.text();
      const parsed = parser.parse(xml);
      return normalizeItems(parsed, key);
    })
  );

  const allArticles = results
    .flatMap((r) => (r.status === "fulfilled" ? r.value : []))
    .filter((a) => a && a.title && a.link);

  const filtered = q
    ? allArticles.filter((a) =>
        a.title.toLowerCase().includes(q) || (a.description?.toLowerCase().includes(q) ?? false)
      )
    : allArticles;

  const sorted = filtered.sort((a, b) => (a.publishedAt > b.publishedAt ? -1 : 1)).slice(0, limit);

  return NextResponse.json(
    { articles: sorted },
    {
      headers: {
        "cache-control": "s-maxage=180, stale-while-revalidate=300",
      },
    }
  );
}

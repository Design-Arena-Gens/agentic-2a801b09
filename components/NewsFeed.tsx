"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type Article = {
  id: string;
  title: string;
  link: string;
  source: string;
  publishedAt: string; // ISO string
  description?: string;
};

type ApiResponse = {
  articles: Article[];
};

const ALL_SOURCES: Record<string, string> = {
  hn: "Hacker News",
  bbc: "BBC World",
  verge: "The Verge",
  nyt: "NYTimes World",
};

function useDebounced<T>(value: T, delayMs: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export default function NewsFeed() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounced(query, 350);
  const [selected, setSelected] = useState<string[]>(Object.keys(ALL_SOURCES));
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const sourcesParam = useMemo(
    () => selected.join(","),
    [selected]
  );

  async function load() {
    if (!sourcesParam) {
      setArticles([]);
      return;
    }
    const params = new URLSearchParams();
    params.set("sources", sourcesParam);
    if (debouncedQuery.trim().length > 0) params.set("q", debouncedQuery.trim());

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/news?${params.toString()}`, {
        signal: controller.signal,
        headers: { "cache-control": "no-cache" },
      });
      if (!res.ok) throw new Error(`Request failed: ${res.status}`);
      const data: ApiResponse = await res.json();
      setArticles(data.articles);
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        setError(err?.message || "Failed to load");
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, sourcesParam]);

  function toggleSource(key: string) {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  return (
    <div>
      <div className="controls">
        <div className="searchbar">
          <input
            placeholder="Search titles across sources..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search"
          />
          <button onClick={load} aria-label="Refresh">
            ? Refresh
          </button>
        </div>
        <div className="sources" role="group" aria-label="Sources">
          {Object.entries(ALL_SOURCES).map(([key, label]) => (
            <label key={key} className="chip">
              <input
                type="checkbox"
                checked={selected.includes(key)}
                onChange={() => toggleSource(key)}
                aria-label={label}
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      {loading && <div className="loading">Loading?</div>}
      {error && <div className="error">{error}</div>}

      {!loading && articles.length === 0 && (
        <div className="empty">No results. Try changing filters or search.</div>
      )}

      <div className="feed">
        {articles.map((a) => (
          <article key={a.id} className="card">
            <a href={a.link} target="_blank" rel="noopener noreferrer">
              <div className="title">{a.title}</div>
            </a>
            <div className="meta">
              <span className="badge">{a.source}</span>
              <time dateTime={a.publishedAt}>
                {new Date(a.publishedAt).toLocaleString()}
              </time>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

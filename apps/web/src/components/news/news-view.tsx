"use client";

import { useEffect, useMemo, useState } from "react";
import { I } from "@/components/icons";
import { formatDateTime, timeAgo } from "@/lib/format";
import type { NewsItem } from "@/lib/types";

const PER = 6;

export function NewsView({ news }: { news: NewsItem[] }) {
  const [tag, setTag] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    news.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return [...set].sort();
  }, [news]);

  const filtered = useMemo(() => {
    if (!tag) return news;
    return news.filter((n) => n.tags.includes(tag));
  }, [news, tag]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const slice = filtered.slice((page - 1) * PER, page * PER);

  useEffect(() => {
    setPage(1);
  }, [tag]);

  return (
    <div style={{ flex: 1, overflow: "auto" }}>
      <div
        style={{
          padding: "14px 24px",
          borderBottom: "1px solid var(--border)",
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <I.Filter size={13} style={{ color: "var(--text-3)" }} />
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>
          Filtrar por tag:
        </span>
        <button
          className={`btn sm ${!tag ? "primary" : "ghost"}`}
          style={{ height: 24, padding: "0 10px" }}
          onClick={() => setTag(null)}
        >
          Todos
        </button>
        {allTags.map((t) => (
          <button
            key={t}
            className={`btn sm ${tag === t ? "primary" : "ghost"}`}
            style={{
              height: 24,
              padding: "0 10px",
              fontFamily:
                tag === t ? "inherit" : "var(--font-geist-mono), monospace",
              fontSize: 11,
            }}
            onClick={() => setTag(t)}
          >
            {t}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <span
          className="num"
          style={{ fontSize: 12, color: "var(--text-3)" }}
        >
          {filtered.length} resultados
        </span>
      </div>

      <div style={{ padding: 24, maxWidth: 880, margin: "0 auto" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {slice.map((n) => (
            <a
              key={n.id}
              href={n.url}
              onClick={(e) => e.preventDefault()}
              style={{
                display: "block",
                padding: "18px 0",
                borderBottom: "1px solid var(--border)",
                color: "var(--text)",
                textDecoration: "none",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  fontSize: 11,
                  color: "var(--text-3)",
                  marginBottom: 6,
                }}
              >
                <span style={{ fontWeight: 500, color: "var(--text-2)" }}>
                  {n.source}
                </span>
                <span>·</span>
                <span className="num">{formatDateTime(n.time)}</span>
                <span>·</span>
                <span className="num">{timeAgo(n.time)}</span>
                <span style={{ flex: 1 }} />
                {n.tags.map((t) => (
                  <span
                    key={t}
                    style={{
                      fontFamily: "var(--font-geist-mono), monospace",
                      fontSize: 10,
                      color: "var(--text-2)",
                      border: "1px solid var(--border)",
                      padding: "1px 6px",
                      borderRadius: 4,
                    }}
                  >
                    {t}
                  </span>
                ))}
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 500,
                  marginBottom: 4,
                  lineHeight: 1.35,
                }}
              >
                {n.title}
                <I.External
                  size={11}
                  style={{
                    color: "var(--text-3)",
                    marginLeft: 6,
                    verticalAlign: "baseline",
                  }}
                />
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "var(--text-2)",
                  lineHeight: 1.5,
                }}
              >
                {n.summary}
              </div>
            </a>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            padding: "24px 0",
          }}
        >
          <button
            className="btn sm"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <I.ChevLeft size={12} /> Anterior
          </button>
          <span
            className="num"
            style={{ fontSize: 12, color: "var(--text-2)", padding: "0 10px" }}
          >
            página {page} de {pages}
          </span>
          <button
            className="btn sm"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Siguiente <I.ChevRight size={12} />
          </button>
        </div>
      </div>
    </div>
  );
}

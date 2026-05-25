"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { HomeGuide } from "@/lib/types";

export function SearchableGuideList({ guides }: { guides: HomeGuide[] }) {
  const [query, setQuery] = useState("");
  const filteredGuides = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return guides;
    }

    return guides.filter((guide) => guide.title.toLowerCase().includes(normalizedQuery));
  }, [guides, query]);

  return (
    <>
      <div className="search-control">
        <input
          className="home-guide-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar historia"
        />
        {query ? (
          <button className="search-clear" type="button" aria-label="Limpar busca" onClick={() => setQuery("")}>
            X
          </button>
        ) : null}
      </div>
      <div className="guide-list">
        {filteredGuides.length ? (
          filteredGuides.map((guide) => (
            <Link className="guide-link" href={`/historias/${guide.slug}`} key={guide.id}>
              <strong>{guide.title}</strong>
              {guide.summary ? <span>{guide.summary}</span> : null}
            </Link>
          ))
        ) : (
          <p className="empty-state">Nenhuma historia encontrada.</p>
        )}
      </div>
    </>
  );
}

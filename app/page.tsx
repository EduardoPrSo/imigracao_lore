import { Star } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { HomeGuide } from "@/lib/types";
import { SearchableGuideList } from "./SearchableGuideList";

export default async function Home() {
  const supabase = await createClient();
  const { data: guides } = await supabase
    .from("guides")
    .select("id, slug, title, summary")
    .eq("published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<HomeGuide[]>();

  return (
    <main className="home-grid">
      <section className="hero-area">
        <h1 className="hero-title">IMMIGRATION LORE</h1>
      </section>

      <aside className="guide-panel" aria-label="Guias de historias">
        <h2 className="panel-title">
          <Star size={34} aria-hidden="true" />
          HISTÓRIAS
        </h2>
        {guides?.length ? <SearchableGuideList guides={guides} /> : <p className="empty-state">Nenhuma guia publicada ainda.</p>}
      </aside>
    </main>
  );
}

import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Figure, GuideWithFigures } from "@/lib/types";
import { CopyImageButton } from "./CopyImageButton";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const sections = [
  { key: "resumo", title: "Resumo", field: "resumo_content" },
  { key: "personagens", title: "Personagens", field: "personagens_content" },
  { key: "historia", title: "História", field: "historia_content" },
  { key: "pistas", title: "Pistas", field: "pistas_content" }
] as const;

function figurePublicUrl(supabase: Awaited<ReturnType<typeof createClient>>, figure: Figure) {
  const isExternalImage = /^https?:\/\//.test(figure.image_path);
  const { data } = supabase.storage.from("figures").getPublicUrl(figure.image_path);
  const imageUrl = isExternalImage ? `/api/image-proxy?url=${encodeURIComponent(figure.image_path)}` : data.publicUrl;
  const copyUrl = isExternalImage ? figure.image_path : data.publicUrl;

  return { imageUrl, copyUrl };
}

export default async function StoryPage({ params }: PageProps) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: guide } = await supabase
    .from("guides")
    .select("*, figures(*)")
    .eq("slug", slug)
    .eq("published", true)
    .order("sort_order", { foreignTable: "figures", ascending: true })
    .single<GuideWithFigures>();

  if (!guide) {
    notFound();
  }

  const figures = [...(guide.figures ?? [])].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <main className="content-wrap">
      <header className="story-header">
        <h1>{guide.title}</h1>
        {guide.summary ? <p className="hero-copy">{guide.summary}</p> : null}
      </header>

      {sections.map((section) => {
        const sectionText =
          section.key === "historia"
            ? ((guide.historia_content ?? guide.content ?? "") as string)
            : ((guide[section.field] ?? "") as string);
        const sectionFigures = figures.filter((figure) => (figure.category ?? "historia") === section.key);

        if (!sectionText && !sectionFigures.length) {
          return null;
        }

        return (
          <section className="story-section" key={section.key}>
            <h2>{section.title}</h2>
            {sectionText ? <article className="story-body rich-content" dangerouslySetInnerHTML={{ __html: sectionText }} /> : null}
            {sectionFigures.length ? (
              <div className="figure-grid" aria-label={`Imagens de ${section.title}`}>
                {sectionFigures.map((figure) => {
                  const { imageUrl, copyUrl } = figurePublicUrl(supabase, figure);

                  return (
                    <figure className="figure-card" key={figure.id}>
                      <img src={imageUrl} alt={figure.caption ?? guide.title} />
                      <figcaption className="figure-footer">
                        <p>{figure.caption ?? "Imagem do acervo"}</p>
                        <CopyImageButton url={copyUrl} />
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            ) : null}
          </section>
        );
      })}

      {(() => {
        if (!guide.etapas_content) return null;
        let etapas: Array<{ id: string; number: number; content: string }> = [];
        try {
          etapas = JSON.parse(guide.etapas_content);
        } catch {
          return null;
        }
        return etapas.map((etapa) => {
          if (!etapa.content) return null;
          return (
            <section className="story-section" key={etapa.id}>
              <h2>Etapa {etapa.number}</h2>
              <article className="story-body rich-content" dangerouslySetInnerHTML={{ __html: etapa.content }} />
            </section>
          );
        });
      })()}
    </main>
  );
}

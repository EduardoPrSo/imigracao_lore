import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Figure, Guide } from "@/lib/types";
import { GuideRichEditor } from "./GuideRichEditor";

type GuideRow = Guide & {
  figures: Figure[];
};

export default async function AdminEditorPage({
  searchParams
}: {
  searchParams: Promise<{ guide?: string; error?: string; saved?: string; imageSaved?: string }>;
}) {
  const { isAdmin } = await requireUser();
  const params = await searchParams;
  const supabase = await createClient();

  const { data: guides } = await supabase
    .from("guides")
    .select("*, figures(*)")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .returns<GuideRow[]>();

  const guideList = guides ?? [];
  const selectedGuide =
    params.guide && params.guide !== "new"
      ? guideList.find((guide) => guide.id === params.guide) ?? null
      : null;

  return (
    <main className="admin-wrap editor-page">
      <header className="story-header">
        <h1>Editor administrativo</h1>
        <p className="hero-copy">
          Selecione uma historia existente para editar, crie uma nova historia ou remova uma historia publicada.
        </p>
        {params.error ? <p className="field-hint">Erro: {params.error}</p> : null}
        {params.saved === "1" ? <p className="page-notice">Alteracoes salvas com sucesso.</p> : null}
        {params.imageSaved === "1" ? <p className="page-notice">Imagem enviada com sucesso.</p> : null}
      </header>

      <GuideRichEditor
        guides={guideList}
        selectedGuide={selectedGuide}
        isAdmin={isAdmin}
        saved={params.saved === "1"}
        imageSaved={params.imageSaved === "1"}
        storageUrl={process.env.NEXT_PUBLIC_SUPABASE_URL!}
      />
    </main>
  );
}

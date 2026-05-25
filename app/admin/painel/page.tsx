import { ShieldPlus, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { addAdmin, removeAdmin } from "../actions";

type AdminRow = {
  user_id: string;
  profiles: Profile | null;
};

export default async function AdminPanelPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();

  const { data: admins } = await supabase
    .from("admins")
    .select("user_id, profiles(*)")
    .order("created_at", { ascending: true })
    .returns<AdminRow[]>();

  return (
    <main className="admin-wrap">
      <header className="story-header">
        <h1>Painel administrativo</h1>
        <p className="hero-copy">Adicione ou remova administradores usando o Discord ID.</p>
        {params.error ? <p className="field-hint">Erro: {params.error}</p> : null}
      </header>

      <section className="admin-card admin-permission-card">
        <h2>Permissao de administrador</h2>
        <form action={addAdmin} className="form-grid">
          <input name="return_to" type="hidden" value="/admin/painel" />
          <div className="form-row">
            <label htmlFor="discord_id">Discord ID</label>
            <input id="discord_id" name="discord_id" placeholder="Exemplo: 491713426196922400" required />
            <span className="field-hint">A pessoa precisa ter entrado no site pelo Discord pelo menos uma vez.</span>
          </div>
          <button className="button" type="submit">
            <ShieldPlus size={18} aria-hidden="true" />
            Adicionar administrador
          </button>
        </form>

        <div className="admin-list">
          {admins?.length ? (
            admins.map((admin) => (
              <div className="admin-item" key={admin.user_id}>
                <div>
                  <strong>{admin.profiles?.display_name ?? admin.user_id}</strong>
                  <p>{admin.profiles?.discord_id ?? "sem Discord ID"}</p>
                </div>
                <form action={removeAdmin}>
                  <input name="return_to" type="hidden" value="/admin/painel" />
                  <input name="user_id" type="hidden" value={admin.user_id} />
                  <button className="button danger" type="submit">
                    <Trash2 size={18} aria-hidden="true" />
                    Remover administrador
                  </button>
                </form>
              </div>
            ))
          ) : (
            <p className="empty-state">Nenhum administrador adicional cadastrado.</p>
          )}
        </div>
      </section>
    </main>
  );
}

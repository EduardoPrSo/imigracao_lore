import { ShieldCheck, ShieldPlus, Trash2 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { addAdmin, removeAdmin } from "../actions";

type AdminRow = {
  user_id: string;
};

type VisibleAdmin = {
  userId: string;
  profile: Profile | null;
  isSuperAdmin: boolean;
  canRemove: boolean;
};

export default async function AdminPanelPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { user, profile } = await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();

  const [{ data: adminRows }, { data: superAdmins }] = await Promise.all([
    supabase
      .from("admins")
      .select("user_id")
      .returns<AdminRow[]>(),
    supabase.from("profiles").select("*").eq("is_super_admin", true).returns<Profile[]>()
  ]);

  const adminUserIds = adminRows?.map((admin) => admin.user_id) ?? [];
  const { data: adminProfiles } = adminUserIds.length
    ? await supabase.from("profiles").select("*").in("id", adminUserIds).returns<Profile[]>()
    : { data: [] as Profile[] };

  const profilesById = new Map((adminProfiles ?? []).map((profile) => [profile.id, profile]));
  const adminsById = new Map<string, VisibleAdmin>();

  for (const admin of adminRows ?? []) {
    adminsById.set(admin.user_id, {
      userId: admin.user_id,
      profile: profilesById.get(admin.user_id) ?? null,
      isSuperAdmin: Boolean(profilesById.get(admin.user_id)?.is_super_admin),
      canRemove: admin.user_id !== user.id && !profilesById.get(admin.user_id)?.is_super_admin
    });
  }

  for (const profile of superAdmins ?? []) {
    adminsById.set(profile.id, {
      userId: profile.id,
      profile,
      isSuperAdmin: true,
      canRemove: false
    });
  }

  if (profile && !adminsById.has(profile.id)) {
    adminsById.set(profile.id, {
      userId: profile.id,
      profile,
      isSuperAdmin: true,
      canRemove: false
    });
  }

  const admins = [...adminsById.values()].sort((a, b) =>
    (a.profile?.display_name ?? a.userId).localeCompare(b.profile?.display_name ?? b.userId)
  );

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
          {admins.length ? (
            admins.map((admin) => (
              <div className="admin-item" key={admin.userId}>
                <div className="admin-person">
                  {admin.profile?.avatar_url ? <img src={admin.profile.avatar_url} alt="" /> : null}
                  <div>
                    <strong>{admin.profile?.display_name ?? admin.userId}</strong>
                    <p>{admin.profile?.discord_id ?? "sem Discord ID"}</p>
                    {admin.isSuperAdmin ? (
                      <span className="role-badge">
                        <ShieldCheck size={14} aria-hidden="true" />
                        Super admin
                      </span>
                    ) : null}
                  </div>
                </div>
                {admin.canRemove ? (
                  <form action={removeAdmin}>
                    <input name="return_to" type="hidden" value="/admin/painel" />
                    <input name="user_id" type="hidden" value={admin.userId} />
                    <button className="button danger" type="submit">
                      <Trash2 size={18} aria-hidden="true" />
                      Remover administrador
                    </button>
                  </form>
                ) : (
                  <span className="field-hint">Protegido</span>
                )}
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

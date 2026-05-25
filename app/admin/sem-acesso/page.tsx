import Link from "next/link";
import { ensureProfile } from "@/lib/auth";

export default async function NoAdminAccessPage() {
  const { user, profile, isAdmin } = await ensureProfile();

  return (
    <main className="login-wrap">
      <section className="admin-card">
        <h1>Acesso administrativo</h1>
        <p className="hero-copy">
          Voce esta logado, mas esta conta ainda nao esta marcada como administradora no Supabase.
        </p>
        <div className="admin-item">
          <div>
            <strong>Discord ID detectado</strong>
            <p>{profile?.discord_id ?? "Nenhum Discord ID foi salvo no perfil ainda."}</p>
          </div>
        </div>
        <div className="admin-item">
          <div>
            <strong>Status detectado</strong>
            <p>
              Usuario: {user?.id ?? "sem login"} | Admin: {isAdmin ? "sim" : "nao"}
            </p>
          </div>
        </div>
        <p className="field-hint">
          Para liberar, rode o arquivo supabase/add-initial-admin.sql no SQL Editor do Supabase e atualize esta pagina.
        </p>
        <Link href="/" className="button secondary">
          Voltar para o site
        </Link>
      </section>
    </main>
  );
}

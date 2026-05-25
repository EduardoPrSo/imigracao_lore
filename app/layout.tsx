import type { Metadata } from "next";
import Link from "next/link";
import { Home, LogIn, LogOut, PenLine, Shield } from "lucide-react";
import { ensureProfile } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Immigration Lore",
  description: "Acervo de historias de imigracao com textos e figuras."
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, profile, isAdmin } = await ensureProfile();
  const displayName = profile?.display_name ?? user?.email ?? "Usuario";

  return (
    <html lang="pt-BR">
      <body>
        <div className="site-shell">
          <header className="topbar">
            <Link href="/" className="brand">
              <Home size={24} aria-hidden="true" />
              <span className="sr-only">Pagina inicial</span>
            </Link>
            <nav className="nav-actions" aria-label="Navegacao principal">
              <Link href={user ? "/admin/editor" : "/login"} className="button secondary">
                <PenLine size={18} aria-hidden="true" />
                EDITAR
              </Link>
              {isAdmin ? (
                <Link href="/admin/painel" className="button secondary">
                  <Shield size={18} aria-hidden="true" />
                  Painel administrativo
                </Link>
              ) : null}
              {user ? (
                <div className="topbar-user">
                  {profile?.avatar_url ? (
                    <img className="topbar-avatar" src={profile.avatar_url} alt="" />
                  ) : (
                    <span className="topbar-avatar topbar-avatar-fallback" aria-hidden="true">
                      {displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="topbar-name">{displayName}</span>
                  <form action={signOut}>
                    <button className="icon-button" type="submit" aria-label="Sair" title="Sair">
                      <LogOut size={18} aria-hidden="true" />
                    </button>
                  </form>
                </div>
              ) : (
                <Link href="/login" className="button secondary">
                  <LogIn size={18} aria-hidden="true" />
                  Entrar
                </Link>
              )}
            </nav>
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}

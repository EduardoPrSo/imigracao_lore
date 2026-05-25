import { MessageCircle } from "lucide-react";
import { signInWithDiscord } from "./actions";

export default function LoginPage() {
  return (
    <main className="login-wrap">
      <section className="admin-card">
        <h1>Entrar</h1>
        <p className="hero-copy">Use sua conta do Discord para acessar o painel quando você for administrador.</p>
        <form action={signInWithDiscord}>
          <button className="button" type="submit">
            <MessageCircle size={18} aria-hidden="true" />
            Entrar com Discord
          </button>
        </form>
      </section>
    </main>
  );
}

# historias imigração

Site em Next.js com autenticação via Discord pelo Supabase, painel administrativo, guias editáveis e upload de figuras para Supabase Storage.

## Rodar localmente

1. Instale as dependências:

```bash
npm install
```

2. Copie `.env.example` para `.env.local` e preencha:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU_PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=SUA_CHAVE_ANON
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

3. No Supabase, abra o SQL Editor e rode `supabase/schema.sql`.

4. Em Authentication > Providers > Discord, habilite o Discord e cole o Client ID e o Client Secret do seu aplicativo Discord.

No Discord Developer Portal, em OAuth2 > Redirects, adicione o callback do Supabase:

```text
https://ctviaoizmgjjndniugif.supabase.co/auth/v1/callback
```

No Supabase, em Authentication > URL Configuration, adicione os redirects do site:

```text
http://localhost:3000/auth/callback
```

Em produção, use também:

```text
https://seu-dominio.com/auth/callback
```

Não coloque o Client Secret em variáveis `NEXT_PUBLIC_*`, porque tudo que começa com `NEXT_PUBLIC_` pode ir para o navegador.

5. Entre uma vez no site usando Discord. Depois, no SQL Editor do Supabase, transforme seu usuário inicial em super admin.

Para o Discord ID `491713426196922400`, você pode rodar direto o arquivo `supabase/add-initial-admin.sql`, ou usar:

```sql
update public.profiles
set is_super_admin = true
where discord_id = '491713426196922400';
```

Depois disso, novos administradores podem ser adicionados pelo próprio painel `/admin`, usando o Discord ID da pessoa. Ela precisa ter entrado no site pelo Discord ao menos uma vez.

6. Inicie o servidor:

```bash
npm run dev
```

## Estrutura

- `/` mostra a página inicial com o título "historias imigração" e as guias na lateral direita.
- `/historias/[slug]` mostra texto, figuras e botão para copiar o link público de cada imagem.
- `/login` faz login com Discord.
- `/admin/editor` abre o editor de historias: selecionar guia existente, criar nova guia, editar texto formatado, adicionar imagens, remover imagens e remover guias.
- `/admin/painel` abre o painel administrativo para adicionar ou remover administradores por Discord ID.

Permissoes atuais:

- Qualquer pessoa logada com Discord pode acessar `/admin/editor`, criar guias e editar textos/imagens.
- Somente administradores podem remover guias, remover imagens e acessar `/admin/painel`.
- Para aplicar essa mudanca no Supabase, rode `supabase/editor-permissions.sql` no SQL Editor.
- Para habilitar as categorias Resumo, Personagens, Historia e Pistas em um banco ja existente, rode tambem `supabase/category-sections.sql`.

As imagens ficam no bucket público `figures` do Supabase Storage.

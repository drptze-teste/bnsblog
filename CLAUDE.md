# bns-blog — Contexto do Projeto

> ⚠️ Projeto **bns-blog** (blog da Benesse Gestão Esportiva). NÃO confundir com os outros
> projetos da pasta `Downloads`. Confirmar a pasta/remote antes de qualquer git/deploy.

## O que é
Blog institucional da **Benesse Gestão Esportiva** — eventos corporativos, bem-estar, NR-1,
gestão de spa e academias. Posts publicados **automaticamente toda semana** por IA.

## Stack
- **Jekyll** (site estático) — `_config.yml`, `_layouts/`, `_posts/`, `Gemfile`
- Hospedagem: **GitHub Pages**
- CMS: **Decap CMS** em `admin/` (`admin/index.html`)
- Automação: **GitHub Actions** + Gemini + Google Trends

## Identidade (confirmar antes de agir)
- Pasta: `C:\Users\User\Downloads\bns-blog`
- Remote git: `https://github.com/drptze-teste/bnsblog` · branch `main`
- URL publicada: **https://blog.benessegestaoesportiva.com.br** (domínio próprio via `CNAME`; `baseurl` **vazio**)
  - O github.io (`drptze-teste.github.io/bnsblog`) faz **301** para o domínio próprio.

## Deploy & automação
- **Deploy:** automático via GitHub Pages no push para `main`.
- **Post semanal automático:** `.github/workflows/weekly-blog-post.yml`
  - Roda **toda segunda-feira 18h UTC (15h Brasília)** (`cron: '0 18 * * 1'`)
  - Executa `.github/scripts/gerar-post.js` (Node 20): gera o post com **Gemini + Google Trends**,
    commita e dá push (o que dispara o rebuild do Pages).
  - Requer secret do GitHub com a chave da API Gemini.
  - **Anti-repetição (regra de tema):** o script lê os títulos dos 3 últimos posts e classifica o
    **assunto macro** de cada um (nr1, massagem, spa, academia, evento, etc.). Monta uma lista de
    candidatos (tendências do Trends primeiro, depois os 12 temas-fallback rotativos) e escolhe o
    **1º candidato cujo assunto não repita** os posts recentes. Resolve o caso das 3 matérias NR-1
    seguidas: candidatos NR-1 do Trends são descartados e cai num tema diferente (ex.: Eventos/Spa).
    - **Lição (26/06):** o Trends devolveu **"nr"** (sem o "1") e passou como genérico → Gemini voltou pro NR-1.
      `assuntoDe` agora pega `nr` solto / `psicossoci` / `saúde mental` / `conformidade`. O prompt trava no tema e proíbe NR-1.
    - **Lição (26/06):** a data do front matter era **fixa "10:00"** → ficava antes da ativação do Make e o post do mesmo
      dia era ignorado. Agora a `date:` usa o **horário real (UTC)** da geração.
    - **Temas no pool:** NR-1, quick massagem, ginástica laboral, eventos/team building, academia, spa, recreação,
      ergonomia, palestras, **atividades socioesportivas**, **exercício e burnout**, bem-estar.
- Para postar manualmente: criar `.md` em `_posts/` (formato `AAAA-MM-DD-titulo.md` com front matter) e push.

## IA que escreve o post (atualizado 26/11/2026)
- Se o secret **`ANTHROPIC_API_KEY`** existir → o post é escrito pelo **Claude** (`claude-opus-5-5`, effort high,
  streaming, `fallbacks: "default"` se o modelo recusar). Sem ele → **Gemini** (`gemini-2.5-flash`), como antes.
- Motivo da troca: de 09/11 a 23/11 os 3 posts automáticos FALHARAM com **402 — créditos pré-pagos do Gemini esgotados**.
- Se falhar, o passo "Avisar falha no WhatsApp" manda o motivo (`MOTIVO_FALHA`: créditos, chave inválida, recusa etc.).
- Cada post leva link para a **página do serviço** no site principal (mapa `PAGINA_SERVICO` em `gerar-post.js`,
  URLs conferidas em 200) e o rodapé de `post.html` lista os principais serviços.
- PubMed agora repete a busca (3 tentativas) quando o NCBI devolve HTML de erro.
- SEO: `jekyll-sitemap` gera `/sitemap.xml`; `robots.txt` aponta para ele; `/admin` fora do sitemap.
  Pendente do usuário: cadastrar o blog no Google Search Console e enviar o sitemap.

## Auto-post no LinkedIn (Make.com)
- **Feed RSS** (`jekyll-feed` → `/feed.xml`) alimenta um cenário no **Make.com** (conta login Google `drptze@gmail.com`).
- Cenário **"Blog Benesse → LinkedIn (perfil + página)"**: RSS → "Create a User Text Post" (perfil **profzeluizceo**)
  → "Create a Company Text Post" (página **Benesse Gestão Esportiva**). Agenda **Daily 20:00 (Brasília)**.
- A cada matéria nova, o Make publica automaticamente no perfil e na página. Detalhes em `../BLOGS-BENESSE.md`.

## Analytics
- **Contador de acessos:** GoatCounter (script no fim do `<body>` de `_layouts/default.html`).
  - Privacidade: sem cookies, sem IP armazenado, sem aviso LGPD.
  - Painel: **https://bnsblog.goatcounter.com** (requer conta gratuita com o código **`bnsblog`**).
  - **Badge total** "👁️ X visitas no site" no rodapé de todas as páginas (`.site-views` em `default.html`).
  - **Contador por matéria:** `post.html` consome `https://bnsblog.goatcounter.com/counter/<path>.json` e mostra 👁️ ao lado da data. Requer a opção **"Allow adding visitor counts on your website"** habilitada em GoatCounter → Settings.

## Convenções / armadilhas
- **`baseurl` deve ficar VAZIO** enquanto o site estiver no domínio próprio servido na raiz. Se voltar a `/bnsblog`, o logo e os links dos posts quebram (404). _(Bug já resolvido em 26/06/2026: baseurl estava `/bnsblog`, logo e matérias davam 404 no domínio próprio.)_
- **Não apagar o `CNAME`** — é o que mantém `blog.benessegestaoesportiva.com.br` apontando para o Pages. O bot da automação dá push em `main`; o CNAME precisa continuar versionado.
- **Decap CMS:** o `<script>` do Decap deve ficar no **fim do `<body>`**, nunca no `<head>` — senão a página `/admin` fica em branco.
- Posts ficam em `_posts/`; imagens em `images/`.
- É blog Jekyll, **não** React — sem `npm run build` de SPA aqui.

## Compartilhamento (botões + preview do link)
- **Botões "Compartilhe este artigo"** no fim de cada matéria (`_layouts/post.html`, bloco `.post-share`):
  WhatsApp, LinkedIn, Facebook, X, E-mail, **Copiar link** e **Mais opções** (menu nativo do celular via
  Web Share API — o botão só aparece quando o navegador suporta `navigator.share`).
  - Links montados em Liquid com `page.url | absolute_url` (exige `url` correto em `_config.yml`).
  - Cada clique vira **evento no GoatCounter** (`compartilhar-whatsapp`, `compartilhar-linkedin`, etc.) —
    aparece no painel bnsblog.goatcounter.com como página/evento.
- **Open Graph + Twitter Card** no `<head>` de `_layouts/default.html`: `og:title`, `og:description`,
  `og:image` (= `cover` do post; sem capa, usa o logo), `og:url`, `og:type` (article/website) e `canonical`.
  É isso que faz **LinkedIn, WhatsApp e Facebook mostrarem a foto do artigo** no card ao compartilhar.
  - Para o card com imagem aparecer no **auto-post do Make.com**, o módulo precisa ser do tipo **Article/Link post**
    (compartilha a URL) e não "Text Post" puro — o LinkedIn monta a imagem a partir do `og:image` da URL.
  - LinkedIn guarda cache do preview: para forçar atualização, usar o **Post Inspector**
    (https://www.linkedin.com/post-inspector/) com a URL da matéria.

## LinkedIn com imagem (27/11/2026)
- Cada post gera um cartão 1200x627 (`.github/scripts/cartao-social.js`, sharp): foto + DESTAQUE (frase do Claude) + título.
  Vai no front matter `image:` → og:image + `media:thumbnail` do feed. Sem cartão, usa o logo (o Make precisa de imagem).
- Make (cenário 5507210, team 205773, us2.make.com): RSS → **HTTP "Baixar um arquivo"** (URL = Image URL do item)
  → LinkedIn perfil e página com **Tipo de mídia = Artigo** (URL, Título, Descrição = Resumo, Miniatura = arquivo do HTTP).
  O texto do post continua o mesmo (título + resumo + link + hashtags).

## Comentários (27/11/2026)
- Área de comentários abaixo de cada post (`_layouts/post.html`), servida por `https://comentarios-benesse.web.app/comentarios.js`
  (projeto Firebase `comentarios-benesse`, código em `Downloads/comentarios-benesse`). Leitor comenta sem login; tudo entra
  como pendente. **Moderação:** https://comentarios-benesse.web.app/moderar/ (login Google drptze@gmail.com).

## Verificação diária dos blogs (27/11/2026)
- `.github/workflows/verificar-blogs.yml` roda **todo dia 19h30 Brasília**: confere pelo sitemap se os 4 blogs (Benesse seg,
  Pilates seg, Estética qui, Do Right qua) publicaram nos últimos 8 dias e lê o contador público de comentários
  pendentes (`contadores/pendentes` no Firebase comentarios-benesse). Manda WhatsApp (CallMeBot) só se houver algo.
  Teste manual: Actions → "Verificação diária dos blogs" → Run workflow → marcar "forcar".

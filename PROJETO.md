# Hub Luh Panda — PROJETO.md

Painel único de operação da Luciana: carteira, funil, dinheiro, entrega, conteúdo e infra
num lugar só. Documento mestre técnico — ler antes de mexer em qualquer coisa.

> **O produto mora no [`README.md`](README.md).** Este arquivo é o **histórico técnico de
> construção** do Hub (decisões de banco, blocos, migrations, workflows). Quando os dois
> divergirem sobre o que o produto é, quanto custa ou o que vem depois, **vale o README**.
> "Hub" é nome provisório; o nome comercial será escolhido depois.
>
> **Atualizado em 08/10/2026.** Trechos marcados com ⚠️ *(histórico)* descrevem o estado de
> uma fase anterior e foram mantidos por registro.

## O que é

Painel de operação, hoje de **usuário único** (a dona do projeto), a caminho de produto
multi-empresa vendável (ver README).

**Registro da `main` em 06/10/2026 (histórico):** Fases 1 e 2 (fundação, carteira, financeiro,
recebíveis, custos fixos) e os Blocos B a G estão na `main`: CRM kanban, configuração de
cobrança, conversas de WhatsApp, contratos com DocuSeal, reuniões com análise por IA, agenda
Google, cliente por comissão (migration 032), arquivar cliente em cascata (033), recebíveis
automáticos (034/035) e quarentena do legado do Certo Agro (036). As migrations **006 a 036
constam aplicadas** no banco; cabeçalhos de arquivo dizendo "não aplicada" são históricos e
**não** significam pendência. As 7 Edge Functions do repo (`wa-send`, `wa-groups`,
`reuniao-analisar`, `docuseal-integrar`, `docuseal-webhook`, `agenda-google`,
`google-oauth-callback`) estão **implantadas**.

**Fora da `main`:** o PWA está em branch/PR (`feat/pwa-favicon-panda`) e o Estoque/Contator
está implementado em branch (#3), com instalação e homologação pendentes. Multi-empresa de verdade tem desenho, migrations e testes no PR #15, **DRAFT**, sem instalação; o frontend e as integrações completas ainda são **a fazer**.

**Revisão de 08/10/2026:** a main `002b430` também contém 038 (competência sempre no primeiro dia), 039 (atenção no dashboard), 040 (recebíveis na ficha), 043 (teto MEI proporcional no ano de abertura) e 044 (R$ 0 = sem cobrança). A 037 de auditoria está no PR #7; sua aplicação é relatada no PR, sem alteração de produção nesta revisão. Novo cliente/ativação estão no PR #12; DocuSeal no #11 DRAFT. As correções desta revisão usam migrations novas, preservando as históricas. O README e as descrições dos PRs distinguem código, instalação e homologação.

O desenho do sistema vive no Artifact do fluxograma e no Obsidian Canvas dela. Pacotes,
preços e decisões comerciais vivem no README.

## Stack

HTML/JS vanilla + Supabase, mesmo padrão do `aprovi-ai` e do `arroba-certa` — sem build,
sem framework, publica no GitHub Pages. n8n na VPS Hostinger faz o trabalho pesado
(cobrança automática, espelho na planilha).

- `index.html` — a SPA inteira (login + rotas por hash: `#/dash` (padrão), `#/carteira`,
  `#/financeiro`, `#/custos`, `#/catalogo`, `#/cliente/:slug` com abas por pilar)
- `config.js` — URL e chave anon do Supabase (públicas por design; a proteção real é RLS + RPC)
- `style.css` — design system dark, **responsivo** (tabelas viram cards < 720px via `data-label`)
- `migrations/` — SQL versionado, na ordem em que foi aplicado

## Banco

Projeto Supabase atual (`tscnqvuzlfagotirgjbz`). **Já não se chama `arroba-certa`**: foi
renomeado em 01/10/2026, e o banco do Certo Agro foi para projeto próprio em 30/09/2026.
**Schema isolado `hub`**, ao lado de `posta_ai` (aprovi.ai) e de `_legado_certo_agro`
(legado em quarentena, migration 036; os wrappers públicos da Hub e do aprovi.ai permanecem). Nunca tocar nos outros
schemas a partir daqui.

**Decisão vigente (desenho de 06/10/2026):**

- O Hub **fica neste projeto, junto do aprovi.ai**, que vira o módulo Marketing. Banco
  compartilhado passou a ser o desenho, não um acidente temporário.
- O produto será **banco único multi-empresa, isolado por workspace** (a fazer; ver README).
- ⚠️ **Risco registrado:** produto vendido dividindo projeto com dados reais de outro
  sistema e com legado em quarentena.
- **Depois** vira um **banco pago pelas duas sócias** (a Isa entra no banco junto). Quando e
  como migrar: **em aberto**.
- ⚠️ *(histórico)* O plano de 22/09/2026 de "projeto Supabase dedicado só pro Hub" está
  **superado** por esta decisão. O passo a passo de migração segue na skill `hubluhpanda` e
  só vale quando a migração for definida.

### Por que dividir em `hub.*` + wrappers em `public.*`

O schema `hub` não é exposto ao PostgREST — nenhuma tabela é alcançável direto pela API,
de propósito. Toda leitura/escrita passa por função `SECURITY DEFINER` dentro de `hub`.

Só que o PostgREST deste projeto só expõe o schema `public`. Por isso existem wrappers
finos em `public.hub_rpc_*` que só repassam pra função real em `hub.*` — **é o mesmo
padrão que o aprovi.ai já usa em produção** (`public.posta_ai_admin_*` envolvendo as
tabelas de `posta_ai`). Prefixo `hub_` evita qualquer colisão de nome.

O front-end (`index.html`) só chama `hubClient.rpc('hub_rpc_...')` — nunca acessa tabela
direto.

### Guardas embutidas no banco (não em lembrete)

- `hub.is_admin()` — `coalesce(auth.email(),'') = '<e-mail da dona do projeto>'`. O `coalesce`
  é obrigatório: sem ele, uma sessão sem e-mail (`NULL = 'email'` → `NULL`) passaria pela
  checagem. Bug real, já pago uma vez no aprovi.ai (ver `PROJETO.md` dele, linhas 87-97).
- **Contrato não vira `ativo` sem porta de saída escrita** — `CHECK` físico na tabela
  `hub.contratos`. Testado: um `UPDATE` que tenta ativar sem `porta_saida_escrita_em` é
  recusado pelo Postgres, não pela aplicação.
- **`tem_contrato` na carteira só é `true` para contrato `assinado`/`ativo`** — não basta
  existir uma linha de contrato. É isso que faz o alerta "sem contrato formal" aparecer.
- Toda tabela tem trigger de auditoria (`hub.eventos_auditoria`) — quem mudou o quê, quando.
- RLS em todas as tabelas: só `hub.is_admin()` lê/escreve.

## Dados de hoje (seed real, aba "Set 2026" da planilha) ⚠️ *(histórico)*

O banco foi alimentado na Fase 1 com a carteira real da operação da dona (planilha
financeira dela). Só entraram clientes de mensalidade; projetos avulsos ficaram de fora.
Ordem de grandeza na época: 8 clientes, 10 serviços de catálogo, 8 contratos, 9 recebíveis
do mês e 8 custos fixos.

⚠️ **Esses dados são reais e o repositório é público.** Plano: trocar por dados fictícios e
recriar o repositório limpo, **só com combinado e OK da Isa** (recriar muda a URL e fecha os
PRs dela). Ainda não foi feito. Até lá, **nada novo e sensível entra neste repositório**.
Ver README, seção 13.

## A planilha — agora é o hub que manda (Fase 2, decisão nova)

Fase 1 decidiu "hub espelha a planilha". **Na entrevista da Fase 2 ela decidiu o contrário
pro status de pagamento**: o bot de cobrança precisa saber *na hora* quem já pagou, e não
dá pra depender de alguém lembrar de atualizar uma planilha. Então:

- **O hub é a fonte pra "pagou ou não"** — ela marca pago na tela (`#/financeiro`),
  `hub.recebiveis.entrada_centavos`/`entrou_em` são a verdade.
- **O workflow `HUB — Espelho Planilha` escreve de volta** na aba do mês (só `Entrada` e
  `Data que entrou` — nunca `Falta`/`Status`, que são fórmula). Ela continua podendo abrir
  o Google Sheets pra olhar, só não digita mais lá.
- Isso só cobre a aba **Set 2026** por enquanto (decisão "só setembro" da Fase 2). Quando
  Out/Nov/Dez entrarem, o workflow precisa de um mapa competência→aba.

## As esteiras n8n (Fase 2)

Dois workflows na VPS (`mcp.luhpanda.com.br`), **criados INATIVOS de propósito** — regra
dela: confirmação antes de produção, primeiro disparo sempre assistido.

### `HUB — Cobrança Automática` (id `f18z9gLSG8yfyIUY`)
Diário 08h America/Recife → `hub_bot_cobrancas_do_dia` → régua D-3/D0/D+2/D+7 pro cliente
via WhatsApp (Evolution, instância `LuhPessoal`, credencial `Custom Auth account` reusada)
com a chave Pix no texto → se vencido +7 dias, sem vencimento ou sem WhatsApp cadastrado,
escala pra ELA em vez do cliente → `hub_bot_registrar_envio` trava duplicata (nunca manda
o mesmo lembrete duas vezes) → nunca cobra no fim de semana (escalação continua valendo).
Testado com pinData: as duas mensagens (cobrança e escalação) saem com tom e valor certos.

**Antes de ativar** (checklist no sticky do próprio workflow):
1. Colar o segredo do bot no node "Configuração" (ela recebeu o valor no chat)
2. Colar a chave Pix Itaú no mesmo node
3. Preencher a credencial n8n "Supabase Hub Anon" (httpTemplatedCustomAuth) com a chave anon
4. Confirmar fuso America/Recife nas Settings do workflow (já setado, só conferir)
5. Rodar execução manual e olhar o resultado antes de publicar/ativar

### `HUB — Espelho Planilha` (id `JbFQYb7Jy6vdnFOn`)
A cada hora → `hub_bot_pagamentos_pendentes_sync` → lê a aba Set 2026 → casa cada pagamento
pendente com a linha certa por nome do cliente (**por prefixo normalizado**, não igualdade
exata — "Pandoka" no hub tem o nome completo "Pandoka (eventos da família)", a planilha só
tem "Pandoka"; testado com pinData incluindo o caso das DUAS linhas "Pandoka" na planilha,
desambiguado pela que ainda está `Status ≠ Pago`) → escreve só `Entrada`/`Data que entrou`
via Sheets API `batchUpdate` (nunca toca `Falta`/`Status`/`Vence dia`) → confirma sync.
Mesma checklist de segredo/credencial antes de ativar.

**Segredo do bot**: gerado uma vez, guardado só como hash SHA-256 em `hub.config` — o valor
em claro só existe no n8n (nos dois workflows) e foi entregue a ela fora do código/repo.

## Deploy

**No ar em https://lucianapandolfo9-spec.github.io/hub-luhpanda/** — GitHub Pages, repo
`lucianapandolfo9-spec/hub-luhpanda` (público — exigência do plano grátis; sem segredo real
no código, a chave anon é pública por design e a proteção é RLS). Fonte do Pages: branch
**`main`, pasta raiz** (`build_type: legacy`, sem Action de build) — mesmo arranjo do
`luhpanda-site` e do `arroba-certa`, e o único que faz sentido num projeto sem build step:
`git push` na `main` **é** o deploy.

`cname: null` — domínio próprio (`hub.luhpanda.com.br`, Bloco E) continua pendente, e
depende dela criar o CNAME na HostGator **antes**: a tentativa anterior derrubou o site por
apontar o Pages pra um domínio que ainda não tinha propagado.

## PWA — instalável no celular (04/10/2026)

Pedido dela: "quero ele em pwa pra instalar no celular". Nome e escopo são do **Hub inteiro**,
não de um módulo — o aprovi.ai vai entrar aqui dentro e o manifest não precisa mudar por isso.

| Arquivo | O que é |
|---|---|
| `manifest.webmanifest` | `id: hub-luhpanda` · name "Hub Luh Panda" · short_name **"Hub Panda"** · `display: standalone` · tema e fundo `#12081A` · 4 ícones (192/512 em `any` + `maskable`) · 3 atalhos (Financeiro, Carteira, Agenda) |
| `sw.js` | service worker de **app shell**, network-first |
| `assets/` + `favicon.ico` | o panda da marca — **os mesmos arquivos do aprovi.ai**, copiados, não redesenhados |

**Decisões que custaram e não devem ser desfeitas:**

- 🔴 **O SW só cacheia uma lista explícita de arquivos estáticos da própria origem.**
  APIs, outras origens, POST e URLs com query não entram no handler. O cache é separado
  por escopo; `waitUntil` mantém a gravação ativa e falhas de cache não perdem a resposta.
  O boot mostra conexão indisponível sem depender do CDN e oferece tentar novamente.

- **Network-first, não cache-first.** É o que resolve a invalidação do `index.html` de 263 KB:
  com rede, a resposta usada é sempre a recém-publicada; o cache só entra quando a rede falha.
  O `VERSION` do `sw.js` é a trava extra — subir a versão limpa os caches antigos do próprio escopo. **Só é
  preciso subir `VERSION` quando mudar a lista `SHELL` ou a lógica do SW**, não a cada deploy.
- `id` do manifest é `hub-luhpanda`, diferente do `aprovi-painel`: os dois são servidos da
  **mesma origem** `github.io` e sem `id` distinto o navegador trata como o mesmo app.
- **short_name "Hub Panda"**, 9 caracteres — o iPhone trunca o rótulo embaixo do ícone por
  volta de 12. "Hub Luh Panda" viraria "Hub Luh Pa…".
- `theme_color` e `background_color` são o `#12081A` (o `--fundo` do design system), **não** o
  laranja: `theme_color` pinta a barra de status, e laranja ali brigaria com o app dark. O
  `--laranja` `#FF6B35` continua sendo o acento, dentro da tela.
- **Metas da Apple são obrigatórias**: o iOS ignora o manifest pra ícone e pra nome.
  `apple-touch-icon.png` é **opaco** (180×180 sem canal alfa) — PNG transparente no iOS vira
  fundo preto chapado. Status bar `black`, não `black-translucent`: translucent joga o
  conteúdo pra debaixo do relógio e a topbar não tem `viewport-fit=cover`/safe-area no topo.
- **Dois favicons de propósito**: `assets/favicon.svg` é a versão simplificada (sem pupila,
  boca ou orelha interna — a 16px esses detalhes viram ruído e a cara do panda some) e
  `assets/panda.svg` é o desenho completo, de 32px pra cima.
- ⚠️ **Os PNGs saíram do Chrome headless, não do ImageMagick**: o renderizador SVG interno do
  `magick` **descarta `transform="rotate"` em `<ellipse>`** e apaga as manchas dos olhos sem
  avisar. Se precisar regerar, rasterize no Chrome.
- O `supabase.js` do jsdelivr fica **fora** do shell (é outra origem). Consequência aceita:
  100% offline a casca mostra "Sem conexão" e oferece tentar novamente. Ao reconectar, recarrega; dados financeiros continuam exigindo conexão.
- `style.css` — o toast agora é `bottom: calc(24px + env(safe-area-inset-bottom))`. Instalado
  no iPhone, o home indicator comia metade dele.


## Revisão PWA — 07/10/2026

Seis testes automatizados cobrem boot sem CDN, falha de Auth, recuperação online, exclusões de cache, escrita atrasada/falha, isolamento por escopo e instalação incompleta. O workflow PWA não depende do pacote de testes do Estoque/Contator. Instalação em aparelhos Android/iPhone reais permanece como validação antes do merge.

## O que NÃO está nesta fase

Sentinela de infra, projetos/fases, funil de venda, esteiras de conteúdo/tráfego, portal
do cliente, domínio próprio, Meetily→escopo→preço, importar Out-Dez. Ver o desenho completo
(Artifact do fluxograma) para o roadmap inteiro. Próximo passo natural: grill-me do módulo
Comercial, a partir do Canvas dela.

## Fase 3, Bloco 1.5 — ajustes da revisão dela (21/09/2026)

Seis ajustes pedidos depois do Bloco A no ar (detalhe no plano
`~/.claude/plans/users-luhpanda-quero-q-puxe-shimmying-grove.md`, seção A2):

1. **Dash** — visão padrão voltou a ser "Receita por mês" (chip **Ano**, série `por_mes`
   do `hub_rpc_dash` que já existia — sem RPC nova); os chips 7 dias/30 dias/Mês/
   Personalizado continuam.
2. **Clientes arquiváveis** — "Arquivar" na ficha (→ `status='encerrado'` + `saiu_em` +
   motivo opcional), toggle Ativos/Arquivados na Carteira, "Reativar" reverte. Nunca
   DELETE; usa colunas/CHECK que já existiam. De quebra, corrigido bug latente: salvar a
   ficha não apaga mais `razao_social`/`documento`/`origem`/`entrou_em` (o upsert
   sobrescreve tudo — agora tem passthrough).
3. **Demandas por cliente** — `migrations/007_demandas.sql` (tabela `hub.demandas` +
   3 RPCs no padrão), seção "Demandas" na ficha com data de entrega, flag 🔴 atrasada,
   criar/editar/apagar/marcar entregue.
4. **Contrato apagável** — `migrations/008_apagar_contrato.sql` (`rpc_apagar_contrato`,
   delete real; itens cascateiam e auditoria guarda o `dados_antes`), botão "Apagar"
   com modal de confirmação na ficha.
5. **Preços & Serviços** — `#/catalogo` virou grid de cards do mockup v2 (badge
   MENSAL/ÚNICO derivado da modalidade, preço laranja, "inclui", observação, lápis);
   campo "Inclui" entrou no formulário de serviço; rótulo renomeado (rota intocada).
6. **PDF de apresentação** — "Montar apresentação" entra em modo seleção → "Gerar
   PDF (N)" abre página branca com marca/contato + só os serviços marcados →
   `window.print()` (100% client-side, `@media print` esconde o app inteiro).

⚠️ **Migrations 007/008 nasceram como rascunho não aplicado** (sessão sem Supabase MCP,
mesmo caso da 006 no Bloco A). O front degrada com aviso amigável até aplicarem. Checklist
de aplicação no cabeçalho de cada arquivo.

## Fase 3, Bloco B — CRM (Kanban) + configuração de cobrança (22/09/2026)

Plano de 7 blocos, seção B (`~/.claude/plans/users-luhpanda-quero-q-puxe-shimmying-grove.md`).
Decisões da Luciana nesta rodada: (a) multi-tenant **opção mínima** — só coluna
`workspace_id` (default = workspace dela), sem `workspace_members` nem policy por
workspace; (b) textos da régua de cobrança nascem **placeholder** (RASCUNHO — copiar do
node Configuração do workflow `HUB — Cobrança Automática` antes de ativar o bot); (c)
Kanban **sem drag-and-drop** — mover de coluna é ação na ficha do prospect.

**As 3 migrations foram aplicadas em produção** (`arroba-certa`, via `apply_migration`) e
verificadas logada de verdade no Chrome. Resumo:

- `010_multitenant.sql` — `hub.workspaces` (+ seed "Luh Panda") e coluna `workspace_id`
  retroativa em `empresas`/`clientes`/`contatos`/`servicos`/`contratos`/`contrato_itens`/
  `demandas`, via `hub.default_workspace_id()`. RLS não muda.
- `011_crm_prospects.sql` — `hub.prospects` (kanban de 6 colunas: Reunião marcada →
  Reunião feita → Precificando → Orçamento enviado → Contrato emitido → Cliente aberto;
  onboarding de 7 passos derivado da `coluna`, sem tabela extra) + RPCs (listar, detalhe,
  salvar, apagar, `rpc_converter_prospect_em_cliente`). `#/crm` (kanban) e `#/prospect/:id`
  (ficha) no front, portados de `vCRM`/`vProspect`/`KCOLS`/`ONBOARD` do
  `mockup-v2-frontend.html`.
- `012_cobranca_config.sql` — **reescrita antes de aplicar**: a versão inicial tentava
  recriar `hub.cobranca_envios`, mas essa tabela já existe desde a Fase 2 (log real do bot,
  por `recebivel_id`+`bucket`). Versão final: `hub.cobranca_config` guarda só `metodo`
  (pix/mp_link) e `ativo` — vencimento e WhatsApp aparecem na tela ao vivo, via join com
  `hub.contratos`/`hub.contatos` (mesma fonte que o bot usa), não copiados.
  `hub.cobranca_mensagens` (régua, texto placeholder) usa a mesma convenção de etapa do
  bucket do bot (`d_menos_3`/`d0`/`d_mais_2`/`d_mais_7`). `rpc_cobranca_envios_recentes`
  lê o log real e traduz pra cliente, sem duplicar tabela. Tela `#/cobrancas` **sem mockup
  de referência** — desenhada no design system das telas `#/custos`/`#/catalogo` (cards +
  modal). Não ativa o bot (D19/D20 continuam pendentes: chip dedicado + disparo assistido).

CRM e Cobranças saíram de `soon:false` pra `true` na sidebar (Contratos e Reuniões
continuam "em breve" — blocos C13/C15 seguintes).

**Verificado logada no Chrome** (`lucianapandolfo9@gmail.com`): CRM ponta a ponta (criar
prospect → avançar pelas 6 etapas → converter em cliente real → apagar prospect de teste,
com auditoria conferida) e Cobranças (tela com os 8 clientes reais e vencimento/WhatsApp ao
vivo, configurar método de um cliente, editar texto da régua) — sem erro de console.
`get_advisors` sem alerta novo introduzido pelas tabelas/funções do Bloco B. Mobile do
Kanban não verificado de verdade nesta rodada (limitação do `resize_window` do Chrome MCP
nesta sessão, não do código) — fica pendente pra confirmação visual futura.

Antes de D19/D20: substituir os 4 textos placeholder de `hub.cobranca_mensagens` pelo texto
real do node "Configuração" do workflow `HUB — Cobrança Automática` (precisa n8n MCP).

## Convenções

- Dinheiro sempre em **centavos** (`bigint`), nunca `numeric`/`float`.
- Todo `slug` é o identificador estável — nunca renomear silenciosamente.
- Toda alteração de schema é uma migration nova em `migrations/`, nunca editar uma antiga.
- Nunca commitar `service_role` key — este projeto não usa nenhuma; tudo roda com a chave
  `anon` + RLS + RPC.

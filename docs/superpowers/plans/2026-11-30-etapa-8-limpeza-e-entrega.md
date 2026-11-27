# Etapa 8 — Limpeza e entrega: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar o projeto: nenhum dos 53 CSS antigos e nenhuma view antiga sobrevive. Os menores adiados das etapas 3–7 são corrigidos, conferidos ou deixados como ruling aceito, cada um com a sua linha de origem. A descrição do PR fica escrita e o site inteiro é fotografado nos 5 tamanhos. O portão final passa (3 críticos ≥ 9 no pc e no celular, revisão de código da branch inteira, `origin/main` mesclado, validação verde). **O plano para antes de qualquer push ou PR.**

**Architecture:** Nada de tela nova. Os CSS antigos que ainda carregam regra viva (a arte do Trainer Card, o palco 3D, tipos, a plaquinha MENU da ficha, o checkout 2XP) mudam para arquivos do console com o mesmo seletor e o mesmo desenho. A base global (`styles.css`, `form-control-reset.css`) vira `src/styles/base.css` com tokens. Os mortos (`pokedex-qa-fixes.css`, `HubModuleHeader`, `AdminPremiumOrderActions`) são apagados. Os contratos que só existiam por causa do layout antigo são atualizados no mesmo commit, com o motivo escrito (spec 5.8). Um teste de contrato prende "nenhum CSS de `eb11355` existe e ninguém cita os apagados". Os menores entram por área, cada um com teste quando o comportamento é testável sem DOM. Os demais são provados pela captura `hub8`.

**Tech Stack:** React 19, TypeScript strict (`exactOptionalPropertyTypes`), Vite 8, Vitest 4 (node, sem DOM: `renderToStaticMarkup` + contratos por `?raw`), Biome, CSS puro. Nada novo instalado.

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md`:
- §2: anti-objetivo "Deixar o CSS velho vivo ao lado do novo".
- §4: o que não muda.
- §5.6: "Nenhum dos 53 CSS antigos sobrevive".
- §5.8: testes ligados à marcação.
- §5.9: `git merge origin/main`.
- §6: etapa 8 e a validação de toda etapa.
- §7: um PR só, depois de "Posso publicar?".

Também `docs/direcao-de-arte-pokedex.md`. Formato e lições: `docs/superpowers/plans/2026-11-29-etapa-7-central-do-professor.md` e as anteriores. Menores e rulings: `../notas-hub/etapa-{3,4,5,6,7}-ledger.md`. Checagens de captura: `scripts/qa/hub{4,5,6,7}.tmp.mjs`, que não são commitados.

**Inventário conferido em `ff2d084`.** Os 53 CSS são os de `git ls-tree -r --name-only eb11355 | grep '\.css$'`. Deles, 41 já saíram; o `player-portal-uat-polish.css` e o seu `<link>` no `index.html` saíram na etapa 5. Sobram 12:

| CSS antigo vivo | Quem importa / lê | O que tem | Destino |
|---|---|---|---|
| `src/styles.css` | `main.tsx` | base velha (Inter, fundo radial, `.shell/.hero/...` sem uso) + bloco de movimento reduzido | `src/styles/base.css` (Task 1) |
| `src/form-control-reset.css` | `main.tsx` | reset do `fieldset` | `src/styles/base.css` (Task 1) |
| `src/pokedex-qa-fixes.css` | `main.tsx`, `vite.config.ts`, `pokedexSpeciesContract.test.ts` | só `.hub-with-navigation .hub-menu-trigger` com `backdrop-filter: blur(10px)` e rgba (ainda vaza na plaquinha MENU da ficha) | apagar (Task 1) |
| `src/components/hub-module-header.css` | `HubModuleHeader.tsx` (não é desenhado em lugar nenhum), `scripts/check-menu-layout.mjs` | cabeçalho de módulo antigo | apagar com o componente (Task 1) |
| `src/features/collection/owned-pokemon-detail-menu.css` | `OwnedPokemonDetailPageReal.tsx`, `check-menu-layout.mjs`, `ownedDetailContract.test.ts`, `vite.config.ts` | a plaquinha MENU da ficha (Ruling 1 da etapa 3), já com tokens | `src/console/screens/collection/owned-detail.css` (Task 2) |
| `src/features/journey/journey-trainer-card-v2.css` | `ShareTrainerCardV2.tsx`, `scripts/trainer-card-modal-uat.tsx` (CI), `journeyContract`/`trainerCardFrameContract` | a arte do cartão Kanto | `src/console/screens/journey/trainer-card-art.css` (Task 2) |
| `src/features/journey/journey-trainer-card-v2-reference-fixes.css` | `ShareTrainerCardV2.tsx`, `trainerCardFrameContract` | ajustes da arte do cartão | idem, depois do bloco acima (Task 2) |
| `src/features/journey/journey-trainer-card-zhoulia.css` | `ShareTrainerCardZhoulia.tsx`, `trainerCardFrameContract` | `.journey-zhoulia-card-png` | idem, no fim (Task 2) |
| `src/features/asset-lab/generations-viewer.css` | `main.tsx` | geometria do palco 3D (`canvas.generations-canvas`, usado pelo CI `capture-mobile-cdp.mjs`) | `src/console/screens/pokedex/viewer-3d.css`, importado pelo `GenerationsPokemonViewer.tsx` (Task 2) |
| `src/visual-assets/pokemon-asset-image.css` | `PokemonAssetImage.tsx` | placeholder (Space Grotesk, rgba) + `.pokemon-asset-pixel` | `src/console/visual-assets.css` com tokens (Task 2) |
| `src/visual-assets/type-assets.css` | `TypeBadge.tsx` | selo de tipo | idem (Task 2) |
| `src/features/store/premium-2xp-checkout.css` | `Premium2XpCartCheckout.tsx` (não montado) | caixa do checkout de testes (IBM Plex, hex) | bloco `.store-cart-stage-checkout` no `store-screen.css` com os tokens da loja (Task 2) |

Views antigas:
- `HubModuleHeader.tsx` não é importado fora dos contratos. Ele ainda é lido por `check-menu-layout.mjs:5-7,25-32` e `playerFacingProductIntegrity.test.ts:2,72-73`.
- `AdminPremiumOrderActions.tsx` é órfão desde `eb11355` e não tem estilo.
- O lançador velho da Beyond FM não deixou rastro: não há `launcher`/`.beyond-music-player` em `src/`. O contrato da Task 1 prende isso.
- O `HubMenuTrigger` continua vivo e pedido pela spec 5.4: está na plaquinha da ficha e no `HubNavigation`. Não entra na lista.

Ficam, de propósito:
- `zhouliaLeagueVisualKit.tsx`: órfão do parceiro, anterior ao projeto.
- `Premium2XpCartCheckout.tsx`: não está montado, mas o teste dele é contrato da spec 5.8. Vai para o PR.
- `src/features/**/*.ts`: motor.
- `scripts/qa/*.tmp.mjs`: não rastreados, em `.git/info/exclude`. Nunca são commitados.

Estado de partida: o `git status` mostra `M` em `src/console/console.css`, `src/console/screens/fm/fm-screen.css` e `src/features/music/BeyondMusicPlayer.tsx`, mas `git diff --numstat` sai vazio. É só fim de linha.

## Global Constraints

- **Motor intocado.** `git diff ff2d084..HEAD` vazio em:
  - `api/**`, `vercel.json`, `wrangler.jsonc`;
  - `src/player-api/**`, `src/showcase/**`, `src/navigation/**`, `src/visual-assets/*.ts`;
  - todo `.ts` não-teste de `src/features/**`.

  A única exceção é `src/navigation/playerFacingProductIntegrity.test.ts`, que só é teste: as linhas 72–73 trocam o `HubModuleHeader` apagado pelo `HubMenuTrigger` vivo (spec 5.8, Task 1). Os bugs do motor achados vão **só para o PR**, não são corrigidos.
- **`App.tsx`.** Continua só com as duas mudanças do Ruling 11 (o `detail.kind` do evento de navegação; o `HubFrame` recebe o caminho comprometido) e as exceções 4.1. Nesta etapa muda **só** o comentário do `HubFrame` (linha 111, "até a etapa 7"). `main.tsx` muda **só** nas linhas de import de CSS (Task 1 e Task 2). `index.html` não muda.
- **Sem truques de dobra.** Nada de JS ou CSS que estica, empurra ou esconde conteúdo para fugir da dobra:
  - sem `opacity`, `min-height` em `cqh`/`vh`/`dvh`, nem `getBoundingClientRect`/`ResizeObserver` para layout;
  - a única exceção é o `restFit`/`holdFrameView` da etapa 4, que já foi aprovado e só pode ser **corrigido**, nunca ampliado.

  A rolagem é normal e o cursor para em item inteiro (`scroll-margin`). Uma lista que continua pode terminar na borda com ▼. Abas escondem painéis só com `hidden`.
- **Celular: nada encosta no bezel.** Faixa de dicas, cantos, diálogos e menus ficam dentro da tela. Todo `padding-bottom` de `.cs-bezel` passa por `--bezel-pb`, e o `src/console/bezelChamfer.test.ts` continua verde.
- **Nenhum texto de máquina visível:**
  - nada de UUID, slug cru, SKU, `API`, `requestId`, `revision`, `capabilities`, `staging`, `slot`, enum cru, código de recusa;
  - números sem zero à esquerda (fora `Nº 004` da Pokédex, que é marca da etapa 2 e agulha do CI, e o `m:ss` do relógio);
  - acentos certos.

  Exceções: os comandos do bot no Manual, o editor avançado de Conteúdo e o valor do campo de ID manual da Premium.
- **Placas pixel.** As placas Press Start com acento usam `PlateText` (acento desenhado). `POKéDEX`/`POKéMON BEYOND` mantêm o é minúsculo aprovado. Uma placa em pixel **nunca parte palavra** (`overflow-wrap: normal; word-break: normal` nas placas; `anywhere` só em nomes, motivos e comandos em Atkinson).
- **Uma região viva por vez.** No ADM há uma só `role="status"` por página (`DeskStatus`). No console ficam as regiões da casca: o número é contado na Task 1 (`LIVE_REGIONS`) e não pode crescer. Cada fala é anunciada **uma** vez.
- **Toda mutação do ADM passa por `DeskConfirm`:**
  - foco no NÃO, Esc = NÃO, `inert` no fundo;
  - `createActionLatch` em `useRef`;
  - o ciclo do `requestId` segue `nextRequestId`, com proteção em voo: os campos ficam só de leitura enquanto envia, a escrita de volta só vale se o id não mudou, e trocar o alvo zera o id.

  Nenhum menor desta etapa pode afrouxar isso.
- **Cores só por tokens** de `src/styles/tokens.css`; nenhum token novo. Há duas exceções de arte, já aprovadas, e ambas ficam no contrato da Task 1:
  - a arte da tela-título (`title.css`, Ruling 8 da etapa 1);
  - a arte do cartão Kanto (`trainer-card-art.css`), que é o cartão compartilhável.
- **Fontes:** só `var(--font-pixel)`, `var(--font-game)` e `var(--font-work)`. Nada de IBM Plex, Space Grotesk, Inter ou `system-ui`. O ADM não se mexe (sem `animation`, `@keyframes` nem `transition` em `admin.css`).
- **Nenhum host novo, nenhum download, nenhuma imagem nova** (o `master-ball.webp` truncado fica como está). Sem lockfile. Nunca ler `.env*`, `.dev.vars`, `ACESSOS.txt` nem `.chave-gemini`. As flags da Premium vão como variável do processo.
- **Scripts e validação.**
  - Scripts só via `corepack pnpm@11.23.0 <script>`.
  - Validação de cada tarefa: `check && typecheck && test:run && check:menu-layout && exec vite build` verdes. A suíte inteira roda em segundo plano, porque a máquina é lenta.
  - Contratos de CSS por `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })`. TSX via `?raw`. Sem `node:fs`/`process` em testes de `src/`.
  - Commits pequenos terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - **Sem push, sem PR** até o OK do dono (Task 9).
- **Menores.** Cada item mexido cita o seu ID desta lista (`A7`, `D12`…) no corpo do commit. Item **V** (conferir): se ainda acontece, corrigir; se não, anotar `V-ok <commit/print>` no relatório da tarefa. Item **R** (ruling aceito) não é mexido.

## Review Focus

1. **Regra perdida na mudança de arquivo.** Mover CSS pode perder ou reordenar uma regra viva sem nenhum teste falhar: o cartão Kanto, o palco 3D, o selo de tipo, o placeholder do sprite, a plaquinha MENU da ficha. Esperado: o mesmo desenho, pixel a pixel, nas telas afetadas. → contrato "seletor existe no arquivo novo" (Task 2) + `regressao\` comparada com as referências (Task 8).
2. **CI do parceiro.** Estas checagens não rodam no `test:run`:
   - as agulhas do smoke do `cleanup-validation.yml` (`TRAINER REGISTRATION LICENSE`, `Índice Nacional`, `Nº 004`, `Time + Box`, `Brasa`, `Meu Time`, `ENDEREÇO INDISPONÍVEL`);
   - o UAT do Trainer Card (`data-uat-ready`/`data-uat-fresh`, 360×800 e 390×844);
   - o `check:menu-layout`.

   Esperado: tudo verde no build de produção. → parte `ci` do `hub8` (Task 8).
3. **Arquivo apagado ainda citado fora do `tsc`.** `scripts/*.tsx`/`.html` não estão no `tsconfig` (por exemplo, `scripts/trainer-card-modal-uat.tsx` importa o CSS do cartão). Esperado: nenhum texto de `src/`, `scripts/` (fora `scripts/qa/`), `index.html` ou `vite.config.ts` cita um apagado. → varredura da Task 1.
4. **Ordem da cascata.** Tirar CSS do `main.tsx` (carga antecipada, global) e importar no componente (carga junto da tela) muda a ordem e o primeiro desenho. Esperado: `base.css` antes de tudo e o mesmo visual na primeira pintura da ficha, do 3D e da Jornada. → contrato da ordem de imports do `main.tsx` (Task 1) + regressão (Task 8).
5. **Menor que quebra comportamento aprovado.** Alguns menores mexem em peças compartilhadas: a trava das teclas atrás do `aria-modal` (A20), a volta do foco do ESVAZIAR (C12), o `useMediaQuery` único (A22), o `restFit` (B31–B40) e o rascunho do `DeskConfirm` (D12). Uma correção ali pode quebrar o que já passou: B no diálogo, foco que volta, layout do pc, os vãos do PERFIL, confirmação pela metade. Esperado: o mesmo fluxo das etapas 1–7. → teste por item (Tasks 3–6) + passeio de teclado e regressão completa (Task 8).

---

### Task 1: Inventário, base nova e apagar o que está morto (com contrato)

**Files:**
- Create: `src/styles/base.css`, `src/styles/legacyCleanup.test.ts`
- Modify:
  - `src/main.tsx`: só os imports de CSS, que ficam `./styles/fonts.css`, `./styles/tokens.css`, `./styles/base.css` nesta ordem;
  - `src/App.tsx`: só o comentário da linha 111, que passa a ser `O ADM (Central do Professor) desenha a própria mesa fora do console; o resto do Hub vive dentro dele.`;
  - `vite.config.ts`: tirar `/src\/pokedex-qa-fixes\.css/` do `test.css.include`;
  - `scripts/check-menu-layout.mjs`;
  - `src/navigation/playerFacingProductIntegrity.test.ts` (só as linhas 2 e 72–73);
  - `src/console/screens/pokedex/pokedexSpeciesContract.test.ts`, no teste "dos CSS mistos": o `pokedex-qa-fixes.css` passa a não existir.
- Delete: `src/styles.css`, `src/form-control-reset.css`, `src/pokedex-qa-fixes.css`, `src/components/HubModuleHeader.tsx`, `src/components/hub-module-header.css`, `src/features/admin/AdminPremiumOrderActions.tsx`

**Interfaces:**
- Produces: `src/styles/base.css`, que é a base global e o primeiro CSS depois de fonts/tokens:
  - `*{box-sizing:border-box}`;
  - `body{margin:0;min-width:320px;color:var(--ink);background:var(--cream);font-family:var(--font-work)}`;
  - `a{color:inherit}`, `button,a{-webkit-tap-highlight-color:transparent}`, `button{font:inherit}`;
  - `h1,h2,h3,p{margin-top:0}`;
  - o reset do `fieldset` e o bloco `prefers-reduced-motion` de hoje, palavra por palavra.
- Produces: em `src/styles/legacyCleanup.test.ts`, as constantes `LEGACY_CSS` (os 53 caminhos de `eb11355`, copiados da saída do `git ls-tree`) e `TASK2_PENDING` (os 8 da Task 2). A Task 2 edita o mesmo arquivo.
- Produces: `LIVE_REGIONS`, o número de `[role="status"]`/`[aria-live]` por tela do console em `ff2d084`, medido no navegador. Fica anotado no relatório da Task 1 e vira constante do `hub8` (Task 8).

- [ ] **Step 0:** sincronizar e conferir o ponto de partida.
  1. `git fetch origin && git merge origin/main` (spec 5.9). Se der conflito em arquivo do motor, **parar e perguntar ao dono**.
  2. Se o parceiro mudou alguma tela antiga, anotar e levar a mudança para a tela nova antes de seguir.
  3. `git diff --numstat` precisa sair vazio. Se tiver conteúdo, parar e perguntar de quem é.
  4. Refazer o inventário acima e conferir quem importa cada um dos 12 CSS e das 3 views, procurando em imports, `import()`, testes, `index.html`, `vite.config.ts`, `productRoutePreload.ts`, `scripts/` e `.github/`. Diferença do que o plano diz → anotar no relatório antes de apagar.
- [ ] **Step 1: testes que falham** em `legacyCleanup.test.ts`:
  - `import.meta.glob('/src/**/*.css')` (sem `eager`, lista o que existe) ∩ `LEGACY_CSS` ⊆ os 8 da Task 2 (`TASK2_PENDING`, que a Task 2 esvazia).
  - O `main.tsx` (`?raw`) importa exatamente os três CSS da base, nessa ordem.
  - Os textos de `/src/**/*.{ts,tsx,html}` (sem testes), `/scripts/**/*.{tsx,mjs,html}` (`!/scripts/qa/**`), `/index.html` e `/vite.config.ts` não citam: `styles.css'`, `form-control-reset`, `pokedex-qa-fixes`, `hub-module-header`, `HubModuleHeader`, `AdminPremiumOrderActions`, `player-portal-uat-polish`, `beyond-music-player`, `launcher`.
  - `base.css` sem hex, `gradient`, `Inter`, `system-ui`, `.shell`, `.hero`.
  - O `pokedexSpeciesContract` passa a esperar `Object.keys(glob('../../../pokedex-qa-fixes.css'))` vazio.
- [ ] **Step 2:** RED (`corepack pnpm@11.23.0 test:run src/styles`).
- [ ] **Step 3: implementar e atualizar os contratos.**
  - **`check-menu-layout.mjs`:** sai a leitura de `HubModuleHeader.tsx`/`hub-module-header.css` e saem os asserts das linhas 25–32. No lugar entra um assert de que `HubNavigation.tsx` contém `export function HubMenuTrigger(`, com a mensagem `the global menu trigger must stay exported for the console MENU and the record stage`. Os outros 5 asserts ficam iguais.
  - **`playerFacingProductIntegrity.test.ts:72-73`:** passa a conferir `HubNavigation.tsx?raw` contém `export function HubMenuTrigger(` e `className="hub-menu-trigger"`.
  - O commit diz o motivo: "o cabeçalho de módulo antigo não é desenhado em nenhuma tela desde as etapas 1–6; o gatilho continua".
- [ ] **Step 4:** GREEN; validação completa; navegador: `/jornada`, `/pokemon/pkm-charmander-a1` (a plaquinha MENU sem desfoque) e `/admin` (mock) nos 5 tamanhos, iguais à `prints\hub-etapa-7-r4\regressao\`.
- [ ] **Step 5:** commit `chore(limpeza): base nova em tokens e fora o CSS e as views que nenhuma tela desenha` (o corpo lista os 6 apagados, os 2 contratos atualizados com o motivo e o D23).

### Task 2: Mudar os CSS antigos ainda vivos para o console (mesmo desenho)

**Files:**
- Create:
  - `src/console/screens/journey/trainer-card-art.css`: blocos de `journey-trainer-card-v2.css`, `-reference-fixes.css` e `-zhoulia.css`, nessa ordem e com comentário de seção;
  - `src/console/screens/pokedex/viewer-3d.css`;
  - `src/console/visual-assets.css`.
- Modify:
  - `src/console/screens/collection/owned-detail.css`: ganha a seção "Ruling 1 — plaquinha MENU" com as regras de `owned-pokemon-detail-menu.css`;
  - `src/console/screens/store/store-screen.css`: bloco `.store-cart-stage-checkout`/`.store-cart-stage-result` com `--store-deep`, `--neon`, `--white`, `--font-pixel`/`--font-game`, alvos ≥ 44px;
  - os componentes donos: `ShareTrainerCardV2.tsx`, `ShareTrainerCardZhoulia.tsx`, `GenerationsPokemonViewer.tsx` (só a linha do import), `PokemonAssetImage.tsx`, `TypeBadge.tsx`, `OwnedPokemonDetailPageReal.tsx` e `Premium2XpCartCheckout.tsx` (sai o import; o CSS vem da loja);
  - `src/main.tsx`: sai o import do viewer;
  - `scripts/trainer-card-modal-uat.tsx` (linha 4, novo caminho);
  - `scripts/check-menu-layout.mjs` (linha 9, novo caminho, mesmo assert);
  - `vite.config.ts`: saem as linhas de `owned-pokemon-detail-menu` e `journey-trainer-card-*`, porque o `src/console/` já está incluído;
  - os contratos que liam os arquivos velhos: `ownedDetailContract`, `journeyContract` (`keptFiles` → o arquivo novo), `trainerCardFrameContract` e `storeContract`, no mesmo commit e com o motivo;
  - `legacyCleanup.test.ts`: `TASK2_PENDING` fica vazio.
- Delete: os 8 CSS antigos restantes da tabela.

**Interfaces:**
- Consumes: `LEGACY_CSS`, `TASK2_PENDING` (Task 1).
- Produces: os arquivos acima. Os seletores e as classes da marcação ficam idênticos: `.journey-card-v2*`, as 8 `.journey-zhoulia-card-*`, `canvas.generations-canvas`, `.pokemon-type-badge`, `.pokemon-asset-placeholder`, `.pokemon-asset-pixel`, `.owned-detail-stage-actions`, `.store-cart-stage-checkout`.

- [ ] **Step 1: testes que falham.**
  - `legacyCleanup`: interseção vazia com os 53, e nenhum texto cita `journey-trainer-card-v2`, `owned-pokemon-detail-menu`, `generations-viewer.css`, `pokemon-asset-image.css`, `type-assets.css` ou `premium-2xp-checkout`.
  - Cada seletor da lista do Produces existe no arquivo novo.
  - `trainer-card-art.css` é a única exceção de cor fora do `title.css`. Ele não tem `backdrop-filter` nem `.journey-card-v2-backdrop` (contrato da etapa 4) e as famílias de fonte são só `var(--font-*)`.
  - `viewer-3d.css`, `visual-assets.css` e o bloco novo do `store-screen.css` não têm hex nem `rgba(` e só usam fontes `var(--font-*)`.
  - `check:menu-layout` lê `owned-detail.css`.
- [ ] **Step 2:** RED.
- [ ] **Step 3:** implementar (mover sem reescrever; só as fontes da arte do cartão trocam, Decisão 3).
- [ ] **Step 4:** GREEN; validação completa; navegador, nos 5 tamanhos e lado a lado com as referências (`hub-etapa-4-r6`, `hub-etapa-2-r4`, `hub-etapa-3-r6`):
  - Trainer Card Kanto e Zhoulia;
  - ficha da espécie em 2D e em 3D;
  - ficha do Pokémon com a plaquinha MENU;
  - selos de tipo.
- [ ] **Step 5:** commit `chore(limpeza): os últimos CSS antigos viram arquivos do console, com o mesmo desenho`.

### Task 3: Menores da casca e das etapas 1–3 (Pokédex, Box, ficha, Time)

**Files:** os que cada item abaixo nomeia, em `src/console/**`, `src/features/{pokedex,collection,team}/*.tsx` e `src/components/HubNavigation.tsx`. Testes junto do arquivo testado (`*.test.ts`/`*Contract.test.ts`).

**Interfaces:**
- Produces: `useMediaQuery(query: string): boolean` em `src/console/useMediaQuery.ts` (A22). Substitui o `DESK_MEDIA`/`useMedia` local da loja e do `ChooseMenu`, e o `useWideScreen` passa a usá-lo.
- Produces: `src/console/text.ts` com `sentenceCase(text: string): string`, para onde a função sai da loja (usado pela Task 5).

| ID | Menor | Origem | Trato |
|---|---|---|---|
| A1 | Menu do Time a 320 mostra 1 opção (`MIN_CEILING_ROOM_PX=100` do `useConsoleDialog`). Em `data-short` a caixa pode cobrir a faixa, nunca o bezel | e3 L49; critic-r6-a11y | **C** |
| A2 | Segmentos da faixa sem retorno `:active` em `data-short` | e3 L49 | **C** |
| A3 | Fatias de borda acima do diálogo, sob a faixa presa e acima dos menus (por `scroll-margin`/máscara sólida, sem `opacity`) | e3 L49 (arte r6 A) | **V** |
| A4 | Rodapé do cartão TROCAR quebra | e3 L49 | **C** |
| A5 | DADOS cortado na dobra | e3 L49 | **R** (lista que continua termina na borda com ▼: ruling e4/e5) |
| A6 | Lasca da faixa da Box a 320 | e3 L49 | **C** |
| A7 | Sublinhado vermelho do menu | e3 L49 | **C** |
| A8 | Alinhamento chip/▶ | e3 L49 | **C** |
| A9 | Respiro à direita do "19" | e3 L49 | **C** |
| A10 | `data-short` congelado com campo focado: ao girar ou fechar o teclado sem blur, não remede (`visualViewport` `resize` + `orientationchange`); `--dialog-room` também | e3 L49; code-r4/r5 e3 | **C** |
| A11 | Seta → de ABRIR A BOX miúda a 320 | e3 L49 | **C** |
| A12 | `.pds-more` e `@keyframes` sem uso em `pokedex-species.css`; comentários velhos e linhas em branco duplas em `owned-detail.css`/`owned-parts.css` | e3 L49 (code-r4) | **C** |
| A13 | VER TIME some da faixa quando há recado | e3 L49 (code-r4) | **V** |
| A14 | `sayAgain` só na Box, não no Time | e3 L49 (code-r4) | **V** |
| A15 | `@media (max-height:519px)` depois do `@container (max-width:439px)` deixa 400×500 com clamp 1 | e3 L49 (code-r4) | **V** |
| A16 | `.strip-msg` +4px mostra o topo da 4ª linha; `--strip-lines` não observa o aside; o clip corta a moldura do cursor nos botões da faixa | e3 L49 (code-r5 2–4) | **V** |
| A17 | SIM/NÃO sem lista não rola a 320 com texto longo | e3 L49 (code-r5 5) | **V** |
| A18 | Memória da Box gravada na montagem; memória de aba gravada em clique com Ctrl/⌘/meio | e3 L29 | **C** |
| A19 | Minors da Task 4 da e3: trava de toque duplo no Time; dica do menu da Box estourando; nomes de teste velhos; marca literal em `pokedexIndexContract.test.ts:95` | e3 L35 | **V** |
| A20 | Teclas do menu da casca ativas atrás de um `aria-modal` no pc (todas as telas). Com diálogo aberto, só B/Esc/A/setas do diálogo valem | e5 a11y r3 | **C** |
| A21 | `useWideScreen` usa `(min-width:520px)`, que só aproxima 440: passa a usar a consulta real pelo `useMediaQuery` | e6 L71 (code-r3 3) | **C** |
| A22 | `DESK_MEDIA` em três lugares + `useMedia` local → `useMediaQuery` | e5 code-r3 4 | **C** |
| A23 | `storeBarTitle` usa a largura da janela, não a da barra | e5 code-r3 5 | **R** (nota registrada; coincide no celular em pé) |
| A24 | `<img>` sem `width`/`height` nas etapas 1–6 (ícones do MENU e do teclado, sprites) | e7 L91, L102 | **C** |
| A25 | `aria-pressed` + rótulo que muda (FM e qualquer tecla da casca) | e6 L30; ruling e7 T3 | **V** (o ruling da etapa 6 vence: sem `aria-pressed` onde o nome muda) |

- [ ] **Step 1:** testes que falham. Cada item **C** testável sem DOM ganha a sua asserção:
  - A1: altura mínima do teto em `data-short` pela função pura do `useConsoleDialog`.
  - A10: o efeito assina `visualViewport` `resize` e `orientationchange` (contrato `?raw`) e a decisão de `data-short` com campo focado é pura e testada.
  - A18: clique com modificador não grava, com `event.ctrlKey/metaKey/button===1` → `false`.
  - A20: `keyGuard` ignora o MENU/atalhos com `[aria-modal="true"]` aberto, pela função pura.
  - A22: `useMediaQuery` é usado e `DESK_MEDIA` não existe mais.
  - A24: todo `<img` em `src/console/**/*.tsx` e `HubNavigation.tsx` tem `width=` e `height=`.
  - A12: os seletores mortos não existem.
- [ ] **Step 2:** RED → **Step 3:** implementar os **C** e conferir os **V** no navegador (anotar `V-ok`) → **Step 4:** GREEN; validação completa; navegador nos 5 tamanhos: Box, Time (menu a 320), ficha, Pokédex, MENU com um diálogo aberto (só o diálogo responde).
- [ ] **Step 5:** commit `fix(console): menores da casca e das etapas 1–3 (A1–A25)`.

### Task 4: Menores da Jornada, Bolsa e Benefícios (etapa 4)

**Files:** `src/console/screens/journey/**`, `src/console/screens/bag/**`, `src/console/screens/benefits/**`, `src/console/screens/{DetailCard,ScreenState}.tsx`, `src/console/screens/stage4-shared.css`, `src/features/{journey,inventory,benefits}/*.tsx`.

**Interfaces:**
- Produces: `useDetailSubview()` em `src/console/screens/useDetailSubview.ts` (B9), com o mesmo estado que Inventário e Benefícios repetem hoje. Ele devolve `{ openKey, open(key: string): void, close(): void }` e zera o `openKey` quando a lista recarrega indisponível (B10).

| ID | Menor | Origem | Trato |
|---|---|---|---|
| B1 | Teste de fonte só em px | e4 L19 | **C** |
| B2 | Regras de foco mortas no botão de ação do `ScreenState` | e4 L19 | **C** |
| B3 | `min-height` redundante | e4 L19 | **C** |
| B4 | LCD mostra o Rotom na vista do item (ramo do LCD do item sem uso) | e4 L24 | **V** |
| B5 | Item abre com o cursor no Rotom abaixo da dobra a 320/360 | e4 L24 | **V** |
| B6 | Status + Rotom podem ler duas vezes | e4 L24 | **V** (corrigido no r2, I1; conferir no leitor) |
| B7 | `enteredRef` nunca zera | e4 L24 | **C** |
| B8 | Cartão do item no pc ocupa só o terço de cima | e4 L24 | **V** |
| B9 | Controle de subvista duplicado em Inventário/Benefícios | e4 L30 | **C** |
| B10 | `openKey` mantido depois de recarregar indisponível: o detalhe reabre sem animação (Bolsa também) | e4 L30 | **C** |
| B11 | Comentário quebrado no meio em `InventoryPage` | e4 L30 | **C** |
| B12 | Glob `eager` lê todo `src` para uma checagem | e4 L30 | **C** |
| B13 | Nome `gameFont` no `DetailCard` | e4 L30 | **C** |
| B14 | Tira do pc quase vazia ("NV 73") | e4 L34 | **V** |
| B15 | No celular, FALTA DECIDIR fica 1–3 rolagens abaixo | e4 L34 | **V** |
| B16 | Memória do cursor do item da Jornada nunca é limpa | e4 L34 | **C** |
| B17 | Detalhe da troca pendente bloqueada mantém a contagem | e4 L34 | **R** (desvio aceito na e4) |
| B18 | Fallback `Treinador · Nv.` duplicado de `journeyProfilePreview.ts` (importar, não copiar; o `.ts` do motor não muda) | e4 L42 | **C** |
| B19 | Rótulos de linha misturam Press Start 10 e DotGothic 15 | e4 L42 | **V** (crítico de arte decide) |
| B20 | Dica de toque "B sai do campo" só vale com o campo focado | e4 L45 | **C** |
| B21 | No celular, A da tela não faz nada com campo focado | e4 L45 | **R** (Ruling da e4: sair com B ou OK) |
| B22 | Caminho Zhoulia sem teste no navegador | e4 L45 | **C** (print `e4-24` do `hub8`) |
| B23 | `shareCardReady` fica ligado durante a nova emissão | e4 L50 | **C** |
| B24 | `closeShareCard` duplica a volta do cursor | e4 L50 | **C** |
| B25 | Fonte pixel 9px em telas baixas | e4 L50 | **V** |
| B26 | Foco depois do TENTAR só conferido no código | e4 L53 | **C** (passeio no `hub8`) |
| B27 | deitado-06 Kanto: ~330px vazios na coluna da direita (ficha compacta ou X + legenda no pé) | e4 arte r6 (1) | **C** |
| B28 | cel320-06: lasca de ~5px da etiqueta LICENÇA OFICIAL (≥ 16px visíveis ou inteira abaixo) | e4 arte r6 (2) | **C** |
| B29 | VS cortado na dobra a 360/320: tirar ~30px de papel morto do balão do Rotom na batalha | e4 arte r6 (3) | **C** |
| B30 | pc-14: ~60px pautados em cima e embaixo | e4 arte r6 (4) | **C** |
| B31 | `restFit` refaz os vãos ao voltar ao alto sem motivo; ajuste de ~15px. Só refazer se houver item fatiado | e4 interação r6 (1), a11y r6 (5) | **C** |
| B32 | Itens que entram depois não são observados: `MutationObserver` `childList` no `useRestFit` | e4 interação r6 (2), a11y r6 (4), code-r6 3 | **C** |
| B33 | "Perfil salvo." ao sair muda a faixa de presa para não presa: alturas iguais nos 3 celulares | e4 interação r6 (3) | **C** |
| B34 | Condição nova na batalha refaz os vãos na hora | e4 interação r6 (4) | **R** (crítico: aceitável) |
| B35 | `pick` a cada evento de rolagem: agrupar num rAF | e4 interação r6 (5), a11y r6 (3), code-r6 5 | **C** |
| B36 | IDADE lida duas vezes: `aria-hidden` no `<small>` | e4 a11y r6 (1) | **C** |
| B37 | LCD do pc desatualizado no erro de IDADE (`focusCursor` antes do `data-lcd`) | e4 a11y r6 (2) | **C** |
| B38 | Faixa de proporção 0,999–1 sem arranjo, e a ficha some: `(not (min-aspect-ratio: 1 / 1))` no bloco em pé | e4 code-r6 1 | **C** |
| B39 | A primeira medida do `useRestFit` roda antes da volta ao alto: ignorar com `scrollTop > 0` | e4 code-r6 2 | **C** |
| B40 | Vão repartido passa de `REST_MAX` por poucos px: comparar `gap·index` | e4 code-r6 4 | **C** |
| B41 | Sem testes de DOM para `useRestFit`/`holdFrameView`/`geometry`, e testes só textuais | e4 L42, L50, code-r6 6 | **R** (Vitest sem DOM por decisão do projeto; a prova é a captura) |

- [ ] **Step 1:** testes que falham.
  - Funções puras do `restFit`: B31 não refaz sem item fatiado; B39 ignora a primeira medida com `scrollTop > 0`; B40 `gap·index ≤ REST_MAX`.
  - Contratos: B32 `MutationObserver` com `childList`; B35 `requestAnimationFrame` no `pick`; B38 o seletor novo; B36 `aria-hidden="true"` no `<small>` da IDADE; B13 `gameFont` não existe; B9/B10 `useDetailSubview` em Inventário e Benefícios, com o teste puro de "zera ao ficar indisponível".
- [ ] **Step 2:** RED → **Step 3:** implementar e conferir os **V** → **Step 4:** GREEN; validação completa; navegador nos 5 tamanhos:
  - Jornada (CARTÃO, SOBRE, REGISTRO, AÇÕES, batalha);
  - Trainer Card Kanto e Zhoulia;
  - PERFIL (salvar, descartar, erro de IDADE);
  - Bolsa e item;
  - Benefícios e detalhe.

  Sem nenhum vão novo no papel.
- [ ] **Step 5:** commit `fix(jornada): menores da etapa 4 (B1–B41)`.

### Task 5: Menores da Loja, FM, Opções e Sistemas (etapas 5–6)

**Files:** `src/console/screens/store/**`, `src/features/store/ChampionStorePage.tsx`, `src/console/ConfirmBox.tsx`, `src/console/useConsoleDialog.ts`, `src/console/fm/**`, `src/console/screens/fm/**`, `src/features/music/BeyondMusicPlayer.tsx`, `src/console/screens/systems/**`, `src/console/screens/menu*`, `src/features/journey/JourneyPageV2.tsx` (C46). Os stills dos Sistemas em `public/systems-doc/` (C48) são regerados **localmente** a partir dos GIFs que já existem, como na etapa 6, sem baixar nada.

**Interfaces:**
- Consumes: `sentenceCase` de `src/console/text.ts` e `useMediaQuery` (Task 3).

| ID | Menor | Origem | Trato |
|---|---|---|---|
| C2 | Genesis `pixel:false` | e5 L16 | **V** |
| C3 | Lista INCLUI um item mais alta que 203px no Genesis | e5 L24 | **V** |
| C4 | `loading=lazy` na arte principal do detalhe | e5 L24 | **R** (pedido do plano; "lazy por posição" passou no a11y r3) |
| C5 | ~60px entre nome e preço em cartões de nome curto a 390/360 | e5 L27 | **V** |
| C6 | Barra "CHAMPION STO" cortada a 320 | e5 L27 | **V** (`storeBarTitle`) |
| C7 | No pc, o recado de cópia cobre o topo do resumo por 2,2–4 s | e5 L36 | **C** |
| C8 | Etiqueta ROTOM encosta no VER GAMEPASSES (`data-short`): 10–12px de respiro | e5 arte r3 (1) | **C** |
| C9 | Palco sem arte no pc lê como vitrine apagada: chão de pontos 2×2 `--neon` sob a bola | e5 arte r3 (2) | **C** |
| C10 | cel-13: vão escuro de ~50px entre o último item e a caixa (pontilhado cobre) | e5 arte r3 (3) | **C** |
| C11 | Ladrilho do carrinho vazio com borda cinza: borda `--neon` 3px | e5 arte r3 (4) | **C** |
| C12 | ESVAZIAR: quem abriu é lido de `activeElement` no mesmo commit do `visibility: hidden`. Guardar num ref no `onClick` e devolver no `onAnswer(false)` (ou `returnTo` no `ConfirmBox`) | e5 interação r3 (1), code-r3 2 | **C** |
| C13 | Comentário "um desenho depois" errado (`StoreCart.tsx:93-95, 177`) | e5 interação r3 (2) | **C** |
| C14 | `data-cursor-cols='1'` nos SIM/NÃO lado a lado (`ConfirmBox.tsx:82`) | e5 interação r3 (3) | **C** |
| C15 | Recado de outra aba sobra nas dicas ao fechar a pergunta (`tabNotice`) | e5 interação r3 (4), code-r2 1 | **C** |
| C16 | Fórmula do palco do pc (`37.3 * --u − 137px`) sem guarda: contrato no `storeContract` lendo `console.css` (`height: 71%`, `--bezel-pb: calc(3.6 * var(--u))`, `--W`) com a mensagem "recalcular o palco do pc" | e5 interação r3 (5), code-r3 1 | **C** |
| C17 | `✚ ler` num controle apagado (NO CARRINHO, `+` no máximo) | e5 a11y r3, code-r2 3 | **C** |
| C18 | Véu deixa o texto quase ilegível | e5 a11y r3 | **R** (decorativo, aceito pelo crítico) |
| C19 | O contrato do T1 não fixa o atraso do `inert` (`const locked = asking > 0 && lockedOn`, com `setLockedOn` num `useEffect`) | e5 code-r3 3 | **C** |
| C20 | `art.alt` da ficha sem uso (`storeOffers.ts`): apagar o campo | e5 code-r3 6 | **C** |
| C21 | Ruling do T5 com texto longo (palco preso ao rolar) | e5 code-r3 7 | **R** |
| C22 | `object-view-box` só no Chromium (o recorte do Tera no Safari e no Firefox) | e5 code-r2 2 | **R** + **PR** |
| C24 | Contratos escritos junto do CSS (não test-first) | e5 code-r2 8 | **N** (processo, sem efeito no produto) |
| C25 | `fmHints` sem teste | e6 L18 | **C** |
| C26 | Listener que lança interrompe os outros (`fmStation.ts:266`): `try/catch` por listener | e6 L18 | **C** |
| C27 | `connect(null)` de um efeito velho limpa um `connect` novo | e6 L18 | **V** (a Task 2 da e6 tinha de testar) |
| C28 | Texto `starting` sem teste; `playbackIssue` igual a um texto de estado não coberto | e6 L18 | **C** |
| C29 | `ENGINE_LINES` depende das strings exatas do motor: teste que lê `beyondMusicEngine.ts?raw` e falha se uma chave sumir | e6 L30 | **C** |
| C30 | `tuning` fica ligado no salto direto `loading → importing` | e6 L30 | **C** |
| C32 | A FM abre depois que o MENU fecha quando a página carregou com o MENU aberto | e6 L35 | **C** |
| C33 | O efeito de recuperação ignora a trava e o morph da troca de tela | e6 L35 | **C** |
| C34 | Dependência de `:has` | e6 L35 | **R** (navegadores-alvo têm; Safari 15.4+) |
| C35 | Comentário da região viva errado; churn de ordem de import | e6 L35 | **C** |
| C36 | Chip da skin com tamanho diferente dos outros | e6 L42 | **C** |
| C37 | Glifos de 28px a 390×844 (36 estoura) | e6 L42 | **R** |
| C38 | Sem still para o `31-progressao-sistema.gif`, que não é usado | e6 L47 | **N** (arquivo sem uso; só vai para o PR) |
| C39 | Regex de zero à esquerda deixa passar `,05` | e6 L47 | **C** |
| C40 | `systemsView` importa `sentenceCase` da loja | e6 L47, T6 | **C** |
| C41 | Sem teste do tamanho das miniaturas nem de stills não vazios | e6 L47 | **C** |
| C42 | Trava de 250 ms em toda virada ignora toques rápidos; Alt+← vira a página | e6 T6 | **V** |
| C43 | `backHint` duplica `consoleRules`; verbo da dica calculado duas vezes; `ART_SIZES` cai calado em 16:9; barra de virar fora do centro com um botão | e6 T6 | **V** |
| C45 | Desbloqueio rejeitado deixa LIGANDO para sempre: voltar a `waiting` | e6 L71 (code-r3 1) | **C** |
| C46 | `JourneyPageV2` escreve `entryExpiredRef` no render: passar para um efeito | e6 L71 (code-r3 2) | **C** |
| C47 | Número da página lido duas vezes (h1 + status) ao virar | e6 L71 (code-r3 4) | **C** |
| C48 | Charizard parado fora do centro no quadro do 43 (conferir 42 e 36) | e6 L71 (arte r3 1) | **C** |
| C51 | Ícone do MUDO pesa em cima: subir a palavra meia altura no estado mudo | e6 L71 (arte r3 5) | **C** |
| C52 | Translate do apertado só existe com o cursor (`fm-screen.css:271`); no pc o alto-falante encosta no "MUDO" | e6 L71 (interação r3) | **C** |
| C53 | Contador duplicado no celular em pé | e6 L71 | **R** (aceito pelos três críticos) |

(C1, C49, C50 estão na Task 7; C23 só no PR.)

- [ ] **Step 1:** testes que falham.
  - C12: o ref do ESVAZIAR e a volta no NÃO.
  - C14: `ConfirmBox` sem `data-cursor-cols='1'`.
  - C15: `tabNotice` zerado ao fechar a pergunta.
  - C16 e C19: os contratos.
  - C20: `alt` fora de `storeOffers`.
  - C25, C28 e C30: as funções puras de `fmStation`/`fmHints`.
  - C26: um listener que lança não impede os outros.
  - C29: as chaves de `ENGINE_LINES` existem no `?raw` do motor.
  - C39: `,05` reprovado.
  - C40: `sentenceCase` só de `src/console/text.ts`.
  - C41: miniaturas com o tamanho certo e stills com bytes > 0.
  - C45: rejeição → `waiting`.
  - C46: contrato, nada de `entryExpiredRef.current =` fora de efeito.
- [ ] **Step 2:** RED → **Step 3:** implementar e conferir os **V** → **Step 4:** GREEN; validação completa; navegador nos 5 tamanhos:
  - loja, ficha sem arte, carrinho, ESVAZIAR por teclado (o foco volta);
  - FM em repouso, tocando, mudo e recuperação;
  - a virada de página dos Sistemas;
  - Opções.

  As regras de áudio continuam: nada antes do gesto e um `play()` por toque.
- [ ] **Step 5:** commit `fix(console): menores da loja, da FM e dos Sistemas (C2–C53)`.

### Task 6: Menores da Central do Professor (etapa 7)

**Files:** `src/professor/**`, `src/features/admin/*.tsx`.

| ID | Menor | Origem | Trato |
|---|---|---|---|
| D1 | A 320, o selo LIBERADO de MUNDO E BATALHA desce para a esquerda (`margin-left: auto`) | e7 L102 (arte r4) | **C** |
| D2 | Dois padrões de rodapé de cartão a ≤ 360 | e7 L102 (arte r4) | **C** |
| D3 | Guias verticais na busca da Equipe no pc | e7 L102 (arte r4) | **C** |
| D4 | `.pd-who-grants` com `display:none` no deitado: o leitor perde a contagem (manter como `pd-sr`) | e7 L102 (code r3 2) | **V** |
| D5 | A partir de 900px, o nome inteiro da faixa só aparece no `title` | e7 L102 (code r3 3) | **C** |
| D6 | "Última tentativa" velha durante a nova tentativa | e7 L102 (code r3) | **C** |
| D7 | Contagem de permissões dos prefixos de `security` | e7 L11 | **C** |
| D9 | `slugLabel` para espécies (usar `formatNationalDexName`) | e7 L11 | **C** |
| D10 | `maxLength` 2000 repetido em todas as telas com motivo | e7 L11 | **V** |
| D12 | Rascunho da confirmação velho depois de recarregar (`setConfirm(null)` no reset) | e7 L55 | **C** |
| D13 | Campos da correção de batalha sobrevivem à troca de batalha (zerar quando muda o `battleId`, e com ele o `requestId`) | e7 L55 | **C** |
| D14 | `RepairTab` é um invólucro fino; rótulo desabilitado apagado demais (contraste ≥ 4,5:1); `MACHINE_LIKE` cai direto | e7 L55 | **C** |
| D15 | Lista de 50 jogadores deixa o painel 2 a ~4000px no celular: mostrar 12 e `MOSTRAR MAIS 12` (só exibição; busca, caixas e seleção iguais) | e7 L62 | **C** (Decisão 6) |
| D16 | Heurística regex do texto neutro | e7 L62 | **V** |
| D17 | Premium: 7 abas montadas → ~9 GETs por troca de jogador | e7 L82 | **R** (abas por `hidden` mantêm rascunhos e `requestId`; regra da e7) |
| D18 | Premium ao vivo fora do ar mostra o 404. Com o ADM já confirmado (`state.status === 'admin'`) e a sessão Premium `unavailable`, mostrar na mesa `A Central Premium está indisponível agora. Nada foi alterado.` | e7 L82 | **C** |
| D19 | Botão de entrega com `disabled` nativo | e7 L82 | **R** (preso pelo `premiumMobileUx.test.tsx`) |
| D20 | Lista de casos travada enquanto envia | e7 L82 | **R** (evita conflito de revisão) |
| D21 | Contratos frágeis da Premium | e7 L82 | **N** (passam; reescrever não muda o produto) |
| D23 | `AdminPremiumOrderActions` órfão sem estilo | e7 L102 | **C** (apagado na Task 1) |
| D24 | Leitor de tela no `<details>` MÓDULOS forçado aberto no desktop: no pc o `summary` não é anunciado como botão de abrir/fechar | e7 L35, L102 | **C** |
| D25 | Exceção `startsWith` no contrato; slugs de letras opacas | e7 L35 | **N** (teste; o fallback "Efeito especial" já cobre) |
| D26 | Menores da Task 10 da e7: formulários meio travados, texto de auditoria vazia, número de passo sem `PlateText`, selo de seção cru, PVE/PVP perdido, linha "Recurso" vaga | e7 L78–80 | **V** (a rodada 1 corrigiu 9 itens) |
| D27 | `Permissão: Future capability unknown` na captura r1 | e7 L86 | **V** |
| D28 | 7 menores do servidor falso (Task 2 da e7), sem lista no registro | e7 L16 | **N** (só desenvolvimento; não estão itemizados) |

(D8, D11 e D22 estão na Task 7.)

- [ ] **Step 1:** testes que falham.
  - D7: `deskModuleState` de `security` com e sem `owner`.
  - D9: `slugLabel('mr-mime')` = o nome da Pokédex.
  - D12 e D13: contrato do reset e da troca de batalha (zera os campos **e** o `requestId`).
  - D15: marcação com 50 jogadores mostra 12 `<li>` + `MOSTRAR MAIS 12`; os marcados continuam marcados ao mostrar mais.
  - D18: o `DeskGate` com sessão Premium `unavailable` e ADM ok desenha a frase, não o 404; sem ADM continua o 404.
  - D1–D3, D5 e D24: contrato CSS/marcação.
- [ ] **Step 2:** RED → **Step 3:** implementar e conferir os **V** → **Step 4:** GREEN; validação completa; mock `owner`/`staff`/`reader`, nos 5 tamanhos. `GET /__mock/admin-calls` continua `{ writes: 0 }` sem envio de propósito.
- [ ] **Step 5:** commit `fix(central): menores da etapa 7 (D1–D28)`.

### Task 7: Textos e rótulos

**Files:** `src/console/ConsoleShell.tsx` (LCD), `src/console/screens/store/storeView.ts`, `src/console/screens/systems/**`, `src/professor/deskLabels.ts`, `src/professor/deskRules.ts`, `src/features/admin/AdminPremiumMasterBallPanel.tsx`, `src/features/team/TeamPage.tsx`, `src/professor/player360/**`.

**Interfaces:**
- Produces: `workflowText(message: string): string` em `src/professor/deskLabels.ts`. Ele troca, nas mensagens do motor (`adminPokemonOperationWorkflow.ts`, que não muda), `slot` por `espaço` (`O slot do time deve estar entre 1 e 6.` → `O espaço do Time deve estar entre 1 e 6.`; `Informe um slot válido da Box.` → `Informe um espaço válido da Box.`). Desconhecida → a própria mensagem. Toda mensagem de workflow mostrada pela mesa passa por ele.

| ID | Menor | Origem | Trato |
|---|---|---|---|
| C1 | LCD "Poké balls": caixa errada → `Poké Balls` | e5 L16 | **C** |
| C49 | LCD da casca escreve "OPçõES" (desde a etapa 1): til e cedilha desenhados, pelo mesmo `PlateText` do LCD | e6 L71 (arte r3 2) | **C** |
| C50 | "TREINAMENTOS" duas vezes no índice dos Treinamentos: a placa vira `GUIA DO TREINADOR` | e6 L71 (arte r3 4) | **C** |
| D8 | Mensagem de `teamSaveProblem(null)` ("selecione…" humano) | e7 L11 | **C** |
| D11 | Mensagens do workflow do motor ainda dizem "slot" (`O slot do time deve estar entre 1 e 6.`, `Informe um slot válido da Box.`) → `workflowText` | e7 L51, L102 | **C** |
| D22 | Texto da caixa da Master Ball depois que o SKU saiu: frase completa | e7 L82 | **C** |
| T1 | Textos do Time que ainda citam o modo de edição; `aria-label` do TROCAR diz "Trazer" | e3 L35 | **V** |
| T2 | "release" em inglês na Equipe/Conteúdo | e7 L67 | **V** |

- [ ] **Step 1:** testes que falham.
  - `workflowText` sobre as duas mensagens reais: lidas do `adminPokemonOperationWorkflow.ts?raw`, nenhum `slot` no resultado.
  - LCD de OPÇÕES pelo `PlateText`, com o acento no texto escondido.
  - `storeView` com `Poké Balls`.
  - Treinamentos sem a palavra repetida na placa e no título.
  - `teamSaveProblem(null)` sem `null`/`undefined`.
  - Varredura: nenhum `.tsx` de `src/professor` ou `src/features/admin` mostra `message` de workflow sem `workflowText(`.
- [ ] **Step 2:** RED → **Step 3:** implementar → **Step 4:** GREEN; validação completa; navegador: OPÇÕES no LCD do pc, Treinamentos, a entrega de Pokémon com espaço ocupado (mock; a recusa local, sem envio).
- [ ] **Step 5:** commit `fix(textos): rótulos humanos que faltavam (C1, C49, C50, D8, D11, D22)`.

### Task 8: Pacote do PR — descrição e o site inteiro fotografado

**Files:**
- Create, fora do repositório e **sem commitar**: `C:\Users\blake\Projetos Claude\notas-hub\pr-layout-pokedex.md`, a descrição do PR.
- Create, sem commitar: `scripts/qa/hub8.tmp.mjs`. Ele fica em `scripts/qa/`, já em `.git/info/exclude`.

**`hub8.tmp.mjs`** — um script só, que cobre todas as telas e reaproveita as funções e checagens de `hub4`–`hub7` (copiar, não importar).
- **Ambiente:**
  - `chromium` de `file:///C:/Users/blake/AppData/Local/Temp/tde-fontes/node_modules/playwright-core/index.js`, com `chromium.launch({ channel: 'chrome' })`. Se sumir, perguntar ao dono; não baixar.
  - Sobe `node scripts/dev-mock-portal.mjs` e `corepack pnpm@11.23.0 dev` com `MOCK_PORTAL=1`.
  - Faz uma segunda rodada com `VITE_PREMIUM_STAGING_UI=1 VITE_PREMIUM_STAGING_TARGET=preview` para a Premium.
  - Sessão pelo `?showcase=advanced`.
- **Uso:** `node scripts/qa/hub8.tmp.mjs [pc|cel|cel360|cel320|deitado|all] [e1|e2|e3|e4|e5|e6|e7|ci|all]`.
- **Telas:** a união dos nomes `pc-*` de cada referência, com o prefixo da etapa (`e1-01-titulo.png`, `e7-24-oculto-404.png`):
  - `prints\hub-etapa-1-r4\`, `-2-r4\`, `-3-r6\`, `-4-r6\`, `-5-r3\`, `-6-r3\`;
  - `-7-r4\` com a sua `regressao\` ignorada, porque as etapas já estão todas aqui.

  Mesmas variantes de cada referência: skins `champion`/`sombra`, `reducedMotion: 'reduce'`, 2D/costas/3D/shiny, sem sessão e indisponível, Zhoulia, FM hospedada e pública, os cenários do ADM.
- **Saída:** `C:\Users\blake\Projetos Claude\prints\hub-etapa-8\`, nos 5 tamanhos `pc` 1440×900, `cel` 390×844, `cel360` 360×640, `cel320` 320×568, `deitado` 844×390. Grava `checks.json` por print e `comparacao.json`, com o print de referência de cada um e a diferença de pixels.
- **O script falha se:**
  - `scrollWidth > innerWidth`;
  - algum `[data-cursor]` ou placa sai de `#console-screen` na horizontal;
  - algo da tela (faixa de dicas, diálogo, menu) encosta na área do bezel no celular, ou seja, a caixa fica abaixo de `#console-screen` menos `--bezel-pb`;
  - algum alvo `a, button, input, select, summary, [role=tab]` tem menos de 44px de altura nos tamanhos de toque (fora as exceções registradas: slots da Box a 320, Ruling 2 da e3);
  - o texto visível tem UUID, `(?<![:\d.,/])0\d\b` (fora `Nº 0\d\d` na Pokédex e o relógio), `\b(API|SKU|staging|requestId|revision|capabilit\w*|slug|slot)\b`i, `\b[A-Z]+_[A-Z_]+\b`, ou enum cru (lista do `hub7`), fora as exceções da Global Constraints;
  - alguma placa pixel parte palavra (checagem do `hub7` r4);
  - no ADM há mais de um `[role=status]`; no console, mais regiões vivas que `LIVE_REGIONS`;
  - há `<img>` sem `width`/`height`;
  - há `animation`/`transition` com duração > 0 na mesa;
  - nada de áudio passa a regra do `hub6`: qualquer `play()` ou pedido `.mp3`/`opengameart` antes do primeiro gesto (clique por CDP com `userGesture: false`), ou mais de um `play()` no primeiro A, clique ou Enter;
  - `GET /__mock/admin-calls` termina com `writes` ≠ 1 (o envio de propósito do `e7-12`) ou `previews` ≠ o número de revisões pedidas;
  - `GET /__mock/premium-calls` ≠ 0;
  - há pedido para fora de `127.0.0.1` além dos ativos conhecidos (sprites da camada visual, `opengameart.org` depois do gesto);
  - há erro no console.
- **Parte `ci`:** o que o CI do parceiro roda e o `test:run` não vê.
  1. `corepack pnpm@11.23.0 exec vite build` + `vite preview` na porta 4173, e o smoke do `cleanup-validation.yml`: `--dump-dom` das 11 rotas e das suas agulhas, iguais às do YAML.
  2. `vite` de desenvolvimento na 4173 e `scripts/trainer-card-visual-uat.html`, com `data-uat-ready="true"` e `data-uat-fresh="true"`.
  3. `trainer-card-mobile-viewport-uat.html?width=360&height=800` e `390&height=844`, com as mesmas regras do YAML.
  4. `node scripts/check-navigation-history-cdp.mjs` e `node scripts/capture-mobile-cdp.mjs`, se rodarem sem baixar nada. Se pedirem algo que não existe na máquina, anotar e seguir.

**Descrição do PR** (`pr-layout-pokedex.md`, pt-BR, simples, sem jargão). Seções:
1. **O que é**: o Hub como Pokédex portátil e o ADM como Central do Professor. "A única diferença é o layout", com o link para `docs/direcao-de-arte-pokedex.md` e para a spec.
2. **O que mudou, etapa por etapa**: 1 a 8, uma ou duas linhas cada, com as rotas tocadas e o commit final de cada etapa (`72f9eb2`, `179a0b9`, `ac82028`, `0c8e02c`, `9edbbe9`, `0983c12`, `ff2d084` e o HEAD da etapa 8).
3. **O que não mudou**: o motor da spec §4 (API, login por ticket, regras, workflows do ADM, carrinho e catálogo, motor de música), com o `git diff --stat` vazio dessas pastas desde `eb11355`.
4. **`App.tsx`**, sem mais nada:
   - **Ruling 11a**: o evento `pokemon-beyond:navigation` ganha `detail.kind` (`push`/`replace`/`up`/`pop`) para o B saber a profundidade.
   - **Ruling 11b**: o `HubFrame` recebe o caminho comprometido e o repassa à casca.
   - As exceções 4.1: a loja, o 404 e o carregando foram para arquivos próprios.
   - O comentário do ADM.
5. **Contratos de teste atualizados** e por quê, citando a spec 5.8: `check-menu-layout.mjs`, `playerFacingProductIntegrity.test.ts:72-73`, `scripts/trainer-card-modal-uat.tsx` (só o caminho do CSS) e os contratos por etapa.
6. **Bugs do motor achados e NÃO corrigidos**, com arquivo e linha:
   - `src/player-api/playerPortalAdminPremiumReadClient.ts:61`: `/^\\d{1,20}$/` com barra dupla, então nenhum pedido Premium passa no `isOrder` e a lista de pedidos vem sempre vazia.
   - `Premium2XpCartCheckout` não é montado em lugar nenhum, nem antes do projeto; o teste dele continua.
   - `public/champion-store/master-ball.webp` está truncado (2017 bytes, commit `5817f3e`), então a oferta MASTER mostra a bola em pixel até a arte ser reenviada.
   - As mensagens de `adminPokemonOperationWorkflow.ts:82-83` dizem "slot". Na tela viram "espaço" pelo `workflowText`, mas o texto do motor continua.
   - Arquivos sem uso que ficaram, porque são do parceiro: `pokemon-genesis.gif` (523 KB), `intro-community.jpg`, `31-progressao-sistema.gif`, `zhouliaLeagueVisualKit.tsx`.
   - `AdminPremiumOrderActions.tsx` foi apagado por ser órfão. Ele volta com `git show ff2d084:src/features/admin/AdminPremiumOrderActions.tsx`.
7. **Testar num iPhone/Safari de verdade**:
   - o primeiro gesto liga a rádio (toque no ▶ da FM como primeiro toque da visita, depois troca de rota com a música tocando);
   - o recorte do Tera (`object-view-box`, só Chromium);
   - o teclado na busca da Box (`data-short`);
   - o Trainer Card deitado.
8. **Como rodar o servidor falso**: `node scripts/dev-mock-portal.mjs`, que ouve `127.0.0.1:8788`, e em outro terminal `MOCK_PORTAL=1 pnpm dev`; abrir `/jornada?showcase=advanced`. Também:
   - os cenários `POST /__mock/benefits?scenario=…` e `POST /__mock/admin?as=owner|staff|reader|not-admin|unauthenticated|unavailable`;
   - os contadores `GET /__mock/admin-calls` e `GET /__mock/premium-calls`;
   - toda escrita do ADM responde 503 e nada é gravado;
   - a Premium com `VITE_PREMIUM_STAGING_UI=1 VITE_PREMIUM_STAGING_TARGET=preview`;
   - o build de produção não vê o mock.
9. **Decisões que o dono pode vetar**: as das etapas 6 e 7 já registradas (sem autoplay, `R$ 35,00`, decisões 1–18 da etapa 7) e as desta etapa.
10. **Prints**: onde estão (`prints\hub-etapa-8\`) e 6 pares pc+celular escolhidos para o corpo do PR. As imagens são anexadas pelo dono na hora de abrir.

Fecha com `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

- [ ] **Step 1:** escrever `hub8.tmp.mjs` e rodar `all all` em segundo plano. Falha automática → corrigir na tarefa dona (3–7) e rodar de novo só aquela parte.
- [ ] **Step 2:** escrever `pr-layout-pokedex.md`. Os números (telas, testes, commits) vêm da última rodada verde.
- [ ] **Step 3:** nada a commitar nesta tarefa, porque os dois arquivos ficam fora do controle de versão. Conferir que `git status` não mostra nenhum dos dois.

### Task 9: Portão de qualidade final — e PARADA

- [ ] **Step 1: sincronizar.** `git fetch origin && git merge origin/main` (spec 5.9).
  - Conflito em arquivo do motor (Global Constraints) → **parar e perguntar ao dono**, sem resolver sozinho.
  - O parceiro mudou uma tela antiga → levar a mudança para a tela nova num commit próprio.
  - Depois do merge, rodar a validação completa e `hub8 all ci`.
- [ ] **Step 2: críticos.** `visual-review` com `art-direction-critic`, `interaction-motion-critic` e `a11y-perf-critic`, computador **e** celular, sobre `prints\hub-etapa-8\`.
  - Incluir `responsive-audit` e `motion-review`: título, tampa, cursor, crescer/encolher, FM, virar página. O ADM não se mexe.
  - Os críticos só leem: salvar as respostas em `../notas-hub/etapa-8-critic-rN-*.md`.
  - Nota ≥ 9/10 nos três, nos dois. Abaixo disso, rodadas de correção com prints em `hub-etapa-8-r2\`, `-r3\`… com os mesmos nomes.
- [ ] **Step 3: revisão de código da branch inteira** (`superpowers:requesting-code-review`) sobre `$(git merge-base origin/main HEAD)..HEAD`, depois do merge. A revisão confere:
  - o motor vazio, com a lista de exceções da Global Constraints;
  - o `App.tsx` só com o Ruling 11, o 4.1 e o comentário;
  - os contratos atualizados com motivo;
  - os rulings das etapas respeitados;
  - nenhum arquivo de `scripts/qa/` ou da pasta `notas-hub` no histórico (`git log --name-only`).

  Achado Crítico ou Importante → rodada de correção.
- [ ] **Step 4: polimento final** (`final-polish`): axe, console e metadados com o que já existe na máquina. Se o Lighthouse ou outra ferramenta precisar ser baixada, **perguntar ao dono**.
- [ ] **Step 5: validação completa verde no HEAD final.**
  - `corepack pnpm@11.23.0 check && corepack pnpm@11.23.0 typecheck && corepack pnpm@11.23.0 test:run && corepack pnpm@11.23.0 check:menu-layout && corepack pnpm@11.23.0 exec vite build`;
  - `hub8 all all` com 0 falhas;
  - `git status` limpo (fora os ignorados de sempre).
- [ ] **Step 6:** registrar rulings, menores e o resultado em `../notas-hub/etapa-8-ledger.md` e atualizar os números e prints da descrição do PR.
- [ ] **Step 7: PARADA OBRIGATÓRIA.** O plano termina aqui.
  - **Nenhum `git push`, nenhum `gh pr create`, nenhuma publicação.**
  - Quem executa devolve ao controlador: o HEAD, as notas, o caminho dos prints e o caminho da descrição.
  - O controlador pergunta ao dono **"Posso publicar?"**. Só com um OK novo e explícito ele faz `git push -u origin layout-pokedex` e abre **um** PR para `main` com `gh pr create --body-file "C:\Users\blake\Projetos Claude\notas-hub\pr-layout-pokedex.md"`.
  - Sem OK, nada sai da máquina.

---

## Contagem dos menores

O registro das etapas 3–7 dá **147 itens**: 146 linhas nas tabelas das Tasks 3–7 e mais o C23, que vai só para o PR. Os IDs são:
- A1–A25 e B1–B41;
- C1–C53, sem o C31 (virou A25) e o C44 (ficou dentro do C43);
- D1–D28 (o D8, o D11 e o D22 estão na Task 7);
- T1–T2.

Repetições entre críticos e revisão de código (o mesmo achado em dois relatórios) foram juntadas num ID só, com as duas origens.

| Trato | Quantos | Quais |
|---|---|---|
| **C** | 95 | entram nas Tasks 1, 3–7 |
| **V** | 30 | entram como conferência (corrigir se ainda acontece) |
| **R** | 16 | ruling já aceito pelo dono ou pelos críticos; ficam como estão: A5, A23, B17, B21, B34, B41, C4, C18, C21, C22, C34, C37, C53, D17, D19, D20 |
| **N** | 5 | fora, com motivo: C24, C38, D21, D25, D28 |
| **PR** | 1 | só na descrição: C23 (mais os 4 bugs do motor e o teste no iPhone) |

Entram no trabalho 125 (C + V). Ficam como ruling aceito 16.

Ficaram fora da coleta, de propósito:
- os menores das etapas 1–2, que foram adiados para o polimento delas e fechados lá (Decisão 9);
- os "old code-r4/r5 minors" da e3, que entraram como A12–A17.

## Decisões do plano

1. **`HubModuleHeader` e o seu CSS saem**, e os dois contratos que o liam passam a prender o `HubMenuTrigger` vivo. Os contratos são o `check-menu-layout.mjs` (do parceiro) e o `playerFacingProductIntegrity.test.ts`, que está em `src/navigation/` mas é só teste. Isso segue a spec 5.8. O componente não é desenhado por nenhuma tela desde as etapas 1–6. Custo se errado: devolver os dois arquivos e os dois asserts.
2. **`AdminPremiumOrderActions.tsx` sai.** Era órfão desde antes do projeto, não tinha estilo e mostra texto de máquina (`2XP`, `PENDING`). O PR diz como recuperá-lo. Custo: o parceiro restaura com um `git show` se for montá-lo depois de corrigir o `isOrder`.
3. **A arte do cartão Kanto muda de arquivo sem mudar de desenho, mas troca as fontes.**
   - Hoje ela pede `IBM Plex Sans/Mono` e `Space Grotesk`, que não existem no site (a CSP só deixa fontes locais), então cai na fonte do sistema e muda de aparelho para aparelho.
   - Passa a usar `var(--font-work)` (Atkinson) e `var(--font-pixel)` onde era Mono. As cores do cartão ficam como exceção de arte, como a tela-título.
   - O PNG do Zhoulia é desenhado pelo motor e não muda.
   - Custo: o cartão Kanto fica um pouco diferente na letra. Os prints comparados mostram isso ao crítico e ao dono.
4. **Base global em creme** (`body` com `--cream`, `--ink`, Atkinson) no lugar do cinza `#f4f4ef` com fundo radial. O bloco de movimento reduzido fica palavra por palavra. Custo: a borda da página fora do console muda de tom, se aparecer em algum tamanho.
5. **O CSS do palco 3D passa a ser carregado pelo próprio viewer**, não pelo `main.tsx`. Custo: um piscar sem geometria na primeira montagem do 3D, se a ordem falhar; a regressão confere.
6. **Lista de 50 jogadores na Recompensa em massa mostra 12 por vez**, com `MOSTRAR MAIS 12` (D15). A busca, as caixas e a seleção não mudam. Custo: um toque a mais para quem rola a lista inteira.
7. **Premium ao vivo fora do ar com ADM confirmado mostra a frase de indisponível**, não o 404 (D18). Sem ADM confirmado continua o 404 (decisão 3 da e7). Custo: um jogador nunca chega a ver isso, porque o ADM já foi confirmado antes.
8. **"slot" vira "espaço" na tela por um tradutor** (`workflowText`), não no motor. Custo: se o parceiro mudar a frase do motor, o tradutor deixa a frase nova passar como está; o teste com `?raw` avisa.
9. **Menores das etapas 1–2 não foram coletados de novo**: o pedido cobre os registros 3–7, e os das etapas 1–2 foram adiados para os polimentos delas. Custo: algum item pequeno daquela época, se ainda aparecer, só será visto pelos críticos.
10. **Descrição do PR e script de captura ficam fora do controle de versão** (`notas-hub\` e `scripts/qa/`). O repositório do parceiro não recebe arquivo de processo. Custo: o dono anexa os prints à mão no PR.
11. **Arquivos sem uso do parceiro em `public/`** (`pokemon-genesis.gif`, `intro-community.jpg`, `31-progressao-sistema.gif`) e o `zhouliaLeagueVisualKit.tsx` órfão **ficam** e são citados no PR. Custo: uns 600 KB que ninguém usa continuam no repositório.
12. **Itens V** (30) só viram mudança se ainda acontecerem. Muitos já foram resolvidos de passagem nas rodadas de portão. Custo: nenhum, se o relatório anotar `V-ok` com o print.

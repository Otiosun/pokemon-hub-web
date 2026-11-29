# Etapa 3 — Box, ficha do Pokémon e Time: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Box `/pokemon`, a ficha do Pokémon do jogador `/pokemon/:instanceId` e o Time `/team` viram telas da Pokédex portátil, com as mesmas regras e o mesmo motor (mover entre Time e Box, desfazer, golpes pendentes, 2D/3D).

**Architecture:** Os arquivos de página mantêm caminho e export (testes, preload e `scripts/capture-box-lint.mjs` dependem). Peças de console compartilhadas novas (menu de escolha do protótipo, memória de tela genérica, palco parametrizado) ficam em `src/console/`; telas novas em `src/console/screens/collection/` e `src/console/screens/team/`. Reaproveitar a etapa 2 (palco, sprites, transições, sub-tela, minis) sem mudar o comportamento aprovado da Pokédex.

**Tech Stack:** React 19, TypeScript strict, Vite 8, Vitest 4 (node), Biome, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md` + `docs/direcao-de-arte-pokedex.md`. Mapa técnico desta etapa (APIs, estado, ações, textos, contratos, CSS, showcase): `../notas-hub/etapa-3-mapa.md`. Registros: `../notas-hub/etapa-1-ledger.md`, `../notas-hub/etapa-2-ledger.md`. Protótipo: `../referencias/prototipo-pokemon-beyond-hub/` (`SCREENS.party`, `SCREENS.mon`, `choose()`; CSS `.party`, `.mon`, `.hp`, `.choice`, `.sp*`, `.moves`).

## Global Constraints

- Motor intocado: `api/**`, `vercel.json`, `wrangler.jsonc`, `src/player-api/**`, `src/showcase/**`, `src/navigation/**`, `.ts` não-teste existentes de `src/features/**` (inclui `useOwnedPokemonCollection.ts`, `ownedPokemonView.ts`, `collectionFilters.ts`, `collectionOrganizerRules.ts`, `collectionSession.ts`, `usePlayerPortalMoveChoices.ts`, `pokemonVisualPreference.ts`, `teamProfileView.ts`), lógica do `GenerationsPokemonViewer`, `src/visual-assets/*.ts`. App.tsx: nenhuma mudança.
- Arquivos e exports iguais: `OwnedPokemonCollectionPage.tsx` (reexport) + `OwnedPokemonCollectionPageReal.tsx`, `OwnedPokemonDetailPage.tsx` + `OwnedPokemonDetailPageReal.tsx`, `src/features/team/TeamPage.tsx` (recebe `playerPortalSession` como hoje).
- Contratos (mapa §2): `OwnedPokemonDetailPageReal.tsx` contém `className="owned-detail-stage-actions"` e `<HubMenuTrigger />` (Ruling 1); `owned-pokemon-detail-menu.css` continua existindo com `.owned-detail-stage-actions { display: flex }`; nenhum marcador proibido; `TeamPage.tsx` sem `rememberTeamDraftOrder`/`editingSlot`/`team-picker`; Box sem 'EDITAR TIME'; anterior/próximo da ficha dentro de `.owned-pokemon-side-nav` (App troca o histórico por replace); cartões `href="/pokemon/{instanceId}"`; link `/team`; `?species=` e `?focus=moves` funcionam como hoje; `hubParent` do histórico decide o voltar da ficha.
- Regras iguais: `blocksLastTeamMemberBoxMove` (time não fica vazio), troca automática com slot ocupado, desfazer reenvia a posição anterior, resolver golpe com `expectedPokemonRevision`, mesmos textos de sucesso/erro/estado (mapa §1).
- 2D/3D sempre disponível na ficha (pedido do dono): 2D = sprite de pixel (`pixel-animated`, `pixel` com movimento reduzido) respeitando forma (`formSlug`/`speciesSlug` via `OwnedPokemonImage`), 3D = viewer do repo, preferência Owned (`readOwnedPokemonVisualPreference`/`remember…`).
- Visual: DA §3–§9 + linguagem aprovada nas etapas 1–2 (cartões 3px ink, sombra dura creme, cursor vermelho, placas curtas em Press Start + frase no Rotom, nada abaixo de 9px, toque ≥ 44px, sem degradê/desfoque dentro da tela). Nada de modal de página: menus de escolha são diálogos do console (`data-console-dialog`).
- CSS em testes via `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })` + `test.css.include` só com o que o teste lê; sem `node:fs`/`process`.
- Scripts só via `corepack pnpm@11.23.0 <script>`. Validação de cada tarefa: `check`, `typecheck`, `test:run`, `check:menu-layout`, `exec vite build` verdes.
- Sem push, sem lockfile, sem baixar nada, não ler `.env*`.

## Review Focus

1. O último Pokémon do Time nunca vai sozinho para um slot vazio da Box (pela Box, pela ficha ou pelo Time), e a mensagem é a mesma de hoje. → testes em Task 2 e Task 4.
2. Voltar da ficha para a Box devolve a mesma rolagem, aba (Time/Box N), filtros e o cursor no Pokémon aberto; ◀▶ na ficha anda pela ordem da coleção sem empilhar histórico. → Task 2/3.
3. Resolver golpe pendente: escolher o golpe a substituir, confirmar, "não aprender", B cancela sem enviar nada; dois toques não enviam duas vezes. → Task 3.
4. Pokémon de forma alternativa (catálogo não resolvido, `REGISTRO INDISPONÍVEL`, `dex null`) não quebra nenhuma tela nem o palco. → Tasks 2–4.
5. Digitar na busca da Box não move o cursor nem dispara atalhos. → Task 2.

---

### Task 1: Peças compartilhadas (menu de escolha, memória de tela, palco parametrizado)

**Files:**
- Create: `src/console/ChooseMenu.tsx` (+ estilos em `src/console/screens/states.css`), `src/console/screenMemory.ts`
- Modify: `src/console/screens/pokedex/SpeciesStage.tsx` (parametrizar), `src/console/screens/pokedex/pokedexScreenScroll.ts` (passar a usar `screenMemory`, mesma API exportada)
- Test: `src/console/chooseMenu.test.ts`, `src/console/screenMemory.test.ts`, contrato do palco

**Interfaces (Produces):**
```ts
// ChooseMenu.tsx — o "choose()" do protótipo: caixa dupla no canto, ▶ na opção do cursor
export function ChooseMenu(props: { title?: string; options: readonly { id: string; label: string; disabled?: boolean; hint?: string }[]; onPick(id: string): void; onCancel(): void }): JSX.Element;
// diálogo do console (data-console-dialog), cursor entra na 1ª opção habilitada, B = onCancel, só a 1ª escolha vale; desabilitada = aria-disabled + som de erro + LCD com hint
export function chooseInitialIndex(options: readonly { disabled?: boolean }[]): number; // -1 se todas desabilitadas
// screenMemory.ts — memória de rolagem + item por tela
export function rememberScreenScroll(screen: string, top: number): void;
export function readScreenScroll(screen: string): number;
export function rememberScreenItem(screen: string, id: string | null): void;
export function readScreenItem(screen: string): string | null;
```
`SpeciesStage` ganha props opcionais com padrão igual ao comportamento de hoje (Pokédex não muda): `navClass` (padrão `pokedex-species-side-nav`), `prevHref`/`nextHref` (padrão `/pokedex/NNN`), `renderSprite` (padrão `SpeciesPokemonImage`), `labels` (textos de acessibilidade). Os testes e contratos da Pokédex continuam verdes sem mudança.

- [ ] Step 1: testes que falham — `chooseInitialIndex([{disabled:true},{},{}])` = 1, `([{disabled:true}])` = -1; `screenMemory` por chave independente (`rememberScreenScroll('box', 900)` não afeta `'pokedex'`; negativo → 0; item null); contrato: `SpeciesStage.tsx` contém `navClass`, padrão `'pokedex-species-side-nav'`; `pokedexScreenScroll.ts` importa `screenMemory`.
- [ ] Step 2–4: RED → implementar → GREEN; validação completa; no navegador a ficha da Pokédex se comporta igual (◀▶, ▲, A).
- [ ] Step 5: commit `feat(console): menu de escolha, memória de tela e palco parametrizado`.

### Task 2: Box como tela do console

**Files:**
- Modify (marcação; motor e export iguais): `src/features/collection/OwnedPokemonCollectionPageReal.tsx`
- Create: `src/console/screens/collection/` (`BoxFilters.tsx`, `boxView.ts` puras, `box-screen.css`)
- Delete: `owned-pokemon-collection.css`, `owned-pokemon-filters.css`, `owned-pokemon-collection-v2.css`, `owned-pokemon-context-filter.css`, `owned-pokemon-collection-dex-scale.css` + imports em `main.tsx`; regras `.owned-pokemon-page-v2*` de `src/styles/player-portal-uat-polish.css` (atualizar `pokedexSpeciesContract.test.ts`, que exige essa string — trocar pela verificação de que nenhuma regra `.owned-` sobrou)
- Test: `src/console/screens/collection/boxView.test.ts`, `boxContract.test.ts`

**Interfaces:** Consumes Task 1 (`ChooseMenu`, `screenMemory`), etapa 2 (`CardArt` — mas para formas usar `OwnedPokemonImage assetRole="pixel"` com `formSlug`/`speciesSlug`; morph `screenTransition`/`shrinkTo`; `subview`; `minis`). Produces:
```ts
// boxView.ts
export function boxCardLcd(p: { nickname: string; species: string; level: number; box: string; teamSlot: number | null; shiny: boolean; catalogResolved: boolean }): { title: string; text: string };
export function boxCardAria(...mesmo input + sex): string; // mesmo texto de hoje: "Abrir {nick}, {species}, nível {n}, {sexo}"
export function moveOutcomeMessage(input: { nick: string; occupant: string | null; target: { kind: 'TEAM'|'BOX'; boxNo: number | null; slotNo: number } }): string; // "X e Y trocaram de posição." / "X foi movido para Time · slot N." / "X foi movido para Box B · slot N."
export function boxTabs(boxes: readonly number[]): string[]; // ['TIME', 'BOX 1', 'BOX 2', …] (sempre ao menos BOX 1)
```
Layout: barra "BOX"; abas TIME / BOX 1 / BOX 2… (◀▶ trocam a aba quando o cursor está na linha de abas — `data-cursor-adjust`); aba TIME = 6 slots no material do protótipo `.mon` (sprite, nome, Nv, barra de HP); aba BOX N = grade 6×5 de 30 slots (vazio = "+"); modo TODOS (lista filtrada) como sub-tela/aba "TODOS" com busca (`type="search"`, fora do cursor, 16px) e FILTROS (sub-tela: LOCAL, SHINY, ORDENAR, LIMPAR) como na Pokédex; contexto `?species=` = faixa "VINDO DA POKÉDEX" + VER TODA A COLEÇÃO. A num Pokémon abre `ChooseMenu` RESUMO / MOVER / CANCELAR (RESUMO = cartão cresce até a ficha; MOVER = modo mover: barra "MOVER PARA ONDE?", o Pokémon marcado em amarelo `.mon.moving` do protótipo, cursor escolhe o slot destino no Time ou em qualquer Box, A move/troca, B cancela); regra do último membro (Review Focus 1) com a mesma mensagem; DESFAZER aparece depois de mover (mesmo texto/fluxo). Estados (sincronizando/indisponível/sem sessão) com Rotom e as mesmas frases. Memória (Review Focus 2): aba, rolagem de `#console-screen` e Pokémon aberto via `screenMemory('box')`; filtros continuam em `rememberCollectionFilters`. `minis.left = "{n} POKÉ"`.
- [ ] Step 1: testes (`moveOutcomeMessage` nos três casos; `boxCardAria` igual ao texto atual; `boxTabs([])` = ['TIME','BOX 1']; desconhecido de catálogo → LCD "REGISTRO INDISPONÍVEL" sem quebrar; contrato: página contém `useOwnedPokemonCollection`, `blocksLastTeamMemberBoxMove`, `movePlayerPortalPokemon`, `type="search"`, `href="/team"`, não contém `EDITAR TIME`, `window.scrollY`, `<dialog`, nem os CSS apagados).
- [ ] Step 2–4: RED → implementar → GREEN; validação; navegador com `?showcase=advanced`: mover Time↔Box, trocar, Box vazia (BOX 4), último membro bloqueado (mover 5 do Time para slots vazios antes), desfazer, filtros, busca, voltar da ficha no mesmo lugar.
- [ ] Step 5: commit `feat(box): Box como tela do console`.

### Task 3: Ficha do Pokémon do jogador

**Files:**
- Modify: `src/features/collection/OwnedPokemonDetailPageReal.tsx` (marcação; motor e export iguais), `src/features/collection/owned-pokemon-detail-menu.css` (reduzido a `.owned-detail-stage-actions { display: flex; … }` do console)
- Create: `src/console/screens/collection/ownedDetailView.ts`, `owned-detail.css`
- Delete: `owned-pokemon-detail.css`, `owned-pokemon-detail-review-polish.css` (+ import em `main.tsx`)
- Test: `ownedDetailView.test.ts`, `ownedDetailContract.test.ts`

**Interfaces:** Consumes Task 1 (`SpeciesStage` parametrizado com `navClass="owned-pokemon-side-nav"`, hrefs `/pokemon/{id}`, `renderSprite` com `OwnedPokemonImage` + forma; `ChooseMenu`), etapa 2 (2D/3D, `pageTurnDecision`, `turnPage`, shrink). Produces:
```ts
// ownedDetailView.ts
export function neighbourInstance(ids: readonly string[], current: string, step: -1 | 1): string | null; // ordem da coleção, sem volta ao começo
export function moveChoiceOptions(choice: { moveDisplayName: string; currentMoves: readonly { slotNo: number; displayName: string }[] }): { id: string; label: string }[]; // os 4 golpes ("SUBSTITUIR Golpe X") + "NÃO APRENDER"
export function detailTabs(): readonly ['RESUMO', 'GOLPES', 'DADOS'];
```
Layout (protótipo `SCREENS.mon` + palco da etapa 2): barra "RESUMO"/"GOLPES"/"DADOS" (aba atual); palco com sprite de pixel da forma certa, 2D/3D, ◀▶ = Pokémon anterior/próximo da coleção dentro de `<nav class="owned-pokemon-side-nav">`, ▲ 2D/3D, ▼ dados, A vira; abas como botões `data-cursor` (Resumo: nome/apelido, Nv, HP com barra, tipos, sexo, natureza, habilidade, condições; Golpes: grade 2 colunas `.moves` com tipo/categoria/PP; Dados: IVs, XP, local Time/Box). Golpe pendente (`?focus=moves` abre GOLPES): faixa "NOVO GOLPE: X" → A abre `ChooseMenu` com `moveChoiceOptions`; escolher um slot → `ConfirmBox` "Esquecer Y e aprender X?" → `resolve({choiceId, replaceSlotNo, expectedPokemonRevision})` + `collection.refresh()`; "NÃO APRENDER" → confirm → `replaceSlotNo: null`; trava contra envio duplo; mesmas mensagens de erro/bloqueado/stale (mapa §1.2). O bloco `<div className="owned-detail-stage-actions"><HubMenuTrigger /></div>` existe na marcação (Ruling 1). Voltar (B) pelo link `data-nav-mode="up"` para o `returnHref` de hoje (hubParent), com encolher do cartão. Estados com Rotom e as mesmas frases (incl. "Pokémon não encontrado na sua coleção.").
- [ ] Step 1: testes (`neighbourInstance` nas pontas; `moveChoiceOptions` tem 4 + NÃO APRENDER; contrato: `owned-pokemon-side-nav`, `owned-detail-stage-actions`, `<HubMenuTrigger />`, `usePlayerPortalMoveChoices`, `expectedPokemonRevision`, `rememberOwnedPokemonVisualPreference`, `formSlug`; sem `readTeamDraftOrder` nem marcadores proibidos; `check:menu-layout` verde).
- [ ] Step 2–4: RED → implementar → GREEN; validação; navegador: Charizard `…001006?showcase=advanced&focus=moves` e Pikachu `…001025?focus=moves` (substituir e não aprender), ◀▶, 2D/3D, voltar à Box e ao Time no lugar certo, id inválido `…009999`.
- [ ] Step 5: commit `feat(box): ficha do Pokémon como tela do console`.

### Task 4: Time como tela do console

**Files:**
- Modify: `src/features/team/TeamPage.tsx` (marcação; mesmas chamadas)
- Create: `src/console/screens/team/teamView.ts`, `team-screen.css`
- Delete: `src/features/team/team-page.css`
- Test: `teamView.test.ts`, `teamContract.test.ts`

**Interfaces:** Consumes Task 1 (`ChooseMenu`), `movePlayerPortalPokemon`, `blocksLastTeamMemberBoxMove`, `firstFreeBoxTarget` (função local hoje — mover para `teamView.ts` com a MESMA lógica e teste). Produces:
```ts
export function firstFreeBoxTarget(pokemon: readonly OwnedPokemonView[]): { placementKind: 'BOX'; boxNo: number; slotNo: number }; // mesma regra da TeamPage atual
export function hpTone(current: number | null, max: number | null): 'ok' | 'warn' | 'low' | 'none'; // >50% / >20% / resto, como o protótipo
```
Layout (protótipo `SCREENS.party`): lista de 6 linhas `.mon` (sprite de pixel, apelido, espécie, Nv, barra de HP colorida, HP x/y; slot vazio = "VAZIO"); A numa linha → `ChooseMenu` RESUMO / MOVER / ENVIAR À BOX / CANCELAR (vazio: TRAZER DA BOX / CANCELAR); MOVER = "MOVER PARA ONDE?" e A no outro slot troca; ENVIAR À BOX usa `firstFreeBoxTarget` e respeita o último membro (opção desabilitada com o motivo no LCD); TRAZER DA BOX abre a lista do armazenamento (com busca como hoje) e A traz para o slot; link "ABRIR A BOX" (`href="/pokemon"`). Estados como hoje. `minis.left = "TIME {n}/6"`. Sem `editingSlot`, `rememberTeamDraftOrder`, `team-picker`.
- [ ] Step 1: testes (`firstFreeBoxTarget` igual à atual em casos: box 1 cheia → box 2; nenhum → box 1 slot 1; `hpTone`; contrato do Time).
- [ ] Step 2–4: RED → implementar → GREEN; validação; navegador: trocar membros, enviar à Box, trazer da Box para slot vazio, último membro bloqueado, abrir resumo e voltar.
- [ ] Step 5: commit `feat(team): Time como tela do console`.

### Task 5: Portão de qualidade da etapa 3

- [ ] Capturar com `?showcase=advanced` em 1440×900, 390×844, 360×640, 320×568, 844×390 (+ Sombra/Champion): Box aba TIME, BOX 1, BOX 4 vazia, TODOS com busca e filtro, sub-tela de filtros, menu de escolha, modo mover, último membro bloqueado, desfazer, contexto `?species=25`; ficha RESUMO/GOLPES/DADOS, 2D, costas, 3D OFF, golpe pendente (menu + confirmação), id inválido; Time normal, menu, mover, slot vazio + trazer da Box. Prints em `../prints/hub-etapa-3/`.
- [ ] `visual-review` com os três críticos (computador e celular), nota ≥ 9/10; `responsive-audit`/`motion-review` incluídos; revisão de código do conjunto; rodadas de correção até passar.

# Etapa 2 — Pokédex: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O índice `/pokedex` e a ficha `/pokedex/:dex` viram telas da Pokédex portátil (grade com cursor, busca, filtros como sub-tela, ficha com palco 2D/3D e dados), com os sprites de pixel do protótipo — mesmo conteúdo, mesmas regras, mesmo motor.

**Architecture:** Os arquivos `PokedexIndexPage.tsx` e `PokedexSpeciesPage.tsx` mantêm caminho e export (o preload e os testes dependem) e trocam só a marcação/estado visual; toda chamada de motor continua igual. Ajudantes de tela novos ficam em `src/console/screens/pokedex/`. A casca ganha dois recursos pequenos (contadores do LCD e ajuste ▲▼ no item com cursor). O registro visual ganha os papéis de sprite de pixel (spec 4.3).

**Tech Stack:** React 19, TypeScript strict, Vite 8, Vitest 4 (node), Biome, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md` + `docs/direcao-de-arte-pokedex.md`. Mapa técnico desta etapa: `../notas-hub/etapa-2-mapa.md` (arquivos, linhas, APIs, contratos). Registro da etapa 1 (rulings): `../notas-hub/etapa-1-ledger.md`. Protótipo: `../referencias/prototipo-pokemon-beyond-hub/` (`SCREENS.dex`, `SCREENS.species`, `.dex-grid`, `.sp*` em styles.css).

## Global Constraints

- Motor intocado: `api/**`, `vercel.json`, `wrangler.jsonc`, `src/player-api/**`, `src/showcase/**`, `src/navigation/**`, `.ts` não-teste já existentes em `src/features/**` (inclui `usePlayerPortalPokedex.ts`, `nationalDexRuntime.ts`, `pokedexIndexSession.ts`, `pokedexShinyFilter.ts`, `pokedexTypeFilter.ts`, `pokedexIndexVisual.ts`, `pokedexSpeciesRuntime.ts`, `pokemonVisualPreference.ts`), `GenerationsPokemonViewer.tsx` (só a moldura externa pode mudar), `src/visual-assets/*.ts` exceto a adição da Task 1. App.tsx: nenhuma mudança nesta etapa.
- Rotas, URLs e exports iguais: `PokedexIndexPage` (sem props) e `PokedexSpeciesPage({ dex })`, nos mesmos arquivos.
- Contratos: o código das duas páginas, somado, contém `usePlayerPortalPokedex` e `shinySeenCount` e não contém `speciesPlayerStatePreview` nem `researchLevel`; anterior/próximo da ficha dentro de um elemento `.pokedex-species-side-nav` (App.tsx troca o histórico por replace por causa dessa classe); links de card `href="/pokedex/NNN"` (3 dígitos); link "meus Pokémon" `href="/pokemon?species=DEX"`.
- Conteúdo igual: mesmos textos de estado (sem sessão, indisponível, vazio), mesmos filtros (região, descoberta, shiny, tipo), mesma regra de desconhecido ("???" e "?", nunca revelar silhueta nem nome), mesmas linhas de registro do jogador, mesma árvore evolutiva com condições.
- Visual: DA §3–§9. Nada de modal de página: filtros são uma sub-tela do console. Cursor = foco real (`data-cursor`), listas com `data-cursor-cols`, B por `data-console-back` quando a tela tem um voltar próprio.
- 2D/3D sempre disponível (pedido do dono): seletor na ficha (▲▼ e toque) + preferência das Opções; 3D só na ficha, um contexto WebGL por vez, sem 3D em grade; shiny sempre 2D (motor diz unsupported).
- CSS em testes via `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })` + `test.css.include`; TSX `?raw` normal; sem `node:fs`/`process`.
- Scripts só via `corepack pnpm@11.23.0 <script>`. Validação de cada tarefa: `check`, `typecheck`, `test:run`, `check:menu-layout`, `exec vite build` verdes.
- Sem push, sem lockfile, sem baixar nada, não ler `.env*`.

## Review Focus

1. Voltar da ficha para o índice devolve a lista no mesmo lugar (rolagem de `#console-screen`, filtros e busca), inclusive depois de ◀▶ entre espécies. → teste em Task 3.
2. Digitar na busca não move o cursor nem dispara atalhos; Escape sai do campo; Enter não envia nada estranho. → teste de contrato em Task 3 (campo `type="search"` fora de `data-cursor`, depende do keyGuard da etapa 1) + conferência no navegador.
3. Espécie desconhecida nunca mostra nome, silhueta, tipos ou sprite (nem pelo LCD, nem pelo `aria-label`). → teste em Task 3 e Task 4.
4. Sem WebGL/sem manifest 3D, ou shiny: o 3D aparece como indisponível e a ficha continua usável em 2D, sem travar o cursor. → conferência em Task 4.
5. Sprite animado inexistente (dex > 649, forma rara, rede fora) cai para o sprite parado e depois para a arte oficial, nunca deixa o palco vazio. → teste em Task 1.

---

### Task 1: Sprites de pixel no registro visual

**Files:**
- Modify: `src/visual-assets/pokemonVisualRegistry.ts`, `src/visual-assets/PokemonAssetImage.tsx` (aceitar os papéis novos; alfa-normalização NÃO se aplica a pixel; `image-rendering: pixelated` via classe)
- Modify: `src/visual-assets/pokemon-asset-image.css`
- Test: `src/visual-assets/pokemonPixelSprites.test.ts`

**Interfaces (Produces):**
```ts
export type PokemonImageRole = 'official-artwork' | 'home-artwork' | 'icon' | 'portrait' | 'pixel' | 'pixel-animated';
export type PokemonFacing = 'front' | 'back';
// nova assinatura (6º parâmetro opcional, retrocompatível):
export function getPokemonImageSources(dex: number, assetRole: PokemonImageRole, variant?: PokemonVisualVariant, formSlug?: string, speciesSlug?: string, facing?: PokemonFacing): PokemonVisualImageSource[];
```
URLs (raiz `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon`):
- `pixel` frente: `/{dex}.png` · shiny `/shiny/{dex}.png` · costas `/back/{dex}.png` · costas shiny `/back/shiny/{dex}.png`
- `pixel-animated` (só dex ≤ 649): `/versions/generation-v/black-white/animated/{dex}.gif`, shiny `/animated/shiny/{dex}.gif`, costas `/animated/back/{dex}.gif`, costas shiny `/animated/back/shiny/{dex}.gif`
- Cadeia: `pixel-animated` → [animado (se ≤649), pixel parado, oficial]; `pixel` → [pixel parado, oficial]. Costas sem arquivo caem na frente. Forma não-padrão continua [] como os outros papéis.
- `PokemonAssetImage` também recebe a prop opcional `facing?: PokemonFacing` (repassada).

- [ ] **Step 1: Teste que falha**
```ts
const s = (d: number, r: PokemonImageRole, v: 'regular'|'shiny' = 'regular', f: PokemonFacing = 'front') => getPokemonImageSources(d, r, v, undefined, undefined, f).map(x => x.src.replace(ROOT, ''));
expect(s(25, 'pixel-animated')).toEqual(['/versions/generation-v/black-white/animated/25.gif', '/25.png', '/other/official-artwork/25.png']);
expect(s(650, 'pixel-animated')).toEqual(['/650.png', '/other/official-artwork/650.png']);           // Review Focus 5
expect(s(25, 'pixel-animated', 'shiny', 'back')[0]).toBe('/versions/generation-v/black-white/animated/back/shiny/25.gif');
expect(s(25, 'pixel', 'shiny')).toEqual(['/shiny/25.png', '/other/official-artwork/shiny/25.png']);
expect(s(25, 'pixel', 'regular', 'back')).toEqual(['/back/25.png', '/25.png', '/other/official-artwork/25.png']);
expect(getPokemonImageSources(25, 'pixel', 'regular', 'pikachu-cosplay', 'pikachu')).toEqual([]);
// e os testes antigos do registro continuam passando (papéis antigos inalterados)
```
(`ROOT` = a raiz acima, definida no teste.)
- [ ] **Step 2:** `corepack pnpm@11.23.0 exec vitest run src/visual-assets` → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** → PASS; validação completa.
- [ ] **Step 5:** commit `feat(visual): sprites de pixel animados e parados no registro visual`.

### Task 2: Casca — contadores do LCD e ajuste ▲▼

**Files:**
- Modify: `src/console/ConsoleContext.tsx`, `src/console/ConsoleShell.tsx`, `src/console/useConsoleInput.ts` (ou onde o `data-cursor-adjust` é tratado)
- Test: `src/console/consoleChromeMinis.test.ts`

**Interfaces (Produces):**
```ts
export type ConsoleChrome = { title: string; hints?: ReactNode; lcd?: { title: string; text: string }; green?: string; minis?: { left?: string; right?: string } };
// minis.left/right substituem '---/386' e 'Nv--' enquanto a tela está montada; sem valor = placeholder atual.
// data-cursor-adjust="x" (padrão, comportamento atual: ◀▶ viram ArrowLeft/ArrowRight no item)
// data-cursor-adjust="xy": também ▲▼ viram ArrowUp/ArrowDown sintéticos no item (o cursor não se move).
export function adjustAxisFor(el: { getAttribute(n: string): string | null }, action: 'up'|'down'|'left'|'right'): 'synthetic' | 'move'; // função pura usada pelo handler
```
- [ ] **Step 1: Teste que falha** — `adjustAxisFor` (x: left/right → synthetic, up/down → move; xy: todos → synthetic; sem atributo → move); contrato: `ConsoleShell.tsx` não contém mais o texto fixo `---/386` fora do valor padrão (lê `minis`), e contém `minis`.
- [ ] **Step 2–4:** RED → implementar → GREEN; validação completa.
- [ ] **Step 5:** commit `feat(console): contadores do LCD por tela e ajuste ▲▼ no item`.

### Task 3: Índice da Pokédex como tela do console

**Files:**
- Modify (reescrever a marcação, manter motor e export): `src/features/pokedex/PokedexIndexPage.tsx`
- Create: `src/console/screens/pokedex/PokedexFilters.tsx` (sub-tela de filtros), `src/console/screens/pokedex/pokedexScreenScroll.ts` (memória de rolagem da tela, só de view), `src/console/screens/pokedex/pokedexIndexView.ts` (funções puras de rótulo/LCD), `src/console/screens/pokedex/pokedex-index.css`
- Delete: `src/features/pokedex/pokedex-index.css` **somente depois** da Task 4 também parar de importá-lo (a ficha usa classes dele) — nesta tarefa a página deixa de importá-lo; a remoção física fica na Task 4. Delete já: `pokedex-index-discovery.css`, `pokedex-progress-readout.css` e seus imports em `main.tsx`.
- Test: `src/console/screens/pokedex/pokedexIndexView.test.ts`, `src/console/screens/pokedex/pokedexScreenScroll.test.ts`, `src/console/screens/pokedex/pokedexIndexContract.test.ts`

**Interfaces:**
- Consumes: Task 1 (`SpeciesPokemonImage assetRole="pixel"` nos cards), Task 2 (`minis`), etapa 1 (`useConsoleChrome`, `consoleHints`, `useConsoleRoute`, `RotomDialog`, convenções de cursor).
- Produces:
```ts
// pokedexIndexView.ts
export function cardLcd(input: { dex: number; name: string; discovery: 'unknown'|'seen'|'caught'; seenCount: string; caughtCount: string; shiny: boolean }): { title: string; text: string };
// unknown → { title: 'Nº 025 ???', text: 'Ainda não encontrado.' }  (nunca o nome)
// seen → { title: 'Nº 025 PIKACHU', text: '3 avistamentos · nenhuma captura' }; caught → '… · 1 captura'; shiny acrescenta ' · ✦ shiny'
export function cardAriaLabel(...mesmo input): string; // mesmo texto atual: "Abrir registro de {name}, número {n}[, shiny registrado]" / "Abrir registro desconhecido número {n}"
// pokedexScreenScroll.ts
export function rememberPokedexScreenScroll(top: number): void;
export function readPokedexScreenScroll(): number; // 0 se nunca gravado; valores negativos → 0
```
Layout (DA §5 + protótipo `SCREENS.dex`): barra "POKÉDEX"; topo com a busca (`<input type="search">`, rótulo "BUSCAR", placeholder "Nome ou número", **sem** `data-cursor`; foco por toque/clique ou pela linha "BUSCAR" com `data-cursor` que foca o campo), botão "FILTROS (n)" e o par NORMAL/SHINY (`data-cursor`, `aria-pressed`); chips dos filtros ativos (`data-cursor`, mesmo `aria-label` atual); grade `data-cursor-cols` (computador 6, celular em pé 4, deitado 6 — pela grade CSS real), cada card `<a href="/pokedex/NNN" data-cursor data-lcd>` com nº, sprite de pixel (desconhecido = "?" sem imagem; shiny bloqueado = "✦?"), nome ou "???", rótulo CAPTURADO/AVISTADO/DESCONHECIDO pelo estilo (borda ink = capturado, creme-2 = desconhecido, como o protótipo). LCD do card pelo `cardLcd`; `minis.left = "{vistos}/386"`. Filtros: botão FILTROS abre a sub-tela `PokedexFilters` dentro da mesma tela (sem `dialog` de página): linhas REGIÃO, DESCOBERTA, SHINY, TIPO com ◀ valor ▶ (`data-cursor-adjust="x"`, como Opções), LIMPAR e VER REGISTROS; B volta à grade (`data-console-back`); as mesmas regras de `chooseDiscovery`/`chooseType`/`clearFilters` e as mesmas mensagens ("Histórico shiny ainda não está disponível nesta versão do Hub.", "Não foi possível aplicar este tipo agora."). Estados (sem sessão, indisponível, catálogo falhou, carregando, vazio): mesmas frases ditas pelo Rotom (`RotomDialog`), carregando = grade de 12 cartões-esqueleto. Rolagem (Review Focus 1 / Ruling 6): gravar `#console-screen.scrollTop` em `rememberPokedexScreenScroll` num listener de `scroll` (throttle por rAF) e restaurar quando `useConsoleRoute()` virar `/pokedex` e o catálogo estiver pronto; o `rememberPokedexIndexScroll` do motor continua sendo chamado pelo App (não mexer), mas a tela usa a memória própria. Filtros/busca continuam em `rememberPokedexIndexFilters`.

- [ ] **Step 1: Testes que falham**
```ts
expect(cardLcd({ dex: 25, name: 'Pikachu', discovery: 'unknown', seenCount: '0', caughtCount: '0', shiny: false })).toEqual({ title: 'Nº 025 ???', text: 'Ainda não encontrado.' });
expect(JSON.stringify(cardLcd({ dex: 25, name: 'Pikachu', discovery: 'unknown', seenCount: '0', caughtCount: '0', shiny: false }))).not.toContain('Pikachu'); // Review Focus 3
expect(cardLcd({ dex: 25, name: 'Pikachu', discovery: 'caught', seenCount: '3', caughtCount: '1', shiny: true }).text).toBe('3 avistamentos · 1 captura · ✦ shiny');
expect(cardAriaLabel({ dex: 7, name: '', discovery: 'unknown', seenCount: '0', caughtCount: '0', shiny: false })).toBe('Abrir registro desconhecido número 7');
rememberPokedexScreenScroll(840); expect(readPokedexScreenScroll()).toBe(840); rememberPokedexScreenScroll(-5); expect(readPokedexScreenScroll()).toBe(0);
// contrato (?raw): a página contém 'usePlayerPortalPokedex', 'useConsoleRoute', 'rememberPokedexScreenScroll', 'type="search"', 'href={`/pokedex/'; não contém '<dialog', "aria-modal", 'pokedex-index.css', 'window.scrollTo', 'window.scrollY'
```
- [ ] **Step 2–4:** RED → implementar → GREEN; validação completa; no navegador (`corepack pnpm@11.23.0 dev --port 5174 --strictPort`, `/pokedex?showcase=advanced`): setas andam na grade, digitar na busca filtra sem mexer no cursor, FILTROS abre a sub-tela e B volta, abrir um card e voltar com B devolve a mesma rolagem.
- [ ] **Step 5:** commit `feat(pokedex): índice como tela do console`.

### Task 4: Ficha da espécie como tela do console

**Files:**
- Modify (marcação; motor e export iguais): `src/features/pokedex/PokedexSpeciesPage.tsx`
- Create: `src/console/screens/pokedex/SpeciesStage.tsx` (palco 2D/3D + seletor), `src/console/screens/pokedex/speciesView.ts` (funções puras), `src/console/screens/pokedex/pokedex-species.css`
- Modify (moldura externa apenas): `src/features/asset-lab/generations-viewer.css` se o palco precisar
- Delete: `src/features/pokedex/pokedex-index.css`, `pokedex-species.css`, `pokedex-species-review-polish.css`, `pokemon-asset-integration.css`, os órfãos `pokedex-species-polish.css` e `pokedex-species-research.css`, os imports correspondentes em `main.tsx`; remover de `src/pokedex-qa-fixes.css` e de `src/styles/player-portal-uat-polish.css` **só** as regras `.pokedex-*`/`.dex-page` (as regras `.hub-menu-trigger*` ficam).
- Test: `src/console/screens/pokedex/speciesView.test.ts`, `src/console/screens/pokedex/pokedexSpeciesContract.test.ts`

**Interfaces:**
- Consumes: Task 1 (`assetRole="pixel-animated"`, `facing`), Task 2 (`minis`, `data-cursor-adjust="xy"`), motor da ficha (ver mapa §2).
- Produces:
```ts
// speciesView.ts
export function neighbourDex(dex: number, step: -1 | 1): number | null; // sem volta ao começo: 1−1 → null, 386+1 → null (comportamento atual do Hub)
export function speciesLcd(input: { dex: number; name: string; discovery: 'unknown'|'seen'|'caught'; types: string[] }): { title: string; text: string }; // unknown nunca mostra nome/tipos
export function stageKeyAction(key: 'ArrowLeft'|'ArrowRight'|'ArrowUp'|'ArrowDown'): 'prev' | 'next' | 'toggle-view'; // ◀ prev, ▶ next, ▲▼ alterna 2D/3D
```
Layout (protótipo `SCREENS.species`): barra "Nº NNN"; computador: palco à esquerda (44%) com céu/chão do protótipo, sprite animado de pixel (2D) ou o `GenerationsPokemonViewer` (3D), seletor vertical 2D/3D, sombra no chão; à direita nome, tipos (`TypeBadge`), "altura · peso", estado do jogador (CAPTURADO/AVISTADO, contagens) e o restante dos dados em seções roláveis (registro com datas, habitat, formas, linha evolutiva com cards `href="/pokedex/NNN"` + condições, variante shiny, link "MEUS POKÉMON DESTA ESPÉCIE" → `/pokemon?species=DEX`); celular: palco em cima (62% da largura, centrado) e dados embaixo. O palco é um item `data-cursor data-cursor-adjust="xy"` que começa com o cursor: ◀▶ clicam os links anterior/próximo dentro de `<nav class="pokedex-species-side-nav">` (que também aparecem como setas tocáveis nas bordas do palco); ▲▼ alternam 2D/3D (`chooseVisualMode` + preferência); A no 2D vira o sprite (costas) e no 3D mostra a dica "ARRASTE PARA GIRAR" (sem API de giro no viewer). NORMAL/✦ SHINY como par de botões `data-cursor`; shiny bloqueado igual hoje. Estados do 3D (preparando, indisponível, falhou + TENTAR NOVAMENTE + VER 2D) dentro do palco, mesmas frases. Desconhecido: palco com "?" e dados mínimos atuais ("Registro não identificado", REGISTRO DE JORNADA "Ainda não encontrado"). `minis.left = "Nº NNN"`. Estados de sessão pelo Rotom com as mesmas frases. Dicas: "◀▶ espécie  ▲▼ 2D/3D  A girar  B voltar".

- [ ] **Step 1: Testes que falham**
```ts
expect(neighbourDex(1, -1)).toBeNull(); expect(neighbourDex(386, 1)).toBeNull(); expect(neighbourDex(25, 1)).toBe(26);
expect(stageKeyAction('ArrowUp')).toBe('toggle-view'); expect(stageKeyAction('ArrowLeft')).toBe('prev');
expect(JSON.stringify(speciesLcd({ dex: 150, name: 'Mewtwo', discovery: 'unknown', types: ['Psíquico'] }))).not.toMatch(/Mewtwo|Psíquico/); // Review Focus 3
// contrato (?raw): a página contém 'shinySeenCount', 'usePlayerPortalPokedex', 'pokedex-species-side-nav', 'GenerationsPokemonViewer', 'rememberPokedexVisualPreference', '/pokemon?species=', 'assetRole="pixel-animated"'; nenhum arquivo em src importa os CSS apagados (glob ?raw dos .tsx/.ts/.css/.html)
```
- [ ] **Step 2–4:** RED → implementar → GREEN; validação completa; no navegador: ◀▶ trocam de espécie sem empilhar histórico (B volta ao índice), ▲▼ alternam 2D/3D (sem manifest local o 3D aparece indisponível e VER 2D funciona — Review Focus 4), A vira o sprite, links da evolução abrem outra ficha, shiny só quando registrado.
- [ ] **Step 5:** commit `feat(pokedex): ficha da espécie como tela do console`.

### Task 5: Portão de qualidade da etapa 2

- [ ] Capturar com `?showcase=advanced` em 1440×900, 390×844, 360×640, 844×390: índice (topo, rolado, com filtro ativo, busca digitada, vazio), sub-tela de filtros, ficha capturada 2D, ficha 2D virada (costas), ficha com 3D indisponível, ficha desconhecida, ficha shiny, estado sem sessão (sem `?showcase`), skins Kanto/Sombra/Champion. Prints em `../prints/hub-etapa-2/`.
- [ ] `visual-review` com `art-direction-critic`, `interaction-motion-critic`, `a11y-perf-critic` (computador e celular), nota ≥ 9/10 em todos; abaixo disso, corrigir e reavaliar. `responsive-audit` e `motion-review` incluídos. O resto do site ainda antigo dentro da tela (Jornada, Box) não conta.
- [ ] Revisão de código do conjunto da etapa (todas as tarefas) e uma rodada de correção se houver achado Crítico/Importante.

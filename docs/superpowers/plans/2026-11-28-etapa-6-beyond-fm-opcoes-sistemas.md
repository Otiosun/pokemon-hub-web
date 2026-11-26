# Etapa 6 — Beyond FM, Opções, Ajuda e Sistemas: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Beyond FM deixa de ser o botão flutuante e vira a tela FM do console (sub-tela do MENU, atalho FM e ♪ na telinha verde) com o mesmo motor de áudio; Opções e Ajuda ganham o que faltava (FM, SELECT, botão de skin); e os quatro Sistemas (`/sistemas`, `/sistemas/profissoes`, `/sistemas/progressao`, `/sistemas/treinamentos`) viram telas do console com páginas viradas com ◀ ▶.

**Architecture:** `BeyondMusicPlayer.tsx` continua montado em `main.tsx`, fora do `<App/>` (a música sobrevive à troca de rota), mas passa a ser só o **controlador**: as mesmas chamadas ao motor, nenhuma marcação visível. Ele publica o estado numa **estação** (`src/console/fm/fmStation.ts`, um store externo lido com `useSyncExternalStore`) e registra nela os comandos. A tela FM (`src/console/screens/fm/FmScreen.tsx`) é desenhada dentro do MENU (spec 5.3a, sem rota) e lê a estação; a casca lê a mesma estação para a telinha verde e o LCD. Os Sistemas ficam em `src/features/systems/SystemsPage.tsx` (mesmo caminho e os mesmos 4 exports, porque `src/navigation/productRoutePreload.ts` e `App.tsx` importam dali), com o conteúdo copiado em `src/console/screens/systems/systemsContent.ts`, as funções puras em `systemsView.ts` e a lista → página no padrão da loja (cartão cresce até a página, B encolhe).

**Tech Stack:** React 19, TypeScript strict (`exactOptionalPropertyTypes`), Vite 8, Vitest 4 (node, sem DOM), Biome, CSS puro; Python/PIL local só para gerar miniaturas e quadros parados (como na etapa 5).

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md` (§4, §4.4, §5, §5.3a, §5.7, §5.8, §6 etapa 6) + `docs/direcao-de-arte-pokedex.md` (§5 "Beyond FM", §7, §10.3 e §10.5). Inventário: `../inventario-hub.md` §2.10 e §2.11. Padrão e peças: `docs/superpowers/plans/2026-11-27-etapa-5-champion-store.md` e o da etapa 4. Lições: `../notas-hub/etapa-4-ledger.md`, `../notas-hub/etapa-5-ledger.md` (rulings + menores), ruling 4 da etapa 1 (o botão flutuante só até esta etapa). Protótipo: `../referencias/prototipo-pokemon-beyond-hub/` (`SCREENS.radio`, `SCREENS.options`, CSS `.fm`, `.fm-cover`, `.fm-onair`, `.fm-eq`, `.fm-n`).

**O que a spec chama de "Sistemas":** as 4 rotas públicas de documentação do jogo, hoje `SystemsPage`/`ProfessionsPage`/`ProgressionPage`/`TrainingPage` com `systems.css` e as artes de `public/systems-doc/`: o índice (abertura + "Crie seu treinador" + 3 guias) e os guias Profissões (7 comuns + 3 premium), Progressão (treinador, nível, insígnias, Pokémon, evolução, XP + tabela) e Treinamentos (regra, recompensa, 7 tipos). Sem sessão, sem servidor, sem motor. A AJUDA já tem o atalho para eles.

## Global Constraints

- Motor intocado: `api/**`, `vercel.json` (a CSP `media-src 'self' blob: data: https://opengameart.org` fica), `wrangler.jsonc`, `src/player-api/**`, `src/showcase/**`, `src/navigation/**` (inclui `productRoutePreload.ts`, que importa `../features/systems/SystemsPage`), `src/visual-assets/*.ts` e todo `.ts` não-teste de `src/features/**` — em especial `beyondMusicEngine.ts`, `beyondFmPlaylistEngine.ts`, `beyondFmLibrary.ts`, `beyondFmMediaSession.ts`, `beyondFmShuffle.ts`, `beyondMusicSettings.ts` (mesma chave `pokemon-beyond:music:v1`), `musicExpandedOutline.ts` e `musicProgressDemo.ts` (os dois últimos ficam sem uso; saem na etapa 8, não aqui).
- Exceções desta etapa: `BeyondMusicPlayer.tsx` (a casca da spec 4.4) vira controlador; `beyond-music-player.css` é apagado; `SystemsPage.tsx` é reescrito e `systems.css` apagado (spec 5.6); `main.tsx` **não muda** (o controlador continua lá, depois de `<App />`). Testes ligados à marcação antiga (`BeyondMusicPlayer.persistence.test.tsx`, `beyondFmPlaybackInteraction.test.tsx`, o Q1 de `consoleShellContract.test.ts`) são atualizados no mesmo commit, com o motivo no commit (spec 5.8); as strings e os nomes acessíveis testados continuam existindo: `Tocar música`, `Pausar música`, `Música anterior`, `Próxima música`, `Silenciar música`, `Ativar som`, `Volume da música`, `RECUPERAR MÚSICAS`, `ESCOLHER ZIP · 4 MÚSICAS`, `TROCAR BIBLIOTECA LOCAL`, `REPARAR FAIXA LOCAL`, `Importar biblioteca pessoal`, `Escolher novo MP3 de Alola`, `id="beyond-fm-library-management"`, `data-recovery`, e os textos de recuperação de hoje (palavra por palavra).
- Áudio (regra dura): **nada toca e nada de áudio é baixado sem um gesto do jogador.** O controlador só chama `engine.start/next/previous/select` a partir de (a) um comando da tela FM, (b) o desbloqueio no primeiro `pointerdown`/`keydown` com a rádio ligada (como hoje), (c) uma ação de MediaSession. Instalar a biblioteca (`installHosted/install/installPublic`) ao montar **não** chama `start()` (hoje chama, e isso cria o `new Audio` com `preload = 'auto'` antes de qualquer toque). Um gesto = um pedido de tocar: todo controle da FM tem `data-fm-control`, o desbloqueio ignora alvo **e** `document.activeElement` dentro de `[data-fm-control]` (o A da casca chega com o foco no controle), e ▶/❚❚, ◀◀, ▶▶ e as faixas passam por `createActionLatch`. Nenhum host, arquivo ou download de áudio novo: a faixa CC0 continua vindo de `opengameart.org`, a biblioteca hospedada de `/beyond-fm/*.mp3` + `manifest.json`, a importação por ZIP/MP3 como hoje. MediaSession igual. Movimento reduzido: o equalizador fica parado e nada pisca.
- A estação nunca faz a casca redesenhar a cada tique de 120 ms: quem só precisa de um pedaço usa `useFmSelect` com seletor que devolve **primitivo** (string/número/booleano/null).
- Lições das etapas 4 e 5 desde o começo: nada de JS medindo para esticar, empurrar ou esconder conteúdo (sem `ResizeObserver`, sem `getBoundingClientRect` para layout; a moldura elétrica da FM sai por isso); rolagem normal; o cursor para em item inteiro (`scroll-margin`); cabeças/pés presos nunca fatiam item em repouso e, no celular, nada de pé preso; lista longa pode terminar na borda de rolagem com o ▼; a primeira tela em repouso termina num item inteiro ou no papel; diálogos ancorados com véu de pontos de pixel (sem desfoque, sem degradê) e `inert` atrás do `aria-modal`; **B sempre cancela/volta**; o verbo do A nas dicas vem do item sob o cursor (`data-hint-a`; nunca "A escolher"); nenhum texto de máquina na tela (nada de `CC0` solto, `SERVIDOR`, `BIBLIOTECA LOCAL`, `MIX`, SKU, `$` sem `R`); números sem zero à esquerda (nada de `padStart` em número visível); Press Start só em placa curta MAIÚSCULA (≤ 4 palavras) com acentos por `PlateText` (`POKéMON`/`POKé` mantêm o é minúsculo aprovado); DotGothic ≥ 15px; nada abaixo de 9px; toque ≥ 44px; **uma** região `cs-sr role="status"` por tela, fora dos ramos de sub-tela, e a fala do Rotom com fonte única (o status nunca repete a fala); nada encosta na moldura no celular (`--bezel-pb`); telas baixas por `#console-screen[data-short]`.
- Visual: DA §3–§9 + linguagem das etapas 1–5. FM e Sistemas são telas de papel creme (cartões brancos, borda 3px ink, sombra dura `--cream-2`); nenhuma tela escura nova, então a peça de crescer/encolher usa as cores de sempre (se alguma parte ficar escura, sobrescrever as cores da peça como a loja fez). Cores só por tokens de `src/styles/tokens.css`; nenhum token novo. Capa da FM = `public/beyond-fm-cover.png` (192×192, pixel) em escala inteira com `image-rendering: pixelated`. Sem seletor 2D/3D nesta etapa (nenhum Pokémon em palco: capa e artes são ilustrações).
- Copy em pt-BR; textos dos Sistemas copiados palavra por palavra do `SystemsPage.tsx` de hoje (só os números perdem o zero à esquerda e os preços viram `R$`, ver Decisões).
- CSS em testes via `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })` (`src/console/**/*.css` já está em `test.css.include`); TSX via `?raw`; sem `node:fs`/`process` em testes de `src/`.
- Scripts só via `corepack pnpm@11.23.0 <script>`. Validação de cada tarefa: `check`, `typecheck`, `test:run`, `check:menu-layout`, `exec vite build` verdes (suíte inteira em segundo plano: máquina lenta). Sem push, sem lockfile, sem baixar nada, não ler `.env*`. Commits pequenos terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Um toque, um pedido de tocar.** O ▶ da FM como **primeiro** gesto da visita (A da casca, clique, Enter, tudo no mesmo tick): o desbloqueio global e o botão não podem disparar dois `play()` (o segundo aborta o primeiro e a tela cai em "toque para ouvir"). → `isFmControlGesture` (Task 1) + contrato (Task 2) + contagem de `play()` por toque (Task 7).
2. **Nada antes do gesto.** Tela-título, link de recuperação, `enabled: true` salvo e biblioteca hospedada: nenhum `play()` nem pedido de `.mp3`/`opengameart` antes do primeiro toque; o MediaSession continua tocando quando pedido. → `fmInitial` (Task 1), contrato do controlador (Task 2), checagem de rede (Task 7).
3. **A FM mostra o estado vivo.** Abrir/fechar o MENU, trocar de rota tocando, reabrir a FM, StrictMode montando duas vezes: um só motor, um só `connect`, a tela e o ♪ da telinha verde acompanham, e comando antes do controlador conectar não lança. → testes de `createFmStation` (Task 1) + rota trocada tocando (Task 7).
4. **Áudio quebrado.** Rádio pública offline, `NotAllowedError`, biblioteca carregando, `localStorage` que lança: placa `INDISPONÍVEL`/`TOQUE PARA OUVIR`/`CARREGANDO`, a fala do Rotom com o texto do motor, nenhum controle lança. → `fmPlate`, `fmRotomLine`, `fmAnnouncement` (Task 1) + print 06 (Task 7).
5. **Sistemas por link direto e nas pontas.** Abrir `/sistemas/progressao` direto (WhatsApp, sem histórico), ◀ na primeira página e ▶ na última (não dão a volta), movimento reduzido com o GIF de 2,4 MB (o quadro parado aparece e o GIF nem é baixado), arte que falha (marca de pixel no lugar, nada some). → `pageNeighbors`, `guideByRoute` (Task 5) + contrato e navegador (Task 6).

---

### Task 1: Estação FM e regras de tela (sem mudar a tela ainda)

**Files:**
- Create: `src/console/fm/fmStation.ts`, `src/console/fm/fmView.ts`
- Test: `src/console/fm/fmStation.test.ts`, `src/console/fm/fmView.test.ts`

**Interfaces (Produces):**
```ts
// fmStation.ts
export type FmPlayback = 'starting' | 'playing' | 'waiting' | 'paused' | 'unavailable';
export type FmLibrary = 'loading' | 'public' | 'importing' | 'ready' | 'hosted';
export type FmSnapshot = { playback: FmPlayback; library: FmLibrary; activeId: BeyondFmTrackId | null;
  seconds: number; duration: number; progress: number; enabled: boolean; muted: boolean; volume: number;
  playbackIssue: string; storageWarning: boolean; importError: string;
  replacement: 'idle' | 'saving' | 'saved' | 'failed'; replacementMessage: string; recovery: boolean };
export type FmCommands = { toggle(): void; step(direction: 'next' | 'previous'): void; select(id: BeyondFmTrackId): void;
  volumeStep(step: 1 | -1): void; toggleMute(): void; importFiles(files: File[]): void; replaceAlola(file: File | undefined): void };
export function isFmLibraryRecoveryRoute(search: string): boolean;          // movida de BeyondMusicPlayer.tsx, mesma regra
export function fmInitial(search: string, stored: string | null): FmSnapshot; // stored = o JSON do localStorage (ou null)
export function isFmControlGesture(target: Element | null, active: Element | null): boolean; // algum dentro de [data-fm-control]
export function createFmStation(): { get(): FmSnapshot; publish(next: FmSnapshot): void;
  subscribe(listener: () => void): () => void; commands: FmCommands; connect(commands: FmCommands | null): void };
export const fmStation: ReturnType<typeof createFmStation>;
export function useFmSnapshot(): FmSnapshot;
export function useFmSelect<T extends string | number | boolean | null>(select: (s: FmSnapshot) => T): T;
// fmView.ts
export function fmTracks(library: FmLibrary): readonly BeyondFmTrack[]; // 'public' → [PUBLIC_FM_TRACK]; senão as 4 + a pública (ordem de hoje)
export function fmCanSkip(library: FmLibrary): boolean;                   // 'ready' | 'hosted'
export type FmRow = { id: BeyondFmTrackId; number: string; title: string; artist: string; time: string;
  current: boolean; playing: boolean; hintA: 'tocar' | 'pausar' };
export function fmRows(s: FmSnapshot): FmRow[];
export function fmClock(seconds: number): string;                         // m:ss; inválido/negativo → '0:00'
export function fmPlate(s: FmSnapshot): 'NO AR' | 'PAUSADO' | 'LIGANDO' | 'CARREGANDO' | 'TOQUE PARA OUVIR' | 'INDISPONÍVEL';
export function fmLevel(volume: number): number;                          // 0..13 = round(volume * 100 / 5)
export function fmVolumeAfter(volume: number, step: 1 | -1): number;     // nível ± 1, limitado a 0..13, devolve nível × 0.05
export function fmGreen(s: FmSnapshot): string | null;                    // tocando → '♪ {título}'; senão null
export function fmRotomLine(s: FmSnapshot): string | null;                // playbackIssue; senão 'waiting' → a fala de espera; senão null
export function fmAnnouncement(s: FmSnapshot): string;                    // importError > replacementMessage > estado de tocar; nunca a fala do Rotom
export function fmLcd(s: FmSnapshot): { title: 'BEYOND FM'; text: string }; // '{título} · {artista}' ou 'A rádio do Beyond enquanto você explora.'
export function fmHints(hintA: string | null, adjust: boolean): ReactNode; // adjust → ◀ ▶ mudar · B voltar (+ A trocar só no toque); senão ✚ escolher · A {hintA ?? 'tocar'} · B voltar
```
Regras: `fmInitial` = `sanitizeBeyondMusicSettings(JSON.parse(stored))` (ou o padrão; JSON ruim → padrão), `library: 'loading'`, `playback: enabled ? 'waiting' : 'paused'` (nunca `'starting'` sem gesto), `recovery` por `isFmLibraryRecoveryRoute`. `fmPlate`: `library 'loading'|'importing'` → CARREGANDO; `playing` → NO AR; `waiting` → TOQUE PARA OUVIR; `starting` → LIGANDO; `unavailable` → INDISPONÍVEL; senão PAUSADO. Fala de espera: `Toque em ▶ para ouvir. O navegador pede um toque antes do som.` `fmAnnouncement` do estado: `Tocando {título}, de {artista}.` / `Música pausada.` / `Carregando a rádio.` / `Rádio indisponível.` / `Toque em tocar para ouvir.`. Comandos antes de `connect` e depois de `connect(null)` são no-op (não lançam).
- [ ] Step 0: `git fetch origin && git merge origin/main` (spec 5.9). Mudança do parceiro em `src/features/music/**`, `src/features/systems/**`, `public/systems-doc/**`, `public/beyond-fm*` ou `main.tsx` → anotar no relatório e levar para as telas novas; conflito em arquivo de motor: parar e perguntar.
- [ ] Step 1: testes que falham —
  - `fmStation`: `isFmLibraryRecoveryRoute` com os 4 casos do teste de hoje; `fmInitial('', null)` = `{ enabled: true, muted: false, volume: 0.22, playback: 'waiting', library: 'loading', recovery: false }` (campos pedidos); `fmInitial('?fm-library=recovery', '{')` → padrão com `recovery: true`; `fmInitial('', '{"enabled":false,"volume":9}')` → `paused`, `volume: 0.65`; `createFmStation`: `subscribe` avisa a cada `publish` e para depois do retorno; `publish` do mesmo objeto não avisa; `commands.toggle()` sem `connect` não lança; `connect(c)` → `commands.toggle()` chama `c.toggle` uma vez; `connect(null)` → no-op de novo; `isFmControlGesture` com alvo dentro, foco dentro, nenhum dos dois (objetos falsos com `closest`).
  - `fmView`: `fmTracks('public').length=1`, `('hosted').length=5` com Town Theme por último; `fmRows` numera `'1'..'5'` (nenhum `'01'`), a faixa ativa tocando tem `playing: true`, `hintA: 'pausar'`; `fmClock(139.46)='2:19'`, `(NaN)='0:00'`, `(-1)='0:00'`, `(5)='0:05'`; `fmPlate` dos 6 casos; `fmLevel(0.22)=4`, `(0.65)=13`, `(0)=0`; `fmVolumeAfter(0.65, 1)=0.65`, `(0, -1)=0`, `(0.22, 1)=0.25`; `fmGreen` tocando = `'♪ Town Theme'`, pausado = `null`; `fmRotomLine` com `playbackIssue` = o texto do motor, `waiting` sem issue = a fala de espera, `playing` = `null`; `fmAnnouncement` com `importError` = ele, e nunca igual a `fmRotomLine` do mesmo estado; `fmLcd` sem faixa = o texto padrão.
- [ ] Step 2: RED (`corepack pnpm@11.23.0 test:run src/console/fm`).
- [ ] Step 3: implementar (`useFmSelect` = `useSyncExternalStore(subscribe, () => select(get()))`).
- [ ] Step 4: GREEN; validação completa.
- [ ] Step 5: commit `feat(fm): estação da Beyond FM e regras de tela, sem tocar nada sozinha`.

### Task 2: Controlador + tela FM dentro do MENU

**Files:**
- Modify: `src/features/music/BeyondMusicPlayer.tsx` (controlador), `src/components/HubNavigation.tsx` (tile FM + `view === 'fm'`), `src/console/screens/menuView.ts` (`MenuView` + `'fm'`), `src/console/screens/MenuOptions.tsx` (passa a importar `OptionRow`), `src/console/ConsoleShell.tsx` (`MENU_CHROME.fm` com dicas pelo `data-hint-a`/`data-cursor-adjust` do item com foco no MENU), `src/console/console.css` (tira as regras `html.cs-mounted .beyond-music-*`), testes: `src/features/music/BeyondMusicPlayer.persistence.test.tsx`, `src/features/music/beyondFmPlaybackInteraction.test.tsx`, `src/console/consoleShellContract.test.ts` (Q1), `src/console/screens/menuView.test.ts`, `src/console/screens/menuContract.test.ts`
- Create: `src/console/screens/OptionRow.tsx` (o `OptionRow` de `MenuOptions.tsx`, mesma marcação, exportado), `src/console/screens/fm/FmScreen.tsx`, `src/console/screens/fm/fm-screen.css`
- Delete: `src/features/music/beyond-music-player.css`
- Test: `src/console/screens/fm/fmContract.test.ts`

**Interfaces:** Consumes Task 1, `RotomDialog`, `PlateText`, `createActionLatch`, `consoleHints`. Produces:
```ts
// OptionRow.tsx
export function OptionRow(props: { label: string; hint: string; value: ReactNode; valueLabel: string; lcd: string;
  hintA?: string; fmControl?: boolean; onStep(step: 1 | -1): void }): JSX.Element; // valueLabel vai no aria-label
// FmScreen.tsx
export function FmScreen(props: { snapshot: FmSnapshot; commands: FmCommands }): JSX.Element; // pura (renderToStaticMarkup)
export function MenuFm(): JSX.Element; // useFmSnapshot() + fmStation.commands
// BeyondMusicPlayer.tsx
export function BeyondMusicPlayer(): null;             // o controlador; continua em main.tsx depois de <App />
export { isFmLibraryRecoveryRoute } from '../../console/fm/fmStation';
// menuView.ts
export type MenuView = 'main' | 'options' | 'help' | 'fm';
```
Controlador: mesmo corpo de hoje (engine, MediaSession, salvar ajustes, tique de 120 ms só tocando, importar ZIP, reparar Alola, trocar faixa), estado inicial = `fmInitial(location.search, localStorage)`; publica um `FmSnapshot` a cada mudança e `fmStation.connect(comandos)` num efeito (com `connect(null)` na limpeza); `volumeStep` = `applyMusicSliderValue(String(Math.round(fmVolumeAfter(v, step) * 100)), setSettings)`; `toggleMute` como o botão de hoje. Sai: sprite remoto do Rotom, `MusicElectricProgressFrame` (`ResizeObserver`), prévia/demo, `expanded`, o import do CSS e o `requestPlayback()` dos três ramos de instalação; o desbloqueio troca os 3 `closest` de classe por `isFmControlGesture(event.target, document.activeElement)`.
Tela FM (sub-tela do MENU, título da barra `BEYOND FM`, `aria-label="Beyond FM"`, `data-recovery`, `data-playback`): **deck** — capa (`/beyond-fm-cover.png`, `alt=""`, 96px no celular, 144px no pc, pixelada) com a placa `fmPlate` no canto; nome da faixa (`h2`, DotGothic 17, `Beyond FM` sem faixa) e artista (DotGothic 15); linha do tempo `fmClock(seconds)` / `fmClock(duration)` com barra de pixel (largura por `progress`, sem transição); equalizador de 12 barras `<i>` só CSS (`steps()`, animado só com `[data-playback='playing']`, parado em movimento reduzido); controles em uma fileira (`data-cursor-cols="4"`): `◀◀` (`Música anterior`, só com `fmCanSkip`), `▶`/`❚❚` (`Tocar música`/`Pausar música`, `aria-pressed`, `data-hint-a` `tocar`/`pausar`), `▶▶` (`Próxima música`, só com `fmCanSkip`), `SOM`/`MUDO` (`Silenciar música`/`Ativar som`, `aria-pressed`, `data-hint-a` `silenciar`/`ligar som`); linha `VOLUME` = `OptionRow` com barra de 13 células de pixel, `valueLabel` `Volume da música: {nível} de 13`, ◀ ▶ = `volumeStep`. **Faixas**: `<ol>` de botões `data-cursor` (número sem zero ou ♪ quando tocando, título DotGothic 17, artista DotGothic 15, duração Press Start 10), A = `select(id)` ou, na que já toca, `toggle()`; `data-hint-a` = `hintA`. Crédito: link `Town Theme por cynicmusic (licença CC0)` para `PUBLIC_FM_TRACK.sourcePage` (`target="_blank" rel="noopener noreferrer"`, `data-hint-a="abrir"`). Fala do Rotom (`RotomDialog`, uma linha) só quando `fmRotomLine` não é null. **Recuperação** (`recovery && library !== 'hosted'`): bloco `id="beyond-fm-library-management"` com placa `RECUPERAR MÚSICAS` + `{4 FAIXAS SALVAS | MODO PRIVADO}`, os parágrafos de hoje (DotGothic 15), os dois `<input type="file">` escondidos e os botões de hoje (mesmos textos e estados `VERIFICANDO…`/`SALVANDO…`); `recovery && hosted` = o parágrafo de hoje. Todos os controles: `data-cursor`, `data-fm-control`, `createActionLatch` nos de tocar. Uma só `<p className="cs-sr" role="status">{fmAnnouncement(snapshot)}</p>`. Pc: deck à esquerda (~45%), faixas à direita; celular: tudo em coluna, rolagem normal, sem pé preso. MENU: tile `BEYOND FM` (`prefix: 'BEYOND'` escondido no celular, ícone `key-item-poke-flute.png`, descrição `A rádio do Beyond enquanto você explora.`) entre SISTEMAS e OPÇÕES; `VIEW_LABELS.fm = 'Beyond FM'`; `MENU_CHROME.fm = { title: 'BEYOND FM', hints: fmHints(hintA, adjust), lcd: fmLcd(...).text, key: 'fm' }`.
- [ ] Step 1: testes —
  - persistência/interação (spec 5.8, motivo: o botão flutuante e a moldura elétrica eram layout): `renderToStaticMarkup(BeyondMusicPlayer)` = `''`; `FmScreen` com `fmInitial('', null)`: `.fm-play` com `aria-label="Tocar música"` sem `disabled`, sem `beyond-fm-library-management`, sem `SUBSTITUIR SÓ ALOLA`, sem `IMPORTAR 4 MÚSICAS`; com `fmInitial('?fm-library=recovery', null)` + `library: 'public'`: `data-recovery="true"`, `id="beyond-fm-library-management"`, `ESCOLHER ZIP · 4 MÚSICAS`, `RECUPERAR MÚSICAS`; tocando: `Pausar música`, `aria-pressed="true"`; `library: 'public'` sem `Música anterior`; os testes do manifesto e de `isFmLibraryRecoveryRoute` ficam.
  - `fmContract`: `BeyondMusicPlayer.tsx` sem `raw.githubusercontent`, `ResizeObserver`, `MusicElectricProgressFrame`, `beyond-music-player.css`, `demoActive`, e o trecho de `hasHostedFmLibrary()` até o fim do `.catch(` sem `requestPlayback`; contém `isFmControlGesture(`, `fmStation.connect(`, `connect(null)`; `main.tsx` contém `<App />` antes de `<BeyondMusicPlayer />`; `FmScreen.tsx` contém os 7 nomes acessíveis da Global Constraints, `data-fm-control`, `createActionLatch`, `data-hint-a`, exatamente um `role="status"`, nenhum `padStart`, nenhum `http`; `fm-screen.css` sem hex, `blur(`, `gradient`, `box-shadow` com desfoque, `transition` na barra do tempo; animação do equalizador com `steps(` e parada dentro de `@media (prefers-reduced-motion: reduce)`; nenhum bloco com `var(--font-game)` e `font-size` < 15px; `image-rendering: pixelated` na capa; `import.meta.glob('/src/features/music/*.css')` vazio; `console.css` sem `beyond-music`.
  - `menuView`: `menuBack('fm')` → `{ view: 'main', close: false }`; `menuContract`: `HubNavigation.tsx` contém `view: 'fm'` e `<MenuFm />`; `MenuOptions.tsx` importa `OptionRow` de `./OptionRow`; `consoleShellContract` Q1 trocado por "a casca não tem regra da FM flutuante".
- [ ] Step 2: RED (`corepack pnpm@11.23.0 test:run src/console src/features/music`).
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação completa; navegador (`corepack pnpm@11.23.0 dev`) nos 5 tamanhos: MENU com o tile, FM em repouso (TOQUE PARA OUVIR, nada baixado na aba Rede antes do toque), ▶ toca a rádio pública, ❚❚ pausa, MUDO, VOLUME ◀ ▶, A na faixa tocando pausa, B volta ao MENU, abrir a FM de novo mostra o estado atual; trocar de rota tocando não corta a música.
- [ ] Step 5: commit `feat(fm): Beyond FM como tela do console no MENU; o controlador não toca sem gesto e o botão flutuante sai`.

### Task 3: Telinha verde, LCD, atalho FM e link de recuperação

**Files:**
- Modify: `src/console/ConsoleShell.tsx`, `src/console/console.css`, `src/console/consoleShellContract.test.ts`
- Create: `src/console/fm/fmRecovery.ts`
- Test: `src/console/fm/fmRecovery.test.ts`, acréscimos em `src/console/screens/fm/fmContract.test.ts`

**Interfaces:** Consumes Task 1–2 (`useFmSelect`, `fmGreen`, `fmLcd`). Produces:
```ts
// fmRecovery.ts
export function fmRecoveryOpen(input: { recovery: boolean; alreadyOpened: boolean; titleOn: boolean; menuOpen: boolean }): boolean;
```
Telinha verde: com `fmGreen` não nulo, um `<span className="cs-green-fm">` abaixo do texto do lugar: no pc `♪ {título}` (DotGothic 15, uma linha, `text-overflow: ellipsis`); no celular (< 900px) só o `♪` (o título cabe no nome acessível); nada pisca; o `aria-label` do verde ganha `· Tocando {título}`; o aviso do B sem volta continua tendo prioridade. LCD com o MENU na FM = `fmLcd`. Atalho FM: sai o campo `soon` (tipo, ramo `is-soon` e CSS `.cs-key.is-soon`), entra `view: 'fm'`, `name: 'Beyond FM'`, `lcdText: 'A rádio do Beyond enquanto você explora.'`. Recuperação: um efeito da casca abre o MENU na FM quando `fmRecoveryOpen` (recuperação ligada, ainda não aberto nesta carga, sem tela-título, MENU fechado), uma vez por carga.
- [ ] Step 1: testes — `fmRecoveryOpen` (4 casos: abre; não abre com título; não abre de novo; não abre com MENU aberto); contrato: `ConsoleShell.tsx` sem `soon`/`is-soon`/`em breve`, com `view: 'fm'`, `useFmSelect(`, `fmRecoveryOpen(`; `console.css` com `.cs-green-fm` com `text-overflow: ellipsis` e escondendo o título abaixo de 900px.
- [ ] Step 2: RED.
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação; navegador: tocando, ir a `/pokedex`, `/team`, `/champion-store` → ♪ na telinha verde em todas; tecla FM no pc abre o MENU na FM; `/jornada?fm-library=recovery` abre a FM com o bloco de recuperação depois do título; `?showcase=advanced` igual.
- [ ] Step 5: commit `feat(fm): ♪ e faixa na telinha verde, LCD da FM, atalho FM de verdade e recuperação abrindo a FM`.

### Task 4: Opções e Ajuda completas

**Files:**
- Modify: `src/console/screens/MenuOptions.tsx`, `src/console/screens/MenuHelp.tsx`, `src/console/screens/menu.css`, `src/console/screens/menuView.ts` (`OPTIONS_TEXT`), `src/components/HubNavigation.tsx` e `src/console/ConsoleShell.tsx` (passam a usar `OPTIONS_TEXT`), `src/console/ConsoleContext.tsx` (`ConsoleHintKey` + `'select' | 'skin'`), `src/console/console.css` (acender `.cs-green` e `.cs-skin`)
- Test: acréscimos em `src/console/screens/menuContract.test.ts`

**Interfaces:** Produces `export const OPTIONS_TEXT = 'Skin do console, sons, atalhos de uma tecla e 2D/3D.'` (a mesma frase no tile, na tecla e no LCD). Opções: as 4 linhas de hoje (nenhuma preferência nova, spec 5.3a); o parágrafo final vira `Cada ficha também tem o seu seletor 2D/3D. A música fica na BEYOND FM. B volta ao MENU.` Ajuda: 6 cartões e 6 falas (spec 5.3a: ✚, A, B, START, SELECT, skin), mesmo desenho, cartão aceso = fala atual, tecla física acesa:
```ts
// KEYS: ✚ escolher/dpad · A abrir/a · B voltar/b · START menu/start · SELECT ajuda/select · ● cor/skin
// LINES (nesta ordem):
'Bzzt! Sou o Rotom, seu guia. O ✚ leva o cursor até o que você quer. ♪'
'A abre o que está sob o cursor e, comigo, passa para a próxima fala.'
'B volta uma tela. No MENU, B fecha e você volta para onde estava.'
'START abre o MENU de qualquer lugar. Lá estão a BEYOND FM, as OPÇÕES e os SISTEMAS.'
'SELECT é a telinha verde: abre esta ajuda e mostra ♪ quando a rádio toca.'
'O botão preto troca a cor da Pokédex. Bzzt! ✦'
```
Glifos novos em `menu.css`: `.hub-help-glyph.is-select` (telinha verde mínima) e `.is-skin` (cúpula preta), em pixel, sem degradê. Grade: 3 colunas no pc, 2 no celular; o link SISTEMAS e o Rotom ancorado como hoje (rolagem normal se não couber; nada fatiado em repouso).
- [ ] Step 1: testes — `menuContract`: `MenuHelp.tsx` contém as 6 falas exatas, `hint: 'select'`, `hint: 'skin'`, `href="/sistemas"`; `ConsoleContext.tsx` com `'select'` e `'skin'` em `ConsoleHintKey`; `console.css` com `[data-hint='select'] .cs-green` e `[data-hint='skin'] .cs-skin`; `menu.css` com `.hub-help-glyph.is-select` e `.is-skin`; `OPTIONS_TEXT` usado em `HubNavigation.tsx` e `ConsoleShell.tsx` e nenhuma das duas frases antigas (`Skin do console, sons e Pokémon em 2D ou 3D.`) sobra; `MenuOptions.tsx` com `A música fica na BEYOND FM.`
- [ ] Step 2: RED.
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação; navegador: Ajuda nas 6 falas (a telinha verde e o botão preto acendem nas falas 5 e 6), Opções iguais às da etapa 1 mais o parágrafo, nos 5 tamanhos.
- [ ] Step 5: commit `feat(menu): Ajuda com SELECT e o botão de cor; Opções apontam a música para a FM`.

### Task 5: Conteúdo dos Sistemas, regras de tela e artes leves

**Files:**
- Create: `src/console/screens/systems/systemsContent.ts`, `src/console/screens/systems/systemsView.ts`, `public/systems-doc/still/*.webp` (1º quadro de cada `.gif`, tamanho original), `public/systems-doc/thumbs/*-88.webp` (88×88, recorte central, uma por arte usada em cartão)
- Test: `src/console/screens/systems/systemsContent.test.ts`, `src/console/screens/systems/systemsView.test.ts`

**Interfaces (Produces):**
```ts
// systemsContent.ts — texto palavra por palavra do SystemsPage.tsx de hoje
export type SystemsArt = { src: string; still: string | null; thumb: string; alt: string };
export type SystemsPageBlock = { id: string; plate: string; title: string; art: SystemsArt | null;
  paragraphs: readonly string[]; bullets?: readonly string[]; facts?: readonly { term: string; value: string }[];
  callout?: string; xp?: readonly { from: number; to: number; xp: number }[] };
export type SystemsGuideKey = 'profissoes' | 'progressao' | 'treinamentos';
export type SystemsGuide = { key: SystemsGuideKey; route: string; title: string; plate: string; summary: string;
  cover: SystemsArt; pages: readonly SystemsPageBlock[] };
export const SYSTEMS_INTRO: { title: string; paragraphs: readonly string[]; art: SystemsArt; trainer: SystemsPageBlock };
export const SYSTEMS_GUIDES: readonly SystemsGuide[]; // profissoes, progressao, treinamentos
// systemsView.ts
export function guideByRoute(path: string): SystemsGuide | null;           // aceita barra final
export function pageNeighbors(guide: SystemsGuide, id: string): { prev: string | null; next: string | null; index: number; total: number }; // sem dar a volta
export function pageCounter(index: number, total: number): string;          // '1/12'
export function pageCard(page: SystemsPageBlock): { id: string; plate: string; title: string; lcd: { title: string; text: string } };
export function xpRows(xp: NonNullable<SystemsPageBlock['xp']>): { label: string; value: string }[]; // 'Nv. 1 → Nv. 2', '100 XP'
```
Páginas: Profissões = abertura (copy do cabeçalho + arte 17) · 7 comuns (placa `COMUM`, fato `HABILIDADE` = a habilidade) · `PROFISSÕES PREMIUM` ("UMA MECÂNICA PRÓPRIA NA JORNADA", arte 18) · 3 premium (placa `PREMIUM`, fato `PREÇO` = `R$ 35,00` / `R$ 40,00` / `R$ 35,00`) = 12. Progressão = abertura (arte 30) · os 6 blocos de hoje · `TABELA OFICIAL` "XP PARA O PRÓXIMO NÍVEL" com os 9 níveis em `xp` = 8. Treinamentos = abertura (arte 40) · "TREINAR É UMA CENA" (com `callout` de hoje) · "RECOMPENSA DO TREINO" · os 7 tipos (placa `TIPO DE TREINO`; Combate com a arte 43, Resistência com a 44, Velocidade com a 45, os outros 4 sem arte) = 10. Guias no índice: placas `ESPECIALIZAÇÃO`, `DESENVOLVIMENTO`, `CENAS` (sem `01 ·`), resumos de hoje, capas 18, 30, 40. `alt` = os de hoje (vazio onde hoje é vazio). `still` = `/systems-doc/still/{nome}.webp` para todo `.gif`, `null` para `.jpg`.
- [ ] Step 1: testes — 10 profissões na ordem de hoje e os 3 preços `R$`; 12/8/10 páginas; ids únicos por guia; `TRAININGS` 7 com os nomes de hoje; `xp` 9 linhas (100…500); todo `src`/`still`/`thumb` existe (`import.meta.glob('/public/systems-doc/**/*.{jpg,gif,webp}')`); todo `.gif` tem `still`; nenhum texto começa com `http`, tem número com zero à esquerda (`/(?<![:\d])0\d\b/`) ou `$` sem `R` antes; um parágrafo de amostra por guia bate palavra por palavra com o de hoje (o pescador com o D20); `guideByRoute('/sistemas/progressao/')` = progressão, `('/sistemas')` = null; `pageNeighbors` na 1ª (`prev: null`) e na última (`next: null`); `pageCounter(0, 12) = '1/12'`; `xpRows` 1ª = `{ label: 'Nv. 1 → Nv. 2', value: '100 XP' }`.
- [ ] Step 2: RED (`corepack pnpm@11.23.0 test:run src/console/screens/systems`).
- [ ] Step 3: implementar. Artes com PIL local (script descartável no scratchpad, não commitado): quadro parado webp de cada `.gif` e miniaturas 88×88 webp; originais intocadas; nada baixado.
- [ ] Step 4: GREEN; validação completa.
- [ ] Step 5: commit `feat(sistemas): conteúdo dos guias, regras de página e artes leves (quadro parado e miniaturas)`.

### Task 6: Telas dos Sistemas no console

**Files:**
- Modify: `src/features/systems/SystemsPage.tsx` (reescrito; os mesmos exports `SystemsPage`, `ProfessionsPage`, `ProgressionPage`, `TrainingPage`), `src/console/screens/collection/StatusStrip.tsx` (`StripKind` + `'systems'`)
- Create: `src/console/screens/systems/SystemsGuideScreen.tsx`, `src/console/screens/systems/SystemsReading.tsx`, `src/console/screens/systems/systems-screen.css`
- Delete: `src/features/systems/systems.css`
- Test: `src/console/screens/systems/systemsContract.test.ts`

**Interfaces:** Consumes Task 5, `StatusStrip`/`StripCount`, `PlateText`, `useConsoleChrome`, `consoleHints`, `screenTransition`/`shrinkTo`, `readScreenItem`/`rememberScreenItem`, `useScreenMore`, `focusCursor`. Produces:
```ts
export function SystemsGuideScreen(props: { guideKey: SystemsGuideKey }): JSX.Element;
export function SystemsReading(props: { page: SystemsPageBlock; counter: string; prev: string | null; next: string | null;
  onFlip(id: string): void }): JSX.Element;
type SystemsView = { kind: 'list' } | { kind: 'page'; id: string }; // e { kind: 'about' } no índice
```
Índice `/sistemas` (barra `SISTEMAS`, verde `SISTEMAS`): faixa `kind="systems"` com `StripCount` GUIAS `3`; grade (1 coluna < 560px, 2 acima): cartão `SOBRE O BEYOND` (miniatura 00) → sub-tela `about` (título, parágrafos de abertura, arte 00, o bloco "CRIE SEU TREINADOR" com o GIF 01 e quadro parado), e os 3 guias como `<a href={route} data-hub-parent="/sistemas" data-cursor data-lcd>` (placa, título Press Start, resumo DotGothic 15, miniatura). Guia (`ProfessionsPage` etc. = `<SystemsGuideScreen guideKey=… />`, barra = título do guia, verde `SISTEMAS`): faixa com `StripCount` PÁGINAS `{n}`; cartões das páginas (placa, título DotGothic 17, miniatura 64px ou a marca de pixel sem arte), `data-cursor-cols` 2/3/4 como a loja; A abre a página crescendo do cartão; B encolhe e devolve o cursor ao cartão (`screenMemory('systems:{key}')`); B na lista volta a `/sistemas`. Página (`SystemsReading`): placa, arte em moldura de cartão (`<picture>` com `<source media="(prefers-reduced-motion: reduce)" srcSet={still}>`, `loading="lazy"`, `onError` → marca de pixel), `h2` título, fatos `<dl>` DotGothic 15, parágrafos DotGothic 17, marcadores, `callout` (caixa DotGothic 17 com borda, não Press Start), tabela de XP como `<dl>` de linhas; no fim do fluxo (sem pé preso) `◀ ANTERIOR` · `{pageCounter}` · `PRÓXIMA ▶` (`data-cursor`, só os que existem); ← → e o ◀ ▶ do direcional viram página (`data-cursor-adjust` nos itens de leitura + `onKeyDown` da seção; `screenTransition` `'page'`, volta ao topo, cursor no 1º item); leitura do cursor em `data-cursor-cols="reading"`. Status único: `{título}, página {n} de {total}` ao abrir/virar. `h1.cs-sr` = título visível. Dicas: lista `✚ escolher · A ler · B voltar`; página `◀ ▶ página · ✚ ler · B voltar`. Sem sessão (público como hoje).
- [ ] Step 1: testes — contrato: `SystemsPage.tsx` exporta as 4 funções, sem `HubModuleHeader`, `systems.css`, `padStart`, `onError={(event) => { event.currentTarget.hidden`; `SystemsGuideScreen.tsx` com `screenTransition`, `rememberScreenItem`, um só `role="status"`, `data-hub-parent="/sistemas"` (no índice), `prefers-reduced-motion`, `pageNeighbors`; nenhum arquivo de `src/console/screens/systems/` com `http`; `systems-screen.css` sem hex, `blur(`, `gradient`, `box-shadow` com desfoque, `position: sticky` dentro de `@media (max-width: 899px)`, nenhum bloco `var(--font-game)` < 15px, `scroll-margin` nos cartões, `overflow-wrap: anywhere` nos títulos; `import.meta.glob('/src/features/systems/*.css')` vazio; `StripKind` com `'systems'`.
- [ ] Step 2: RED.
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação completa (`productRoutePreload.test.ts` e `productIntegrity.test.ts` verdes sem mudança); navegador nos 5 tamanhos: índice em repouso termina em cartão inteiro ou ▼, about, cada guia, páginas longas (Pescador, Insígnias, Combate), tabela de XP, ◀ na 1ª e ▶ na última, link direto `/sistemas/treinamentos` (B sem volta conhecido da casca), movimento reduzido (quadro parado; na aba Rede o `.gif` não é pedido), arte quebrada (renomear no DevTools) → marca.
- [ ] Step 5: commit `feat(sistemas): índice, guias e páginas viradas com ◀ ▶ como telas do console`.

### Task 7: Portão de qualidade da etapa 6

**Files:**
- Create (NÃO commitar; `scripts/qa/` já está em `.git/info/exclude`): `scripts/qa/hub6.tmp.mjs` — `chromium` de `file:///C:/Users/blake/AppData/Local/Temp/tde-fontes/node_modules/playwright-core/index.js` (se sumir, perguntar ao dono — não baixar), `chromium.launch({ channel: 'chrome' })`, servidor `corepack pnpm@11.23.0 dev` com `MOCK_PORTAL=1` + `node scripts/dev-mock-portal.mjs` (para a regressão de Benefícios). Áudio sem tocar de verdade: `addInitScript` troca `HTMLMediaElement.prototype.play` por uma versão que conta a chamada (`window.__fm.plays`, com `navigator.userActivation.hasBeenActive`), dispara `playing` e resolve, e `pause` que conta; `page.route` responde `/beyond-fm/manifest.json` com 404 (rádio pública) ou com um manifesto falso de 4 faixas (variante "hospedada"), e `**/beyond-fm/*.mp3` e `https://opengameart.org/**` com 200 vazio, contando e anotando se veio antes do primeiro gesto; variante "indisponível" = `play` rejeita com `NotSupportedError`.

- [ ] Step 1: capturar em `C:\Users\blake\Projetos Claude\prints\hub-etapa-6\` com prefixos `pc` 1440×900, `cel` 390×844, `cel360` 360×640, `cel320` 320×568, `deitado` 844×390 (passando pela tela-título uma vez): 01 menu (tile FM), 02 fm-repouso (TOQUE PARA OUVIR), 03 fm-tocando (hospedada, cursor na 2ª faixa), 04 fm-pausado-mudo, 05 fm-volume (cursor no VOLUME), 06 fm-indisponivel (fala do Rotom), 07 fm-recuperacao (`/jornada?fm-library=recovery`), 08 telinha-verde-tocando (em `/pokedex`), 09 fm-reduzido (`reducedMotion: 'reduce'`), 10 opcoes, 11 ajuda-select (fala 5), 12 ajuda-skin (fala 6), 13 sistemas, 14 sistemas-sobre, 15 profissoes, 16 profissao-pescador, 17 profissao-fotografo, 18 progressao-xp, 19 treinamentos, 20 treino-especial (sem arte), 21 pagina-reduzida (quadro parado), 22 guia-fim (rolado até o último cartão); regressão em `regressao\` comparada com `prints\hub-etapa-5-r3\` (e a `regressao\` de lá): 23 titulo, 24 pokedex, 25 especie, 26 box, 27 time, 28 ficha, 29 jornada, 30 bolsa-item, 31 beneficio-detalhe, 32 loja, 33 loja-passe, 34 carrinho. O script falha se: `scrollWidth > innerWidth`; algum `[data-cursor]` ou placa sai de `#console-screen` na horizontal; o último item visível em repouso está fatiado onde o conteúdo termina; algo passa de `--bezel-pb` no celular; o texto visível de `#console-screen` tem número com zero à esquerda (`(?<![:\d])0\d\b`, fora o `m:ss` do relógio), `\d \$`, `SERVIDOR`, `BIBLIOTECA LOCAL`, `MIX DE`; existe `.beyond-music-player` no DOM; há `play()` ou pedido de `.mp3`/`opengameart` antes do primeiro gesto; um toque no ▶ (A da casca, clique e Enter, cada um como primeiro gesto de uma página nova) gera mais de um `play()`; tocando, a troca `/jornada → /pokedex → /team → /sistemas` pelo MENU muda o número de `play()` ou tira o ♪ da telinha verde; há pedido a `raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/479.png` (o Rotom da FM velha); há pedido para fora de `127.0.0.1` além de `opengameart.org` (depois do gesto) e dos ativos conhecidos das etapas 1–3 (lista do ruling da etapa 5); há erro no console além do `/api/hub/admin/self` conhecido.
- [ ] Step 2: `visual-review` com `art-direction-critic`, `interaction-motion-critic` e `a11y-perf-critic`, computador e celular; `responsive-audit` e `motion-review` (equalizador, ♪ da telinha verde, crescer cartão → página, virar página, MENU → FM → MENU) incluídos; revisão de código do conjunto (`superpowers:requesting-code-review`, conferindo `git diff` do motor vazio e as regras de áudio da Global Constraints). Nota ≥ 9/10 nos três, nos dois; abaixo disso, rodadas de correção com prints novos em `hub-etapa-6-r2\`, `-r3\`… com os mesmos nomes e a `regressao\`.
- [ ] Step 3: registrar rulings e menores adiados em `../notas-hub/etapa-6-ledger.md`.

---

## Decisões do plano

1. **"Sistemas" = as 4 rotas de documentação**, com as mesmas URLs; lista de cartões → página, e as páginas viradas com ◀ ▶ (DA §10.5) são **os blocos do conteúdo**, não pedaços medidos da tela (lição das etapas 4–5). Página longa rola normalmente. Custo se errado: virar texto corrido de uma tela por guia (meia tarefa).
2. **FM como sub-tela do MENU, sem rota** (spec 5.3a), com tile no MENU e a tecla FM. Custo: nenhum no motor; uma rota nova exigiria tocar `src/navigation` (proibido).
3. **O controlador fica em `main.tsx` e não desenha nada**; a tela lê a estação. É o único jeito de a música sobreviver à troca de rota sem mexer no roteamento. Custo: um arquivo a mais (`fmStation.ts`).
4. **Sem tocar ao montar.** Hoje o player tenta tocar ao carregar e já baixa a faixa; passa a esperar o primeiro toque (o que já acontecia quando o navegador bloqueava). O primeiro toque em qualquer lugar ainda liga a rádio se ela estava ligada, como hoje. Custo: se o dono quiser que só o ▶ ligue a rádio, uma linha no desbloqueio.
5. **ADM sem controle da FM até a etapa 7:** a música continua tocando ao entrar no ADM, mas lá não há tela FM (o ADM não é console); pausa pelos controles de mídia do sistema ou voltando ao Hub. Custo: um item FM na Central do Professor, na etapa 7.
6. **Capa local `beyond-fm-cover.png` no lugar do Rotom remoto** (some um pedido externo) e **nenhum seletor 2D/3D** na FM e nos Sistemas: capa e artes são ilustrações, nenhum Pokémon vai a palco. Custo: nenhum até existir um palco.
7. **Moldura elétrica e prévia (demo) saem** (medem com `ResizeObserver`); `musicExpandedOutline.ts` e `musicProgressDemo.ts` ficam sem uso, intocados, para a etapa 8. Custo: nenhum.
8. **Rótulos de estado viram placas de jogo** (NO AR, PAUSADO, LIGANDO, CARREGANDO, TOQUE PARA OUVIR, INDISPONÍVEL); saem "SERVIDOR", "BIBLIOTECA LOCAL", "MIX DE 5 FAIXAS", "RÁDIO LIVRE · CC0". O crédito da faixa livre fica como `Town Theme por cynicmusic (licença CC0)`. Textos de recuperação e nomes acessíveis testados ficam iguais. Custo: devolver um rótulo.
9. **Volume em 14 níveis (0–65 de 5 em 5) com ◀ ▶**, no lugar do controle deslizante de 1 em 1 (o direcional não move um `range` nativo). Custo: trocar o passo.
10. **Rádio pública (1 faixa): ◀◀ e ▶▶ não aparecem** (hoje ficam apagados). Custo: devolvê-los apagados.
11. **A na faixa que já toca pausa** (como o protótipo); hoje continuava tocando. Custo: uma linha.
12. **Telinha verde: `♪ nome da faixa` no pc, só `♪` no celular** (a telinha do celular é pequena); o nome vai ao nome acessível e à FM. Custo: se o dono quiser o nome no celular, uma 2ª linha menor.
13. **Preços das profissões premium "35 $"/"40 $" viram "R$ 35,00"/"R$ 40,00"** (mesma leitura que a loja fez com "50,00 $" na etapa 5). Custo: se a moeda for outra, 3 textos.
14. **Treinamentos: os 7 tipos viram 7 páginas**; as 3 artes da galeria vão para Combate, Resistência e Velocidade; os outros 4 usam a marca de pixel. Custo: realocar artes.
15. **Opções sem preferência nova** (spec 5.3a: só as que existem); "velocidade do texto" e "voltar à tela inicial" do protótipo não entram; volume e mudo moram na FM. Custo: uma `OptionRow` a mais.
16. **Ajuda com 6 falas** (SELECT e o botão de cor, que a spec 5.3a pede e hoje faltam). Custo: nenhum.
17. **Recuperação `?fm-library=recovery` abre o MENU na FM** (depois da tela-título, se ela aparecer); em rota do ADM não abre (sem console). Custo: o link de recuperação precisa apontar para uma rota do Hub.
18. **Páginas dos Sistemas sem `DetailCard`**: a ficha da etapa 4 é para item com palco e fala; aqui é leitura longa com arte, por isso `SystemsReading` próprio com as mesmas bordas e fontes. Custo: se o dono quiser a fala do Rotom nas páginas, trocar por `DetailCard` com `children`.
19. **Quadros parados e miniaturas gerados com PIL local** (como a etapa 5); os GIFs de até 2,4 MB só carregam ao abrir a página e nunca em movimento reduzido. Custo: ~40 arquivos pequenos em `public/systems-doc/`.

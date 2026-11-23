# Etapa 1 — Base do console: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Todas as rotas do jogador passam a aparecer dentro do console da Pokédex portátil (corpo, tela, controles, MENU, tela-título, carregando, 404), com entrada por teclado/botões/toque, skins e sons — sem mudar rotas, dados nem regras.

**Architecture:** Uma casca nova só de view em `src/console/` (lógica pura testável em `.ts` + componentes `.tsx` + CSS) substitui o `HubFrame` das rotas do jogador; o `HubNavigation` continua dono do MENU (mesmo histórico `hubMenu`, mesmos destinos) mas o menu vira a tela MENU do console. As páginas antigas continuam renderizando dentro da tela até serem refeitas nas etapas 2–7; o ADM continua com a moldura antiga até a etapa 7.

**Tech Stack:** React 19, TypeScript strict, Vite 8, Vitest 4 (ambiente node, sem jsdom), Biome, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md` + `docs/direcao-de-arte-pokedex.md` (aprovada). Protótipo de referência (valores, sons, geometria, arte): `../referencias/prototipo-pokemon-beyond-hub/` (`styles.css`, `app.js`, `sfx.js`, `index.html`, `assets/titulo*.webp`). Inventário: `../inventario-hub.md`.

## Global Constraints

- Motor intocado: `api/**`, `vercel.json`, `wrangler.jsonc`, `src/player-api/**`, `src/showcase/**`, `src/navigation/**`, `.ts` não-teste de `src/features/**`, `src/visual-assets/*.ts`.
- URLs e rotas não mudam; nenhum arquivo novo em `api/`.
- CSP não muda: fontes só locais (`public/fonts/`), nenhum CDN novo.
- Paleta, tipografia, movimento e "não fazer": exatamente a `docs/direcao-de-arte-pokedex.md` (§3, §4, §7, §9). Skins: valores de `.dex[data-skin=…]` do `styles.css` do protótipo.
- Textos visíveis em português; rótulos de jogo em MAIÚSCULAS Press Start 2P; frases em DotGothic16.
- `prefers-reduced-motion`: cada animação tem a versão reduzida da DA §7.
- Contratos a manter: `export function HubMenuTrigger()`, `id="hub-global-menu"`, `data-hub-primary`, `history.state.hubMenu`, ADMIN no menu só com `status === 'admin'`, `HubModuleHeader` com `<HubMenuTrigger />` e `className="hub-module-actions"`.
- Validação de cada tarefa: `pnpm check && pnpm typecheck && pnpm test:run && pnpm check:menu-layout && pnpm exec vite build` verde.
- Não commitar lockfile; não fazer push.

## Review Focus

1. Digitar numa caixa de busca/formulário (letras w a s d z x j k c, espaço, Backspace, Shift) não pode virar comando do console; só Escape fecha. → teste em Task 3.
2. Abrir por link do WhatsApp (`/pokemon/123#hub_ticket=…`) não mostra a tela-título e não atrasa a tela pedida. → teste em Task 3.
3. Sem `localStorage`/`sessionStorage` (modo privado) o console abre normal, com skin Kanto e sons desligados. → teste em Task 3.
4. Celular estreito (360×640) e paisagem baixa: a tela nunca fica sem os botões A/B e a página inteira não rola. → verificação de prints na Task 8.
5. Sons nunca tocam antes do primeiro gesto e nunca criam `AudioContext` com o som desligado. → teste em Task 4.

---

### Task 1: Ambiente e linha de base

**Files:** nenhum arquivo do repo (só o ledger da execução).

- [ ] **Step 1: Instalar dependências**

Run (PowerShell, na pasta do repo): `corepack enable; corepack prepare pnpm@11.23.0 --activate; pnpm install --ignore-scripts --no-frozen-lockfile`
Expected: instala sem erro (aviso de engines do Node 22 é aceitável). Se falhar por causa do Node < 24.19, PARAR e pedir ao dono (não instalar Node por conta própria). Não commitar `pnpm-lock.yaml` (adicionar ao `.git/info/exclude`).

- [ ] **Step 2: Linha de base**

Run: `pnpm check; pnpm typecheck; pnpm test:run; pnpm check:menu-layout; pnpm exec vite build`
Expected: registrar no ledger o resultado de cada um (nº de testes passando). Falhas pré-existentes ficam anotadas como linha de base e não são culpa das tarefas seguintes.

- [ ] **Step 3: Prévia funciona**

Run: `pnpm dev` (em segundo plano) e abrir `http://localhost:5173/jornada?showcase=advanced`.
Expected: a Jornada da persona "Aster" aparece. Anotar a porta no ledger.

### Task 2: Fontes e tokens

**Files:**
- Create: `public/fonts/press-start-2p-400.woff2`, `public/fonts/dotgothic16-400.woff2`, `public/fonts/atkinson-hyperlegible-400.woff2`, `public/fonts/atkinson-hyperlegible-700.woff2`
- Create: `docs/licenses/console-fonts-OFL.txt` (texto da OFL 1.1 + nomes/copyright das 3 famílias)
- Create: `src/styles/fonts.css`, `src/styles/tokens.css`
- Modify: `src/main.tsx` (importar `./styles/fonts.css` e `./styles/tokens.css` antes dos demais CSS)
- Test: `src/styles/consoleFonts.test.ts`

Obter os `.woff2` dos pacotes npm `@fontsource/press-start-2p`, `@fontsource/dotgothic16`, `@fontsource/atkinson-hyperlegible` (baixar com `pnpm dlx`/`npm pack` numa pasta temporária fora do repo, subset `latin` + `latin-ext`; NÃO adicionar como dependência).

- [ ] **Step 1: Teste que falha**

```ts
// src/styles/consoleFonts.test.ts
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import fontsCss from './fonts.css?raw';
import tokensCss from './tokens.css?raw';

describe('fontes e tokens do console', () => {
  it('declara só fontes locais que existem em public/fonts', () => {
    const urls = [...fontsCss.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map((m) => m[1]);
    expect(urls.length).toBe(4);
    for (const url of urls) {
      expect(url.startsWith('/fonts/')).toBe(true);
      expect(existsSync(resolve(process.cwd(), 'public', url.slice(1)))).toBe(true);
    }
    for (const family of ['Press Start 2P', 'DotGothic16', 'Atkinson Hyperlegible']) {
      expect(fontsCss).toContain(`font-family: '${family}'`);
    }
  });
  it('tem a paleta aprovada', () => {
    for (const pair of ['--cream: #f4ecdc', '--ink: #2b2b2b', '--red: #d9433f', '--red-dark: #a92f2c',
      '--teal: #187c8d', '--gold: #9a7621', '--neon: #b026ff', '--cream-2: #e9dcc3']) {
      expect(tokensCss).toContain(pair);
    }
  });
});
```

- [ ] **Step 2: Rodar e ver falhar**

Run: `pnpm exec vitest run src/styles/consoleFonts.test.ts`
Expected: FAIL (arquivos não existem).

- [ ] **Step 3: Implementar**

`fonts.css`: 4 `@font-face` com `font-display: swap`. `tokens.css`: em `:root` os tokens da DA §3 (`--cream --cream-2 --ink --ink-2(#5d5a55) --white --red --red-dark --teal --gold --neon --neon-soft`, tela-título `--night --violet --peri(#8a86e0) --lav(#b9b2f2) --peach --mint`) e `--font-pixel: 'Press Start 2P', monospace; --font-game: 'DotGothic16', sans-serif; --font-work: 'Atkinson Hyperlegible', sans-serif;`. Os tokens de corpo/skin ficam no `console.css` (Task 5).

- [ ] **Step 4: Rodar e ver passar**

Run: `pnpm exec vitest run src/styles/consoleFonts.test.ts` → PASS. Depois a validação completa dos Global Constraints.

- [ ] **Step 5: Commit**

`git add public/fonts docs/licenses/console-fonts-OFL.txt src/styles/fonts.css src/styles/tokens.css src/styles/consoleFonts.test.ts src/main.tsx` + `git commit -m "feat(console): fontes locais e tokens da Pokédex"`

### Task 3: Lógica pura do console (entrada, cursor, tela-título, preferências)

**Files:**
- Create: `src/console/consoleInput.ts`, `src/console/cursorGrid.ts`, `src/console/titleGate.ts`, `src/console/consolePrefs.ts`
- Test: `src/console/consoleInput.test.ts`, `src/console/cursorGrid.test.ts`, `src/console/titleGate.test.ts`, `src/console/consolePrefs.test.ts`

**Interfaces (Produces):**
```ts
export type ConsoleAction = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start' | 'select' | 'skin';
export function keyToAction(key: string, opts: { editable: boolean; modifier: boolean }): ConsoleAction | null; // consoleInput.ts
export function isEditableTarget(target: EventTarget | null): boolean; // consoleInput.ts (input exceto checkbox/radio/button, textarea, select, contenteditable)
export function nextCursorIndex(current: number, action: 'up' | 'down' | 'left' | 'right', count: number, cols: number): number; // cursorGrid.ts
export function shouldShowTitle(input: { pathname: string; hash: string; alreadySeen: boolean }): boolean; // titleGate.ts
export const TITLE_SEEN_KEY = 'pokemon-beyond:title-seen';
export type SkinId = 'kanto' | 'pikachu' | 'sombra' | 'mare' | 'champion' | 'perola';
export const SKINS: readonly { id: SkinId; name: string }[]; // consolePrefs.ts, nomes: 'Kanto (clássica)','Pikachu','Sombra','Maré','Champion Neon','Pérola'
export function readSkin(storage: Storage | null): SkinId;   // padrão 'kanto'
export function writeSkin(storage: Storage | null, id: SkinId): void;
export function cycleSkin(id: SkinId, step: 1 | -1): SkinId;
export function readSoundOn(storage: Storage | null): boolean; // padrão false
export function writeSoundOn(storage: Storage | null, on: boolean): void;
export function safeStorage(kind: 'local' | 'session'): Storage | null; // null se acessar lançar exceção
```
Chaves de armazenamento: `pokemon-beyond:console-skin`, `pokemon-beyond:console-sound`.

- [ ] **Step 1: Testes que falham** (um arquivo por módulo; asserções exatas):

```ts
// consoleInput.test.ts
expect(keyToAction('ArrowUp', { editable: false, modifier: false })).toBe('up');
expect(keyToAction('w', n)).toBe('up'); expect(keyToAction('A', n)).toBe('left'); // maiúscula vale
expect(keyToAction('Enter', n)).toBe('a'); expect(keyToAction('z', n)).toBe('a'); expect(keyToAction('j', n)).toBe('a');
expect(keyToAction('Escape', n)).toBe('b'); expect(keyToAction('Backspace', n)).toBe('b'); expect(keyToAction('x', n)).toBe('b'); expect(keyToAction('k', n)).toBe('b');
expect(keyToAction(' ', n)).toBe('start'); expect(keyToAction('Shift', n)).toBe('select'); expect(keyToAction('c', n)).toBe('skin');
expect(keyToAction('q', n)).toBeNull();
// Review Focus 1: digitando num campo, só Escape conta
for (const k of ['w','a','s','d','z','x','j','k','c',' ','Backspace','Shift','Enter','ArrowUp']) expect(keyToAction(k, { editable: true, modifier: false })).toBeNull();
expect(keyToAction('Escape', { editable: true, modifier: false })).toBe('b');
expect(keyToAction('z', { editable: false, modifier: true })).toBeNull(); // Ctrl/Cmd/Alt
// (n = { editable: false, modifier: false })

// cursorGrid.test.ts  (grade de 10 itens, 2 colunas)
expect(nextCursorIndex(0, 'right', 10, 2)).toBe(1);
expect(nextCursorIndex(1, 'right', 10, 2)).toBe(1);   // não atravessa a borda
expect(nextCursorIndex(0, 'down', 10, 2)).toBe(2);
expect(nextCursorIndex(8, 'down', 10, 2)).toBe(8);    // última linha fica
expect(nextCursorIndex(9, 'down', 11, 2)).toBe(10);   // linha incompleta: vai para o último existente
expect(nextCursorIndex(3, 'down', 5, 2)).toBe(4);
expect(nextCursorIndex(0, 'up', 10, 2)).toBe(0);
expect(nextCursorIndex(0, 'left', 0, 2)).toBe(-1);    // lista vazia

// titleGate.test.ts
expect(shouldShowTitle({ pathname: '/jornada', hash: '', alreadySeen: false })).toBe(true);
expect(shouldShowTitle({ pathname: '/', hash: '', alreadySeen: false })).toBe(true);
expect(shouldShowTitle({ pathname: '/jornada', hash: '', alreadySeen: true })).toBe(false);
expect(shouldShowTitle({ pathname: '/jornada', hash: '#hub_ticket=abc', alreadySeen: false })).toBe(false); // Review Focus 2
expect(shouldShowTitle({ pathname: '/pokemon/123', hash: '', alreadySeen: false })).toBe(false);
expect(shouldShowTitle({ pathname: '/admin', hash: '', alreadySeen: false })).toBe(false);

// consolePrefs.test.ts  (Review Focus 3)
const quebrado = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } } as unknown as Storage;
expect(readSkin(null)).toBe('kanto'); expect(readSkin(quebrado)).toBe('kanto'); expect(readSoundOn(quebrado)).toBe(false);
expect(() => writeSkin(quebrado, 'sombra')).not.toThrow();
expect(readSkin(memoria({ 'pokemon-beyond:console-skin': 'nada' }))).toBe('kanto'); // valor inválido
expect(cycleSkin('perola', 1)).toBe('kanto'); expect(cycleSkin('kanto', -1)).toBe('perola');
// memoria(): Storage simples em Map, definido no próprio teste
```

- [ ] **Step 2: Rodar e ver falhar** — `pnpm exec vitest run src/console` → FAIL (módulos não existem).
- [ ] **Step 3: Implementar** os quatro módulos com as assinaturas acima (`keyToAction` usa a tabela de teclas do protótipo `app.js` linhas 1025–1031; letras comparadas em minúsculas).
- [ ] **Step 4: Rodar e ver passar** — `pnpm exec vitest run src/console` → PASS; validação completa.
- [ ] **Step 5: Commit** — `git add src/console` + `git commit -m "feat(console): entrada, cursor, tela-título e preferências (lógica pura)"`

### Task 4: Sons do console

**Files:**
- Create: `src/console/sfx.ts`
- Test: `src/console/sfx.test.ts`

**Interfaces (Produces):**
```ts
export type SfxName = 'cursor' | 'select' | 'back' | 'error' | 'start' | 'boot' | 'skin' | 'page';
export function createSfx(env: { AudioContextCtor: (new () => AudioContext) | undefined; soundOn: () => boolean }): {
  unlock(): void;          // chamado no primeiro gesto; só então pode criar o AudioContext
  play(name: SfxName): void;
};
export const sfx: ReturnType<typeof createSfx>; // instância do app: AudioContextCtor = window.AudioContext ?? webkitAudioContext, soundOn = readSoundOn(safeStorage('local'))
```
Sons: portar as notas/envelopes de `../referencias/prototipo-pokemon-beyond-hub/sfx.js` (os blips de interface, o jingle de start e o chime de boot; NÃO as músicas do FM). Ganho geral 0.22.

- [ ] **Step 1: Teste que falha** (Review Focus 5)

```ts
let criados = 0;
class FakeCtx { constructor() { criados++; } /* createOscillator/createGain/destination/currentTime/state/resume mínimos */ }
const s = createSfx({ AudioContextCtor: FakeCtx as never, soundOn: () => true });
s.play('cursor'); expect(criados).toBe(0);          // antes do gesto, nada
s.unlock(); s.play('cursor'); expect(criados).toBe(1);
const mudo = createSfx({ AudioContextCtor: FakeCtx as never, soundOn: () => false });
mudo.unlock(); mudo.play('select'); expect(criados).toBe(1); // som desligado não cria contexto
const semAudio = createSfx({ AudioContextCtor: undefined, soundOn: () => true });
expect(() => { semAudio.unlock(); semAudio.play('error'); }).not.toThrow();
```

- [ ] **Step 2:** `pnpm exec vitest run src/console/sfx.test.ts` → FAIL.
- [ ] **Step 3:** implementar `createSfx` (contexto criado preguiçosamente no primeiro `play` depois de `unlock`, só se `soundOn()`).
- [ ] **Step 4:** → PASS; validação completa.
- [ ] **Step 5:** `git add src/console/sfx.ts src/console/sfx.test.ts` + `git commit -m "feat(console): sons sintetizados desligados por padrão"`

### Task 5: Casca do console (corpo, tela, controles) e HubFrame

**Files:**
- Create: `src/console/ConsoleShell.tsx`, `src/console/useConsoleInput.ts`, `src/console/ConsoleContext.tsx`, `src/console/console.css`
- Create: `public/assets/console/` (ícones de item usados na grade de atalhos podem continuar remotos via pokesprite, como hoje)
- Modify: `src/App.tsx` (só a função `HubFrame` e o JSX de retorno das rotas do jogador; roteamento intocado)
- Test: `src/console/consoleShellContract.test.ts`

**Interfaces:**
- Consumes: Task 3 (`keyToAction`, `isEditableTarget`, `nextCursorIndex`, prefs), Task 4 (`sfx`).
- Produces:
```ts
// ConsoleContext.tsx
export type ConsoleChrome = { title: string; hints?: ReactNode; lcd?: { title: string; text: string }; green?: string };
export function useConsoleChrome(chrome: ConsoleChrome): void; // a tela atual declara barra, dicas, LCD e telinha verde
export function useConsoleSkin(): { skin: SkinId; setSkin(id: SkinId): void };
export function useConsoleSound(): { on: boolean; setOn(on: boolean): void };
// ConsoleShell.tsx
export function ConsoleShell(props: { section: HubSection | null; children: ReactNode }): JSX.Element;
```
- Regras do cursor (DOM, dentro de `#console-screen`): itens navegáveis são elementos com `data-cursor`; o contêiner da lista pode ter `data-cursor-cols="N"` (padrão 1); direções movem o foco com `nextCursorIndex` e `scrollIntoView({block:'nearest'})`; **A** = `click()` no elemento com foco (se nenhum, foca o primeiro `data-cursor`); **B** = clica no elemento `[data-console-back]` da tela, senão `history.back()`; **START** = `openMenu()` do `HubNavigation`; **SELECT** = abre o MENU na tela Ajuda; **skin** = `cycleSkin(+1)` + `sfx.play('skin')`. O foco é o cursor: `:focus-visible` desenhado como o cursor vermelho piscando da DA §7.
- Layout: computador ≥ 900px console deitado com a grade de atalhos (JORN→`destinations.journey`, DEX→`destinations.pokedex`, TIME→`/team`, BOLSA→`/jornada/inventario`, STORE→`destinations.store`, FM/OPÇ/AJUDA→MENU na tela correspondente, BENEF→`/jornada/beneficios`, MENU) e LCD + contadores; celular em pé sem a grade. Geometria, relevo, LEDs, lente e skins copiados do `styles.css` do protótipo (seções `.dex`, `.bezel`, `.glass`, `.controls`, `[data-skin]`), adaptados para classes `cs-*`. Barra da tela: título · hora (HH:MM, atualiza a cada minuto) · bateria. A página inteira não rola (`html,body{overflow:hidden}` só quando o console está montado); rola só `#console-screen`.
- `HubFrame`: para `active !== null` ou rotas `/sistemas*` e o 404, renderiza `<HubNavigation …><ConsoleShell section={active}>{children}</ConsoleShell></HubNavigation>`; para `/admin*` mantém o retorno atual (moldura antiga até a etapa 7).

- [ ] **Step 1: Teste de contrato que falha**

```ts
// consoleShellContract.test.ts — lê fontes como string (padrão do repo, ambiente node)
import appSource from '../App.tsx?raw';
import shellSource from './ConsoleShell.tsx?raw';
import cssSource from './console.css?raw';
expect(appSource).toContain('<ConsoleShell');
expect(shellSource).toContain('id="console-screen"');
expect(shellSource).toContain('data-console-action="a"');
expect(shellSource).toContain('data-console-action="b"');
expect(shellSource).toContain('data-console-action="start"');
for (const s of ['kanto','pikachu','sombra','mare','champion','perola']) expect(cssSource).toContain(`[data-skin='${s}']`);
expect(cssSource).toContain('@media (prefers-reduced-motion: reduce)');
expect(cssSource).not.toMatch(/blur\(|backdrop-filter/); // DA §9
```

- [ ] **Step 2:** `pnpm exec vitest run src/console/consoleShellContract.test.ts` → FAIL.
- [ ] **Step 3:** implementar casca, contexto, input e CSS; ligar no `HubFrame`.
- [ ] **Step 4:** teste → PASS; validação completa; abrir `/jornada?showcase=advanced`, `/pokedex`, `/pokemon` em 1440×900 e 390×844: o conteúdo antigo aparece dentro da tela, setas/A/B/START/skin respondem, digitar na busca da Pokédex não move o cursor.
- [ ] **Step 5:** `git add src/console src/App.tsx public/assets/console` + `git commit -m "feat(console): casca da Pokédex portátil nas rotas do jogador"`

### Task 6: MENU como tela do console (+ Opções e Ajuda)

**Files:**
- Modify: `src/components/HubNavigation.tsx` (marcação do painel e estado da sub-tela; lógica de histórico, preload e admin intocada)
- Create: `src/console/screens/MenuOptions.tsx`, `src/console/screens/MenuHelp.tsx`, `src/console/screens/menu.css`
- Delete: `src/components/hub-navigation.css`, `src/components/hub-navigation-pokedex-compact.css` (substituídos por `menu.css`; conferir `scripts/check-menu-layout.mjs` e ajustar a regra que lê esses arquivos para ler `menu.css`, mantendo as mesmas exigências de `.hub-menu-trigger` sem `position: fixed`)
- Test: `src/console/screens/menuContract.test.ts`

**Interfaces:**
- Consumes: Task 5 (`useConsoleChrome`, `useConsoleSkin`, `useConsoleSound`, cursor `data-cursor`), Task 3 (`SKINS`).
- Produces: `HubNavigation` exporta também `openMenuAt(view: 'main' | 'options' | 'help'): void` via o mesmo contexto do `HubMenuTrigger` (usado pela casca para SELECT e pelos atalhos OPÇ/AJUDA).
- O `<dialog id="hub-global-menu">` passa a ser desenhado **dentro de `#console-screen`** (portal para o elemento da tela) como a tela MENU do protótipo: grade 2 colunas de tiles (`data-cursor`, `data-cursor-cols="2"` no contêiner) JORNADA, POKÉDEX, BOX, CHAMPION STORE, SISTEMAS, OPÇÕES, AJUDA e ADMIN (só admin); caixa de descrição do item com foco; título da barra "MENU". Os `<a>` mantêm `href`, `data-hub-primary`, `aria-current` e o fechamento atual. FM entra na etapa 6 (não criar tile agora).
- Opções: SKIN (◀ ▶ troca, mostra o nome), SONS (LIGADO/DESLIGADO) e **POKÉMON 2D/3D** (escolha preferida;
  lê `readPokedexVisualPreference('2d')` e grava com `rememberPokedexVisualPreference` + `rememberOwnedPokemonVisualPreference`
  de `src/features/pokemon-detail/pokemonVisualPreference.ts`, motor intocado), cada um `data-cursor`. Pedido
  explícito do dono: a escolha 2D/3D tem de existir sempre — aqui como padrão e em cada ficha (etapas 2 e 3) como
  seletor ▲ ▼. Ajuda: o Rotom (caixa de diálogo DA §7.5) explica em 4 falas os controles (✚ escolher, A abrir, B voltar, START menu, SELECT ajuda, botão preto troca a cor) e um link "SISTEMAS" (`href="/sistemas"`). Textos no tom do protótipo.

- [ ] **Step 1: Teste que falha**

```ts
import nav from '../../components/HubNavigation.tsx?raw';
import help from './MenuHelp.tsx?raw';
import options from './MenuOptions.tsx?raw';
expect(nav).toContain('export function HubMenuTrigger()');
expect(nav).toContain('id="hub-global-menu"');
expect(nav).toContain("status === 'admin'");
expect(nav).toContain('data-cursor-cols="2"');
expect(nav).toContain('createPortal');
expect(help).toContain('href="/sistemas"');
expect(options).toContain('SKIN'); expect(options).toContain('SONS'); expect(options).toContain('2D/3D');
expect(options).toContain('rememberPokedexVisualPreference');
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS; validação completa (inclui `pnpm check:menu-layout` e `playerFacingProductIntegrity.test.ts` verdes); no navegador: START abre o MENU na tela, B fecha (histórico `hubMenu` volta), ADMIN não aparece no showcase, trocar a skin em Opções muda o corpo e persiste após recarregar.
- [ ] **Step 5:** `git add -A src/components src/console scripts/check-menu-layout.mjs` + `git commit -m "feat(console): MENU, Opções e Ajuda dentro da tela"`

### Task 7: Tela-título e ligar o console

**Files:**
- Create: `public/assets/console/titulo.webp`, `public/assets/console/titulo-fundo.webp` (copiados de `../referencias/prototipo-pokemon-beyond-hub/assets/`; arte SILPHWAVE usada com permissão — comentário no componente dizendo isso)
- Create: `src/console/screens/TitleScreen.tsx`, `src/console/screens/title.css`
- Modify: `src/console/ConsoleShell.tsx` (mostra a tela-título dentro da tela quando `shouldShowTitle` deu verdadeiro no boot)
- Modify: `src/main.tsx` (ler `location.pathname`/`location.hash` e `TITLE_SEEN_KEY` ANTES do `createRoot`, porque o hook de sessão limpa o `#hub_ticket`; passar o resultado por prop/contexto)
- Test: `src/console/screens/titleContract.test.ts`

**Interfaces:** Consumes Task 3 (`shouldShowTitle`, `TITLE_SEEN_KEY`, `safeStorage`), Task 4 (`sfx.unlock`, `'start'`, `'boot'`), Task 5.
Sequência (DA §7.1): arte noturna com os efeitos do protótipo (`index.html`/`styles.css` seções `.title`, `t-*`) + "PRESS START" piscando; A, START, clique ou toque → `sfx.unlock()`, `sfx.play('start')`, flash branco, logo POKÉMON BEYOND caindo (`steps(12)`, 1,3s), grava `TITLE_SEEN_KEY` na sessionStorage e mostra a rota atual. Computador: a tampa do console desliza aberta (1,1s, `cubic-bezier(.3,.05,.25,1.1)`) só nessa primeira entrada. Reduzido: corta direto com fade de 200ms.

- [ ] **Step 1: Teste que falha**

```ts
import main from '../../main.tsx?raw';
import title from './TitleScreen.tsx?raw';
expect(main).toContain('shouldShowTitle(');
expect(main.indexOf('shouldShowTitle(')).toBeLessThan(main.indexOf('createRoot('));
expect(title).toContain('/assets/console/titulo.webp');
expect(title).toContain('PRESS START');
expect(title).toContain('SILPHWAVE');
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS; validação completa; no navegador (aba anônima): `/jornada` mostra a tela-título, START liga e cai na Jornada; recarregar não mostra de novo; `/pokemon/x#hub_ticket=teste` vai direto.
- [ ] **Step 5:** `git add public/assets/console src/console src/main.tsx` + `git commit -m "feat(console): tela-título e ligar o console"`

### Task 8: Carregando, 404, Rotom e o portão de qualidade da etapa

**Files:**
- Create: `src/console/RotomDialog.tsx`, `src/console/ConfirmBox.tsx`, `src/console/screens/RouteLoading.tsx`, `src/console/screens/NotFoundScreen.tsx`, `src/console/screens/states.css`
- Modify: `src/App.tsx` (`RouteFallback` e `ProductNotFound` passam a usar as telas novas; mesmos `label`s, `data-hub-fallback`, `aria-busy`)
- Delete: `src/hub-route-fallback-v3.css` e as regras `.hub-route-fallback*` de `src/styles.css`
- Test: `src/console/screens/statesContract.test.ts`

**Interfaces (Produces, usados nas etapas 2–7):**
```ts
export function RotomDialog(props: { lines: readonly string[]; onDone?: () => void; speaker?: string /* padrão 'ROTOM' */ }): JSX.Element;
// letra a letra ~30/s; A/clique completa a fala, A de novo avança; ▼ pulando; reduzido = fala inteira; LED amarelo (classe .is-talking na casca)
export function ConfirmBox(props: { question: string; yes?: string; no?: string; onAnswer(yes: boolean): void }): JSX.Element;
// 'SIM'/'NÃO' com data-cursor; B = NÃO
```
404: Rotom diz "Bzzt! Este endereço não faz parte da versão atual do Hub." com o rótulo "ENDEREÇO INDISPONÍVEL" na barra e o link `<a href="/jornada">VOLTAR À JORNADA</a>` com `data-cursor` e `data-console-back`. Carregando: barra com o `label` atual (ex. "RETOMANDO JORNADA"), Poké Bola girando em 8 degraus; reduzido = parada com "…".

- [ ] **Step 1: Teste que falha**

```ts
import app from '../../App.tsx?raw';
import notFound from './NotFoundScreen.tsx?raw';
expect(notFound).toContain('ENDEREÇO INDISPONÍVEL');
expect(notFound).toContain('Este endereço não faz parte da versão atual do Hub.');
expect(notFound).toContain('href="/jornada"');
expect(app).toContain('<RouteLoading');
expect(app).not.toContain('hub-route-fallback-v3.css');
```

- [ ] **Step 2:** → FAIL. **Step 3:** implementar. **Step 4:** → PASS; validação completa.
- [ ] **Step 5:** `git add -A src` + `git commit -m "feat(console): Rotom, confirmação, carregando e 404"`
- [ ] **Step 6: Portão de qualidade (CLAUDE.md do dono)** — com o servidor de dev e `?showcase=advanced`, capturar em 1440×900 e 390×844 (e 360×640 e 844×390 paisagem para o Review Focus 4): tela-título, MENU, Opções, Ajuda (Rotom falando), 404, carregando (forçar com throttle), skin Sombra e Champion, e `/jornada` com o conteúdo antigo dentro da tela. Rodar `visual-review` com `art-direction-critic`, `interaction-motion-critic` e `a11y-perf-critic` sobre a **casca** (o conteúdo antigo dentro da tela é esperado até as etapas 2–7 e não conta na nota). Nota ≥ 9/10 em todos, computador e celular; abaixo disso, corrigir e reavaliar. Rodar `responsive-audit` e `motion-review`. Guardar os prints finais em `../prints/hub-etapa-1/`.

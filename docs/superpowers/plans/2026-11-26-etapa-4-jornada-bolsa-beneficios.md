# Etapa 4 — Jornada, Bolsa e Benefícios: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Jornada `/jornada` (Trainer Card, editar perfil, batalha, insígnias), o Inventário `/jornada/inventario` (a BOLSA do console) e os Benefícios `/jornada/beneficios` (o BENEF) viram telas da Pokédex portátil — mesmo conteúdo, mesmas regras, mesmo motor.

**Architecture:** As três páginas mantêm caminho, export e todas as chamadas de motor (hooks, clients, `publishPlayerPortalProfileUpdate`, compositor do cartão Zhoulia); só marcação, estado visual e CSS mudam. Peças novas compartilhadas (tela de estado, cartão de detalhe, entrada de texto, nome de placa) ficam em `src/console/`; telas em `src/console/screens/journey/`, `src/console/screens/bag/`, `src/console/screens/benefits/`. A `StatusStrip` da etapa 3 vira peça de todas as telas, sem mudar Box e Time. Benefícios ganham o servidor falso só de desenvolvimento da spec 5.7.

**Tech Stack:** React 19, TypeScript strict (`exactOptionalPropertyTypes`), Vite 8, Vitest 4 (node, sem DOM), Biome, CSS puro.

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md` (§4, §5, §5.7, §6 etapa 4) + `docs/direcao-de-arte-pokedex.md` (§3–§9). Inventário: `../inventario-hub.md` §2.1, §2.7, §2.8. Lições: `../notas-hub/etapa-3-ledger.md` (Rulings 1–4, menores adiados) e `.superpowers/sdd/2026-11-25-etapa-3-box-ficha-time/gate-fix-{1..5}.md`. Protótipo: `../referencias/prototipo-pokemon-beyond-hub/` (`SCREENS.journey`, `SCREENS.bag`, `SCREENS.benefits`, `SCREENS.detail`; CSS `.card`, `.badges`, `.row-links`, `.list`, `.row`, `.pill`, `.qty`, `.dt*`).

## Global Constraints

- Motor intocado: `api/**`, `vercel.json`, `wrangler.jsonc`, `src/player-api/**`, `src/showcase/**`, `src/navigation/**`, `.ts` não-teste existentes de `src/features/**` (inclui `journeyProfilePreview.ts`, `usePlayerPortalBattle.ts`, `usePlayerPortalLocation.ts`, `trainerCard*.ts`, `useOwnedPokemonCollection.ts`, `usePlayerPortalMoveChoices.ts`, `usePlayerPortalPokedex.ts`), `src/visual-assets/*.ts`. App.tsx: nenhuma mudança. Nenhuma API nova: tudo que aparece vem dos hooks/clients atuais e de `?showcase=advanced`.
- Arquivos e exports iguais: `src/features/journey/JourneyPage.tsx` (reexport) + `JourneyPageV2({ playerPortalSession })`; `src/features/inventory/InventoryPage.tsx` `InventoryPage()`; `src/features/benefits/BenefitsPage.tsx` `BenefitsPage()`; `ShareTrainerCardV2({ profile, coverUrl, avatarUrl, onClose })` e `ShareTrainerCardZhoulia({ profile, avatarUrl, onClose })`.
- Contrato do CI de Trainer Card (`.github/workflows/trainer-card-validation.yml`, `scripts/trainer-card-*-uat.*`): continuam existindo as classes `.journey-zhoulia-card-dialog`, `-stage`, `-png`, `-status`, `-actions`, `-download`, `-dismiss`, `-close`; o arquivo `src/features/journey/journey-trainer-card-v2.css` existe; fechar ≥ 34×34, BAIXAR PNG/FECHAR ≥ 42px de altura, sem estouro horizontal a 360×800 e 390×844, vão cartão→ações ≤ 24px.
- Links e navegação iguais: `/jornada/inventario`; `/jornada/beneficios` com `data-hub-parent="/jornada"`; parceiro `/pokemon/{instanceId}?origin=journey-lead`; golpe pendente `/pokemon/{instanceId}?focus=moves` com `data-hub-parent="/jornada"`; voltar de Bolsa e Benefícios `href="/jornada" data-nav-mode="up"` (alvo do B, `data-console-back`).
- Regras e textos iguais: idade inteira 1–150 ou vazia (mesma mensagem), limites 60/32/500/500/3 dígitos, imagem só `image/*` e ≤ 8 MB (mesmas mensagens), permissões `canEditCover`/`canEditAvatar`/`canEditCustomization`/`canEditProfile` como hoje, cartão Zhoulia exige registro completo (`Complete o registro antes de emitir: …` e abre a edição se falta foto), Benefícios: ordem ativo → expirado → revogado, relógio de 15 s, recarga ao focar; Inventário: ordem alfabética pt-BR, recarga ao focar sem perder a lista. Toda frase de estado de hoje continua existindo (no Rotom ou no leitor de tela).
- Diálogos (lição da etapa 3, desde o começo): todo menu/pergunta/entrada é `ChooseMenu`, `ConfirmBox` ou `TextEntry` (diálogo do console: `data-console-dialog`, `aria-modal="true"`, Tab preso, foco volta a quem abriu, 180 ms de guarda por `dialogGuard`); ação que descarta algo usa `defaultNo`. Ações que falam com o servidor travam por ref (`createActionLatch`). Uma só região `cs-sr role="status"` por tela, fora dos ramos de sub-tela. Recados na `StatusStrip`. ▼ "tem mais" só pela barra de dicas (`useScreenMore` → `more`). Hints do ChooseMenu aberto: "▲▼ escolher · A confirmar · B voltar". Ruling do portão (r3): no fluxo do PERFIL todas as dicas usam ✚ (inclusive o menu de cor); os menus de uma coluna das etapas 1–3 continuam com ▲▼.
- Visual: DA §3–§9 + linguagem das etapas 1–3. Cores só por tokens de `src/styles/tokens.css` (nenhum hex em CSS de tela). Press Start só em placas curtas MAIÚSCULAS (≤ 4 palavras) e sem letra acentuada (placa com acento sai em DotGothic, via `plateFont`); DotGothic ≥ 15px; nada abaixo de 9px; toque ≥ 44px; sem degradê/desfoque/sombra suave dentro da tela; rótulos em português com acento. Telas baixas por `#console-screen[data-short]` (nunca `@media` da janela); `data-short` não muda com campo de texto focado (G10). Nada encosta na moldura: o pé do conteúdo respeita `--bezel-pb` (não mexer em `.cs-bezel`). Nada cortado a 320×568, 360×640, 390×844, 844×390 e 1440×900.
- 2D/3D: onde um Pokémon é posto em palco, há escolha 2D/3D. Nesta etapa só o parceiro aparece, como retrato (sprite de pixel `OwnedSprite`), e A nele abre a ficha, que tem o 2D/3D (ver Decisões).
- CSS em testes via `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })` + `test.css.include` (vite.config.ts) só com o que o teste lê; TSX via `?raw`; sem `node:fs`/`process` em testes; regex com escapes `\u0300-\u036f`, nunca marcas combinantes literais.
- Scripts só via `corepack pnpm@11.23.0 <script>`. Validação de cada tarefa: `check`, `typecheck`, `test:run`, `check:menu-layout`, `exec vite build` verdes. Máquina lenta: suíte inteira em segundo plano.
- Sem push, sem lockfile, sem baixar nada, não ler `.env*`. Commits pequenos com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Editar perfil com entrada ruim: idade `0`, `151`, `12a`, só espaços nos textos (vira `null`), e A + clique + Enter no SALVAR no mesmo tick — uma requisição só; erro do servidor mantém o rascunho e a sub-tela de edição. → testes em Task 5 (`customizationFromDraft`, `sanitizeAge`, `draftChanged`, contrato do latch).
2. Benefício TIMED que vence com a tela aberta vira EXPIRADO, desce na ordem e baixa ATIVOS; `expiresAt: null`; REVOKED com `currentlyActive: true` é revogado; o tique de 15 s não faz o leitor de tela falar de novo. → testes em Task 3 (`benefitRows`, `benefitCounts`, `benefitsAnnouncement`).
3. Quantidades estranhas na Bolsa: `"18446744073709551615"`, `"0"`, `"abc"` (mostra cru, fica fora do TOTAL) e nome longo sem espaço não estoura a 320. → testes em Task 2 (`bagQuantityLabel`, `bagTotal`, contrato de `overflow-wrap`).
4. Jornada sem sessão (`loading`, `unauthenticated`, `invalid_ticket`, `ineligible`, `unavailable`) e perfis incompletos (sem parceiro, sem insígnias, sem `publicVerificationId`, batalha sem combatente ativo ou `displayName: null`) nunca quebram e nunca oferecem ação que exige sessão. → testes em Task 4 (`journeyStrip`, `journeyActions`, `battleSide`).
5. Foco nos diálogos: B/Escape com o campo focado só sai do campo; o Trainer Card fecha com B e devolve o cursor ao botão; fechar qualquer diálogo devolve a rolagem. → contrato em Task 5 e Task 6 + conferência no navegador.

---

### Task 1: Peças compartilhadas da etapa 4

**Files:**
- Modify: `src/console/screens/collection/StatusStrip.tsx` (kinds novos + classe base), `src/console/screens/collection/owned-parts.css` (regras comuns passam para a classe base; Box e Time ficam iguais), `src/styles/tokens.css` (`--accent-blue: #2b9be0`, o azul dos botões A da DA §3 — único token novo)
- Create: `src/console/plateFont.ts`, `src/console/screens/ScreenState.tsx`, `src/console/screens/DetailCard.tsx`, `src/console/screens/stage4-shared.css`
- Test: `src/console/plateFont.test.ts`, `src/console/screens/stage4SharedContract.test.ts`

**Interfaces (Produces):**
```ts
// plateFont.ts — placa com letra acentuada (À–ÿ) sai em DotGothic (lição E7/F5); "POKé" é a única exceção
export function plateFont(text: string): 'pixel' | 'game';
export function plateClass(text: string): string; // 'cs-plate' ou 'cs-plate is-game'
// StatusStrip.tsx
export type StripKind = 'box' | 'team' | 'bag' | 'benefits' | 'journey';
// raiz: className `cs-strip ${kind}-strip …`; o resto da API (message, error, counters, aside, dockCeiling) igual
// ScreenState.tsx — estado de tela do console (carregando, sem sessão, indisponível, vazio)
export function ScreenState(props: { plate: string; mark: 'ball' | 'question'; lines: readonly string[]; action?: { label: string; lcd: string; onPress(): void } }): JSX.Element;
// DetailCard.tsx — o `.dt` do protótipo: cartão com arte, nome, pílula, fatos e caixa do Rotom
export function DetailCard(props: { category: string; art: ReactNode; name: string; pill?: { label: string; tone: 'on' | 'off' | 'error' }; facts: readonly { term: string; value: string }[]; lines: readonly string[] }): JSX.Element;
```
`ScreenState`: bola/? em pixel + placa (`plateClass`) + `RotomDialog lines`; a ação (se houver) é um botão `data-cursor` com `data-lcd`. `DetailCard`: lista de fatos `<dl>` toda em DotGothic 15px (F5), arte numa caixa 3px ink com `image-rendering: pixelated` só para `.png`.

- [ ] Step 0: `git fetch origin && git merge origin/main` (spec 5.9). Mudança do parceiro em `JourneyPageV2.tsx`, `InventoryPage.tsx`, `BenefitsPage.tsx`, `ShareTrainerCard*.tsx` ou nos CSS delas → anotar no relatório para levar às telas novas nas Tasks 2–6. Conflito em arquivo de motor: parar e perguntar.
- [ ] Step 1: testes que falham — `plateFont('BOLSA')='pixel'`, `('BENEFÍCIOS')='game'`, `('POKéMON')='pixel'`, `('FALTA DECIDIR')='pixel'`; contrato: `StatusStrip.tsx` contém `cs-strip` e o tipo `StripKind` com os 5 kinds; `owned-parts.css` tem bloco `.cs-strip` com `min-height`; Box e Team continuam passando `kind="box"`/`kind="team"`; `ScreenState.tsx` usa `RotomDialog` e o botão de ação tem `data-cursor`; e o teste de paleta/fonte que vale para a etapa inteira: nenhum `#[0-9a-f]{3,8}` nos CSS de `src/console/screens/{journey,bag,benefits}/*.css` e `stage4-shared.css`, e nenhum bloco (o mais interno `[^{}]*\{[^{}]*\}`) com `var(--font-game)` e `font-size` < 15px.
- [ ] Step 2: rodar `corepack pnpm@11.23.0 test:run src/console/plateFont.test.ts src/console/screens/stage4SharedContract.test.ts` → FAIL (módulos não existem).
- [ ] Step 3: implementar. Mover para `.cs-strip`/`.strip-status`/`.strip-text` só as regras idênticas entre `.box-strip` e `.team-strip`; o que é de cada um fica onde está.
- [ ] Step 4: testes → PASS; validação completa; no navegador (`?showcase=advanced`) a Box e o Time a 1440×900 e 320×568 iguais aos prints `../prints/hub-etapa-3-r6/` 01, 08, 19, 27 (parada e com recado).
- [ ] Step 5: commit `feat(console): peças da etapa 4 (faixa comum, tela de estado, cartão de detalhe, fonte da placa)`.

### Task 2: BOLSA (Inventário) como tela do console

**Files:**
- Modify: `src/features/inventory/InventoryPage.tsx` (marcação; o `useEffect` de carga/recarga e o `getPlayerPortalInventory` iguais)
- Create: `src/console/screens/bag/bagView.ts`, `src/console/screens/bag/bag-screen.css`
- Delete: `src/features/inventory/inventory-page.css`
- Test: `src/console/screens/bag/bagView.test.ts`, `src/console/screens/bag/bagContract.test.ts`

**Interfaces:** Consumes Task 1 (`StatusStrip kind="bag"`, `StripCount`, `ScreenState`, `DetailCard`), `screenMemory`, `screenTransition`/`shrinkTo`, `useScreenMore`, `useConsoleChrome`. Produces:
```ts
export type BagRow = { id: string; name: string; slug: string; quantity: string; icon: string | null; aria: string };
export function bagQuantityLabel(quantity: string): string; // BigInt → toLocaleString('pt-BR'); inválido → cru (igual a hoje)
export function bagTotal(items: readonly PlayerPortalInventoryItem[]): string; // soma só os BigInt válidos, pt-BR
export function bagItemIcon(slug: string): string | null; // só os 13 ícones locais de /assets/console/icons (poke-ball→ball-poke.png, great-ball, master-ball, potion→medicine-potion.png, lucky-egg, thunder-stone, escape-rope, bicycle, town-map, poke-flute, devon-scope, rotom-catalog); resto null
export function bagRows(items: readonly PlayerPortalInventoryItem[]): BagRow[]; // ordem displayName localeCompare 'pt-BR'; aria "{nome}, {qtd} unidades"
export function bagItemLines(row: BagRow): string[]; // ["Você tem {qtd} × {nome} na Bolsa."]
export function bagStatePlate(status: 'loading' | 'unauthenticated' | 'unavailable' | 'empty'): { plate: string; mark: 'ball' | 'question'; lines: string[] };
```
Textos de estado (exatos, de hoje): `Sincronizando inventário oficial…`, `Sua sessão não está ativa. Abra o Hub novamente pelo acesso do bot.`, `Não foi possível consultar o inventário agora.`, `Nenhum item registrado no inventário.`; placas `SINCRONIZANDO`, `SEM SESSÃO`, `INDISPONÍVEL`, `BOLSA VAZIA`.
Layout (protótipo `SCREENS.bag`, sem bolsos — ver Decisões): barra `BOLSA`; faixa com `StripCount` ITENS {n} e TOTAL {soma}; lista de linhas `.row` (ícone local ou o saquinho de pixel em CSS, nome DotGothic 17, código `itemSlug` DotGothic 15, `×{qtd}` Press Start à direita), `data-cursor-cols="1"` (2 colunas a partir de 720px de contêiner); A numa linha abre a sub-tela `item` (`subview: 'item'`, título `BOLSA`) com `DetailCard` (categoria `ITEM`, fatos QUANTIDADE e CÓDIGO, `bagItemLines`), crescendo da linha; B encolhe e devolve o cursor à linha (`screenMemory('bag')`). Voltar: `<a href="/jornada" data-nav-mode="up" data-console-back className="cs-sr" tabIndex={-1}>VOLTAR À JORNADA</a>`. `h1.cs-sr` "Inventário"; a frase "Itens e quantidades sincronizados com o estado oficial do RPG." no LCD da tela. Chrome: `green: 'BOLSA'`, `minis.left = 'ITENS {n}'`, dicas `✚ escolher · A ver · B voltar` (no item: `B voltar`).
- [ ] Step 1: testes — `bagQuantityLabel('18446744073709551615')='18.446.744.073.709.551.615'`, `('abc')='abc'`, `('0')='0'`; `bagTotal` com `'42','18','abc'` = `'60'`; `bagRows` ordena "Água Fresca" antes de "Ultra Ball" e mantém `id`; `bagItemIcon('poke-ball')` termina em `ball-poke.png`, `('full-heal')=null`; todo ícone devolvido existe (`import.meta.glob('/public/assets/console/icons/*.png')`); contrato: página contém `getPlayerPortalInventory`, `visibilitychange`, `href="/jornada"`, `data-nav-mode="up"`, `role="status"` uma vez, não contém `HubModuleHeader` nem `inventory-page.css`; `bag-screen.css` com `overflow-wrap: anywhere` no nome.
- [ ] Step 2: RED (`corepack pnpm@11.23.0 test:run src/console/screens/bag`).
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação; navegador `/jornada/inventario?showcase=advanced` nos 5 tamanhos (lista, item, voltar com cursor no item) e sem showcase (estado INDISPONÍVEL).
- [ ] Step 5: commit `feat(bolsa): Inventário como tela BOLSA do console`.

### Task 3: Benefícios + servidor falso de desenvolvimento

**Files:**
- Modify: `src/features/benefits/BenefitsPage.tsx` (marcação; `getOwnBenefits`, relógio de 15 s, recarga ao focar iguais), `vite.config.ts` (proxy só com `MOCK_PORTAL=1` em `serve`)
- Create: `src/console/screens/benefits/benefitsView.ts`, `src/console/screens/benefits/benefits-screen.css`, `scripts/devMockPortalData.mjs`, `scripts/dev-mock-portal.mjs`
- Delete: `src/features/benefits/benefits-page.css` (e os ícones Kenney remotos: a página deixa de usar raw.githubusercontent)
- Test: `src/console/screens/benefits/benefitsView.test.ts`, `src/console/screens/benefits/benefitsContract.test.ts`, `scripts/dev-mock-portal.test.mjs`

**Interfaces:** Consumes Task 1, `benefitDisplayState`, `benefitPresentation`, `remainingTimeLabel` (motor). Produces:
```ts
export type BenefitRow = { key: string; name: string; description: string; state: 'active' | 'expired' | 'revoked'; statusLabel: 'ATIVO' | 'EXPIRADO' | 'REVOGADO'; modelLabel: 'Vantagem permanente' | 'Vantagem temporária'; registered: string; validity: string; remaining: string; art: string };
export function benefitDate(iso: string): string; // = formattedDate de hoje (pt-BR, dd mmm aaaa, '—' se inválida)
export function benefitValidity(b: PlayerBenefit): string; // = endLabel de hoje
export function benefitArt(kind: 'xp' | 'luck' | 'other'): string; // xp '/champion-store/double-xp.jpg', luck '/champion-store/blessing-luck.jpg', other '/assets/console/icons/hold-item-lucky-egg.png'
export function benefitRows(benefits: readonly PlayerBenefit[], now: number): BenefitRow[]; // ordem ativo, expirado, revogado; depois entitlementKey localeCompare 'pt-BR'
export function benefitCounts(rows: readonly BenefitRow[]): { active: string; total: string }; // padStart(2,'0')
export function benefitsAnnouncement(rows: readonly BenefitRow[]): string; // "{n} ativos de {t}": muda só quando estado muda, não com o tempo restante
export function benefitsStatePlate(status: 'loading' | 'unauthenticated' | 'unavailable' | 'empty'): { plate: string; mark: 'ball' | 'question'; lines: string[] };
// scripts/devMockPortalData.mjs
export const MOCK_SCENARIOS: readonly ['list', 'empty', 'unauthenticated', 'unavailable'];
export function mockBenefitsResponse(scenario: string, now: number): { status: number; body: unknown };
```
Frases de estado (exatas, de hoje, como linhas do Rotom): `Consultando seu registro…` + `Verificando as vantagens da sua conta.`; `Sua sessão expirou.` + `Abra novamente o Hub pelo comando /hub no WhatsApp para consultar seus benefícios.`; `Não foi possível confirmar seus benefícios.` + `O servidor está indisponível ou ainda não oferece essa consulta. Nenhuma vantagem foi marcada como ausente.` (ação `TENTAR NOVAMENTE` → `window.location.reload()`); vazio `Nenhuma vantagem registrada por enquanto.` + `Quando uma concessão oficial for confirmada, ela aparecerá aqui. Itens e Pokémon entregues são consultados nas suas respectivas coleções.` Placas: `CONSULTANDO`, `SEM SESSÃO`, `SEM CONEXÃO`, `NADA AINDA`.
Layout (protótipo `SCREENS.benefits` + `detail`): barra `BENEFÍCIOS` (a barra é ≥ 12px, acento permitido como POKÉDEX); faixa com `StripCount` ATIVOS e REGISTRADOS; lista `.row` (miniatura da arte, nome DotGothic 17, `modelLabel` DotGothic 15, pílula ATIVO teal / EXPIRADO cinza / REVOGADO vermelho); nota em DotGothic 15 ao fim: "O status de cada vantagem é confirmado pela API do jogo. Benefícios expirados ou revogados permanecem visíveis."; A abre a sub-tela `benefit` com `DetailCard` (categoria `modelLabel`, arte, pílula, fatos Registrado em / Validade / Tempo restante, Rotom com a descrição), crescendo da linha; B encolhe e devolve o cursor. Voltar igual à Bolsa (`href="/jornada" data-nav-mode="up" data-console-back`). `h1.cs-sr` "Meus Benefícios". Chrome: `green: 'BENEF'`, `minis.left = 'ATIVOS {n}'`, dicas como a Bolsa. A região `role="status"` recebe `benefitsAnnouncement` (não o relógio).
Servidor falso (spec 5.7): `node scripts/dev-mock-portal.mjs` ouve `127.0.0.1:${MOCK_PORTAL_PORT ?? 8788}`, responde `GET /api/hub/player/benefits` com `mockBenefitsResponse(cenário atual, Date.now())` e troca o cenário com `POST /__mock/benefits?scenario=…`; cenário `list` = XP_2X TIMED ativo (vence em 6 dias), CAPTURE_LUCK_2X PERMANENT ativo, um terceiro `SAVE_ASH` REVOKED. `vite.config.ts` vira `defineConfig(({ command }) => …)` com `server.proxy['/api/hub/player/benefits']` só quando `command === 'serve' && process.env.MOCK_PORTAL === '1'` (se o typecheck não conhecer `process`, `declare const process: { env: Record<string, string | undefined> }` no próprio arquivo; nunca `loadEnv`, que lê `.env*`). Nada em `api/`.
- [ ] Step 1: testes — `benefitRows` com relógio antes e depois do `expiresAt` (ativo → expirado e desce); REVOKED + `currentlyActive:true` → `revoked`; `expiresAt:null` TIMED → validade `Prazo não informado`; `benefitCounts` `'02'/'03'`; `benefitsAnnouncement` igual para `now` e `now + 15_000` sem mudança de estado; `benefitArt` aponta para arquivos que existem (`import.meta.glob('/public/champion-store/*.jpg')` e ícones); `scripts/dev-mock-portal.test.mjs`: para cada cenário, `getOwnBenefits(fetcherFalso)` dá `authenticated` (3), `authenticated` (0), `unauthenticated`, `unavailable`; contrato: página contém `getOwnBenefits`, `15_000`, `visibilitychange`, `window.location.reload`, `href="/jornada"`, não contém `raw.githubusercontent`, `HubModuleHeader`, `benefits-page.css`; `vite.config.ts` (`?raw`) contém `MOCK_PORTAL` e `command === 'serve'`.
- [ ] Step 2: RED.
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação (o `vite build` não pode conter o proxy nem o mock); navegador com `MOCK_PORTAL=1` + mock rodando: os 4 cenários nos 5 tamanhos; detalhe; deixar a tela aberta com um benefício vencendo em 1 min (cenário ajustado só no mock) e ver EXPIRADO sem recarregar.
- [ ] Step 5: commit `feat(beneficios): Benefícios como tela do console e servidor falso de desenvolvimento`.

### Task 4: Jornada — licença, abas, ações e batalha

**Files:**
- Modify: `src/features/journey/JourneyPageV2.tsx` (marcação; mesmos hooks e cálculos de `profile`, `presentation`, permissões, `openTrainerCard`; o editor sai nesta tarefa e volta na Task 5)
- Create: `src/console/screens/journey/journeyView.ts`, `JourneyLicense.tsx`, `JourneyBattle.tsx`, `journey-screen.css`
- Delete: `src/features/journey/journey-page.css`, `journey-page-review-fixes.css`, `journey-uat-polish.css`, `journey-benefits-entry.css`
- Test: `src/console/screens/journey/journeyView.test.ts`, `journeyContract.test.ts`

**Interfaces:** Consumes Task 1 (`StatusStrip kind="journey"`, `StripCount`, `plateClass`), `OwnedSprite`, `hpTone` (teamView), `useStickyHeads`, `useScreenMore`, `screenMemory`. Produces:
```ts
export type JourneyTab = 'CARD' | 'SOBRE' | 'REGISTRO';
export function journeyTabs(hasPersonal: boolean): readonly JourneyTab[]; // SOBRE só com dados pessoais (como o <details> de hoje)
export function professionLabel(value: TrainerProfession | null | undefined): string | null; // tabela de hoje
export function displayValue(value: string | number | null, fallback: string): string;
export function locationLabel(location: PlayerPortalLocation): string;
export function hasPokedexRecord(seen: string, caught: string): boolean;
export function missingTrainerCardLabel(field: TrainerCardMissingField): string;
export function journeyStrip(session: PlayerPortalBrowserSessionState['status'], level: number | null): { label: string; value: string; message: string | null }; // autenticado: NV/{nível}, sem recado; demais: os rótulos/subtítulos de `sessionPresentation` de hoje como recado
export type JourneyAction = { id: 'card' | 'edit' | 'bag' | 'benefits' | 'moves' | 'battle'; plate: string; detail: string; href?: string; parent?: '/jornada'; attention?: boolean };
export function journeyActions(input: { cardLabel: string | null; isZhoulia: boolean; canEditProfile: boolean; pending: { count: number; pokemon: string; move: string; instanceId: string; blocked: boolean } | null; battle: { turn: number; type: PlayerPortalBattle['battleType'] } | null }): JourneyAction[];
export function battleSide(c: PlayerPortalBattleCombatant | undefined): { name: string; line: string; hp: { current: number; max: number } | null }; // undefined → '—' e 'Sem combatente ativo'
export function battleTypeLabel(t: PlayerPortalBattle['battleType']): string; // WILD SELVAGEM · NPC TREINADOR · PVP JOGADOR
export function battleStatusLabel(s: PlayerPortalBattle['status']): string; // tabela em português (CRIADA, EM ANDAMENTO, RESOLVENDO TURNO, VITÓRIA, DERROTA, FUGA, EMPATE, CANCELADA)
```
`journeyActions` (ordem): `moves` (atenção, placa `FALTA DECIDIR`, detalhe `{n} decisão|decisões de golpe · {pokemon} quer aprender {move}` ou `Finalize a batalha ativa para alterar o moveset`, href `?focus=moves`, parent), `battle` (placa `BATALHA ATIVA`, detalhe `Turno {n} · {tipo}`), `card` (placa = `getTrainerCardActionLabel`, detalhe `Gerar a versão oficial em PNG` | `Abrir a versão oficial para compartilhar`; só com `publicVerificationId`), `edit` (placa `EDITAR PERFIL`, só com `canEditProfile` — a página só a desenha a partir da Task 5), `bag` (placa `BOLSA`, detalhe `Consultar itens e quantidades do registro oficial`, `/jornada/inventario`), `benefits` (placa `MEUS BENEFÍCIOS` → `plateFont` = DotGothic, detalhe `Consulte suas vantagens ativas e seu histórico`, `/jornada/beneficios`, parent).
Layout (protótipo `SCREENS.journey`): barra `JORNADA`; faixa `journey` com `journeyStrip`; à esquerda (contêiner ≥ 720px) ou em cima, a licença `.card` com cor do perfil (`data-profile-accent` → `--license-accent`: teal `--teal`, gold `--gold`, violet `--violet`, crimson `--red-dark`, blue `--accent-blue`), abas `CARD · SOBRE · REGISTRO` (`role="tablist"`, ◀▶ com `data-cursor-adjust="x"`, `aria-controls` em ids que existem, aba lembrada em `screenMemory('journey')`): CARD = topo POKÉMON LEAGUE / TRAINER REGISTRATION LICENSE / PKM, capa (imagem ou pauta), foto (ou bola), nome DotGothic 20 (`h1#journey-trainer-name`), `— {título}`, profissão, ID PÚBLICO, fatos REGIÃO/LOCAL/PONTOS (`<dl>` DotGothic), parceiro (link `?origin=journey-lead`, `OwnedSprite max={2}`, apelido, Nv; `aria-label` de hoje), insígnias (`assetUrl` → img; senão as 8 formas `clip-path` de hoje por `badge-{key}`, apagada quando não conquistada; `aria-label` "{nome}: conquistada|não conquistada"), rodapé ESPÉCIES/POKÉMON/TIME (só os não nulos) e `POKÉMON TRAINER REGISTRY · {ID | REGISTRO AUTENTICADO | SEM SESSÃO}`; SOBRE = Idade/Altura/Aparência atual/Descrição com os padrões de hoje (`Não informada`, `Nenhuma aparência descrita ainda.`, `Nenhuma descrição adicionada ainda.`); REGISTRO = Região de origem, Localização atual (`Carregando…`), Time ativo, Pokémon possuídos, Espécies registradas, Pontos de progressão, e ROTAS PRÓXIMAS (destino + DISPONÍVEL/BLOQUEADA). Ao lado/embaixo, a coluna de ações (`.row-links` do protótipo: placa + detalhe DotGothic 15 + ícone local), cursor em lista. Batalha: sub-tela `battle` (`subview`, título `BATALHA`, B por botão `cs-sr data-console-back`): oponente em cima à direita e o seu embaixo à esquerda (placa de nome, Nv, barra PS com `hpTone`, PS x/y, condições), golpes 2×2 com PP (`PP —` quando nulo), cabeçalho `TURNO {n} · {tipo}` e `battleStatusLabel`, Rotom `Continue a batalha pelo WhatsApp.` (sem sprites: o motor não dá a espécie dos combatentes). O botão do cartão abre o `ShareTrainerCardV2` de hoje (a moldura muda na Task 6). Erros de imagem/cartão (`imageError ?? trainerCardError`) viram recado de erro na faixa. Chrome: `green: 'JORNADA'`, `minis = { left: '{espécies}/{total da Pokédex}', right: 'Nv{nível}' }` quando há sessão, dicas `✚ escolher · A abrir · START menu` (aba: `◀ ▶ aba`).
- [ ] Step 1: testes — `journeyTabs(false)` = CARD, REGISTRO; `journeyStrip('invalid_ticket', null).message` = `Este link expirou ou já foi utilizado`, `('authenticated', 73)` = NV/73 sem recado; `journeyActions` sem `publicVerificationId`/pendente/batalha = só bag e benefits; com pendente bloqueado → detalhe de batalha; 2 pendentes → "2 decisões de golpe"; `battleSide(undefined)`; `battleSide` com `displayName:null` e `conditions:[]` → nome `—`, linha com `OK`; `professionLabel('COLECIONADOR_TCG')='Colecionador — TCG'`; contrato: página contém `usePlayerPortalLocation`, `usePlayerPortalBattle`, `useOwnedPokemonCollection`, `usePlayerPortalMoveChoices`, `usePlayerPortalPokedex`, `createJourneyProfileView`, `TRAINER_CARD_EMITTED_EVENT`, `?origin=journey-lead`, `/jornada/inventario`, `/jornada/beneficios`, `data-hub-parent="/jornada"`, `?focus=moves`, um só `role="status"`; não contém `HubModuleHeader`, `<details`, os 4 CSS apagados, nem `raw.githubusercontent`.
- [ ] Step 2: RED.
- [ ] Step 3: implementar (funções puras saem do `.tsx` para `journeyView.ts` com a mesma lógica).
- [ ] Step 4: GREEN; validação; navegador `/jornada?showcase=advanced` nos 5 tamanhos: 3 abas, ações, parceiro → ficha → B volta à Jornada, golpe pendente, batalha, cartão abre; sem showcase (estado `unavailable`: faixa com recado, licença com padrões, sem ações de sessão).
- [ ] Step 5: commit `feat(jornada): licença, abas, ações e batalha como telas do console`.

### Task 5: Jornada — editar perfil como escolhas de jogo

**Files:**
- Modify: `src/features/journey/JourneyPageV2.tsx` (mesma `saveProfileCustomization`, `updatePlayerPortalProfileCustomization`, `publishPlayerPortalProfileUpdate`, `useImagePreview`; trava por ref)
- Create: `src/console/TextEntry.tsx` (+ estilos em `src/console/screens/states.css`), `src/console/screens/journey/profileDraft.ts`, `src/console/screens/journey/JourneyEdit.tsx`
- Test: `src/console/screens/journey/profileDraft.test.ts`, `src/console/textEntryContract.test.ts`, acréscimos em `journeyContract.test.ts`

**Interfaces:** Consumes Task 4 (`journeyActions` com `edit`), `ChooseMenu`, `ConfirmBox`, `useConsoleDialog`, `createActionLatch`. Produces:
```ts
// profileDraft.ts — mesma lógica de hoje, fora do .tsx
export type ProfileCustomizationDraft = { title: string; bio: string; appearance: string; age: string; height: string; accent: PlayerPortalProfileCustomization['accent'] };
export const PROFILE_ACCENTS: ReadonlyArray<{ id: PlayerPortalProfileCustomization['accent']; label: string }>; // VERDE, OURO, VIOLETA, CARMESIM, AZUL
export const PROFILE_LIMITS: { title: 60; height: 32; appearance: 500; bio: 500 };
export function customizationDraft(value: PlayerPortalProfileCustomization): ProfileCustomizationDraft;
export function customizationFromDraft(draft: ProfileCustomizationDraft): PlayerPortalProfileCustomization | null; // null = idade inválida
export function sanitizeAge(raw: string): string; // replace(/[^0-9]/g,'').slice(0,3)
export function draftChanged(a: ProfileCustomizationDraft, b: ProfileCustomizationDraft): boolean;
export type ProfileRowId = 'title' | 'age' | 'height' | 'appearance' | 'bio' | 'accent' | 'cover' | 'avatar';
export function profileRows(input: { canEditCustomization: boolean; canEditCover: boolean; canEditAvatar: boolean }): ProfileRowId[];
// TextEntry.tsx — diálogo do console para digitar
export function TextEntry(props: { label: string; value: string; multiline?: boolean; maxLength?: number; inputMode?: 'numeric' | 'text'; placeholder?: string; sanitize?(raw: string): string; onDone(value: string): void; onCancel(): void }): JSX.Element;
```
Sub-tela `edit` (`subview`, título `PERFIL`): frase do Rotom "Nome, região, nível e progresso continuam ligados ao registro oficial."; linhas com cursor (rótulo DotGothic via `plateFont` + valor atual do rascunho ou `—`): TÍTULO PÚBLICO, IDADE, ALTURA, APARÊNCIA ATUAL, DESCRIÇÃO / BIO, COR DO PERFIL (só `canEditCustomization`), ALTERAR BANNER (só `canEditCover`), FOTO DE PERFIL (só `canEditAvatar`); texto → `TextEntry` (campo Atkinson 16px, mesmos `maxLength`/`placeholder`/`inputMode` de hoje; Enter no campo de uma linha = OK; Escape sai do campo, B depois = VOLTAR sem aplicar); cor → `ChooseMenu` das 5 cores (a atual marcada no `detail`); banner/foto = `<label data-cursor>` com `<input type="file" accept="image/*" className="cs-sr">` e os `aria-label` de hoje (`Alterar imagem de capa`, `Alterar foto de perfil`). Pé: `SALVAR PERFIL` (`SALVANDO…` e desabilitado durante a gravação; valida a idade antes — erro na faixa, sem diálogo; válido → `ConfirmBox` "Salvar o perfil?") e `DESCARTAR` (`ConfirmBox defaultNo` "Descartar as mudanças?"); B com mudanças = o mesmo DESCARTAR; sem mudanças, B volta. Sucesso: volta à licença e a região de status diz "Perfil salvo."; erros (textos de hoje) na faixa em tom de erro, rascunho e sub-tela ficam. Sem `canEditCustomization` (Zhoulia sem sessão): só banner/foto, sem SALVAR. `openTrainerCard` com foto faltando abre esta sub-tela (como hoje abria a edição). Dicas `✚ escolher · A mudar · B voltar`.
- [ ] Step 1: testes — `customizationFromDraft` com idade `''`→`age:null`, `'0'`/`'151'`→`null`, `'150'`→150, título `'   '`→`title:null`; `sanitizeAge('12a3')='123'`, `('1234')='123'`; `draftChanged` falso após `customizationDraft(x)` duas vezes; `profileRows({false,true,true})` = cover, avatar; contrato: `JourneyEdit.tsx`/página contêm `createActionLatch`, `defaultNo`, `updatePlayerPortalProfileCustomization`, `publishPlayerPortalProfileUpdate`, `accept="image/*"`, `Use uma idade inteira entre 1 e 150, ou deixe o campo vazio.`, `Abra novamente o Hub pelo WhatsApp para salvar o perfil.`, `Não foi possível salvar a personalização agora.`; `TextEntry.tsx` contém `useConsoleDialog`, `aria-modal="true"`, `data-console-dialog`, e o campo não tem `data-cursor`.
- [ ] Step 2: RED.
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação; navegador `?showcase=advanced` (a personalização grava no sessionStorage do showcase): mudar cada campo, idade inválida, cor, banner e foto, salvar (licença atualizada), descartar com NÃO e com SIM, A+Enter rápido no SALVAR (uma gravação), digitar "a", "s", "b" num campo sem disparar atalhos, nos 5 tamanhos (teclado do celular: emular 390×844 e conferir que `data-short` não muda com o campo focado).
- [ ] Step 5: commit `feat(jornada): editar perfil como escolhas de jogo`.

### Task 6: Trainer Card na moldura do console

**Files:**
- Modify: `src/features/journey/ShareTrainerCardV2.tsx`, `src/features/journey/ShareTrainerCardZhoulia.tsx` (só a moldura: o cartão, o compositor e os textos de emissão iguais), `src/features/journey/journey-trainer-card-v2.css` (saem as regras de fundo/diálogo/fechar e `body:has(...) .hub-menu-trigger`; ficam as do cartão), `journey-trainer-card-v2-reference-fixes.css` e `journey-trainer-card-zhoulia.css` (idem)
- Create: `src/console/screens/journey/TrainerCardFrame.tsx`, `src/console/screens/journey/trainer-card-frame.css`
- Test: `src/console/screens/journey/trainerCardFrameContract.test.ts`

**Interfaces:** Consumes `useConsoleDialog`. Produces:
```ts
export function TrainerCardFrame(props: { label: string; dialogClassName: string; onClose(): void; closeClassName: string; children: ReactNode }): JSX.Element;
// <div className="journey-card-v2-backdrop cs-card-frame" data-console-dialog=""> <dialog open aria-modal="true" className={dialogClassName} aria-label={label}>
//   <button className={closeClassName} data-cursor="" data-console-back="" aria-label="Fechar Trainer Card"> + children
```
Dentro de `#console-screen` a moldura cobre a tela do console (`position: absolute; inset: 0`, fundo `--paper` pautado, sem desfoque); fora dele (página de UAT) `position: fixed` na janela. O cartão Kanto encaixa na largura da tela do console (escala por contêiner, sem corte nos 5 tamanhos); o Zhoulia mantém o PNG e as ações BAIXAR PNG / FECHAR como botões do console (`data-cursor`). Foco entra no FECHAR (Kanto) ou na primeira ação pronta (Zhoulia), Tab preso, B/Escape fecha e o cursor volta ao botão do cartão; o `keydown` de Escape na janela fica (UAT fora do console). Dicas enquanto aberto: `A baixar · B fechar` (Zhoulia pronto) ou `B fechar`.
- [ ] Step 1: testes — contrato: os dois cartões usam `TrainerCardFrame`; as 8 classes `.journey-zhoulia-card-*` continuam na marcação; `journey-trainer-card-v2.css` existe e não contém `backdrop-filter` nem `.journey-card-v2-backdrop`; `trainer-card-frame.css` contém `#console-screen` e `position: fixed`; o fechar tem `data-console-back`; nenhum hex no CSS novo (teste da Task 1).
- [ ] Step 2: RED.
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação; UAT do CI local, como no workflow: `corepack pnpm@11.23.0 exec vite --host 127.0.0.1 --port 4173` em segundo plano e o Chrome instalado (`"C:/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --disable-gpu --hide-scrollbars --virtual-time-budget=35000 --window-size=900,1000 --dump-dom "http://127.0.0.1:4173/scripts/trainer-card-mobile-viewport-uat.html?width=360&height=800"`, e 390×844; idem `trainer-card-visual-uat.html`) com `data-viewport-ready="true"`/`data-uat-ready="true"` no DOM; navegador: cartão Kanto do showcase nos 5 tamanhos, B fecha e o cursor volta.
- [ ] Step 5: commit `feat(jornada): Trainer Card na moldura do console`.

### Task 7: Portão de qualidade da etapa 4

**Files:**
- Create (NÃO commitar; listar em `.git/info/exclude`): `scripts/qa/hub4.tmp.mjs` — importa `chromium` de `file:///C:/Users/blake/AppData/Local/Temp/tde-fontes/node_modules/playwright-core/index.js` (já instalado; se sumir, perguntar ao dono — não baixar), `chromium.launch({ channel: 'chrome' })`, servidor `corepack pnpm@11.23.0 dev` com `MOCK_PORTAL=1` + `node scripts/dev-mock-portal.mjs` (cenários trocados por `POST /__mock/benefits`).

- [ ] Step 1: capturar em `C:\Users\blake\Projetos Claude\prints\hub-etapa-4\` com prefixos `pc` 1440×900, `cel` 390×844, `cel360` 360×640, `cel320` 320×568, `deitado` 844×390 (`?showcase=advanced`, passando pela tela-título uma vez): 01 jornada-card, 02 jornada-sobre, 03 jornada-registro, 04 jornada-acoes (rolado até as ações, ▼ na barra), 05 jornada-batalha, 06 trainer-card, 07 perfil, 08 perfil-campo, 09 perfil-cor, 10 perfil-salvar (SIM/NÃO), 11 perfil-descartar (NÃO no cursor), 12 perfil-erro-idade, 13 bolsa, 14 bolsa-item, 15 beneficios, 16 beneficio-detalhe, 17 beneficios-vazio, 18 beneficios-sem-sessao, 19 beneficios-indisponivel, 20 jornada-sem-sessao (sem showcase), 21 bolsa-indisponivel (sem showcase), 22 box-regressao e 23 time-regressao (comparar com `hub-etapa-3-r6`). O script também falha se: `scrollWidth > innerWidth`; algum `[data-cursor]` ou texto de placa/faixa sai de `#console-screen` na horizontal; algum elemento de texto da faixa tem `scrollHeight > clientHeight`; o último item rolado até o fim fica abaixo da borda útil (`--bezel-pb` respeitado); há erro no console além do `/api/hub/admin/self` conhecido.
- [ ] Step 2: `visual-review` com `art-direction-critic`, `interaction-motion-critic` e `a11y-perf-critic`, computador e celular; `responsive-audit` e `motion-review` (abas, crescer/encolher, diálogos) incluídos; revisão de código do conjunto. Nota ≥ 9/10 nos três, nos dois; abaixo disso, rodadas de correção com prints novos em `hub-etapa-4-r2/`, `-r3/`… com os mesmos nomes.
- [ ] Step 3: registrar rulings e menores adiados em `../notas-hub/etapa-4-ledger.md`.

---

## Decisões do plano

1. **Bolsa sem bolsos.** O motor não diz a categoria do item; agrupar por padrão de `itemSlug` seria inventar regra. Lista única ordenada como hoje. Custo se errado: uma sub-tarefa para abas de bolso com ◀▶ (o mesmo desenho das abas da Box).
2. **Ícones de item só os 13 locais**; o resto mostra o saquinho de pixel em CSS (não se baixa nada, e o pokesprite remoto foi retirado na etapa 1). Custo: a maioria dos itens reais sem ícone próprio até alguém trazer os PNGs.
3. **Benefícios sem Kenney remoto:** arte da Champion Store do próprio repo (dobro de XP, Bênção da Sorte) e o Lucky Egg local para o resto, como o protótipo. Custo: trocar a imagem se o dono preferir os ícones antigos (os créditos Kenney saem junto).
4. **Abas da licença CARD · SOBRE · REGISTRO** no lugar dos `<details>`, com o mesmo conteúdo; "CARD" porque "CARTÃO" levaria acento na placa. Custo: renomear um rótulo.
5. **Parceiro como retrato 2D** (sprite de pixel, como nos cartões da Box/Time); a escolha 2D/3D está na ficha que ele abre, e nas Opções. Custo: se o dono quiser 3D na Jornada, um palco com viewer na licença (WebGL a mais na tela inicial).
6. **Batalha sem sprites:** o motor só manda nome, nível, PS, condições e golpes dos combatentes. Custo: nenhum dado; se quiserem sprites, precisa de mudança no motor (fora desta etapa).
7. **Tipos e status de batalha traduzidos só na tela** (SELVAGEM, EM ANDAMENTO…), como as naturezas na etapa 3; "HP" vira "PS". Custo: trocar duas tabelas.
8. **Barra de título pode ter acento** (`BENEFÍCIOS`, como `POKÉDEX` aprovada); placas pequenas acentuadas vão para DotGothic por `plateFont`. Custo: se o crítico reprovar, trocar a barra para `BENEF.`.
9. **Faixa da Jornada mostra NV/nível**; sem sessão, mostra o subtítulo de estado de hoje como recado e a licença continua com os padrões (como hoje), em vez de uma tela de estado. Custo: virar `ScreenState` se o dono achar confuso.
10. **"Perfil salvo."** é frase nova (hoje a edição só fechava). Custo: apagar uma linha.
11. **Editar perfil some entre as Tasks 4 e 5** (branch local, um PR só no fim). Custo: nenhum para o parceiro; só não validar a Jornada entre esses dois commits.
12. **CSS dos cartões (Kanto/Zhoulia) continua**, só sem a moldura: é a arte do cartão compartilhável e o CI de Trainer Card importa `journey-trainer-card-v2.css`. A etapa 8 decide se vira arquivo do console. Custo: três CSS antigos vivos até a etapa 8.
13. **Servidor falso só para Benefícios agora** (`/api/hub/player/benefits`), com cenários trocados por `POST /__mock/benefits`; a etapa 7 estende para o ADM. Custo: se a etapa 7 precisar de outra forma, reescrever ~60 linhas de script de dev.
14. **Único token novo `--accent-blue`** (o azul dos botões A da DA) para a cor "AZUL" do perfil; carmesim usa `--red-dark`. Custo: um ajuste de cor.
15. **Item e benefício abrem ficha de detalhe** (`DetailCard`, crescendo da linha), como o protótipo, para o celular (sem LCD) ver tudo. Custo: se for demais, A só mostra o LCD.

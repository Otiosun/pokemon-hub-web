# Etapa 7 — ADM como Central do Professor: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** As 8 páginas do ADM (`/admin`, `/admin/players`, `/admin/players/:uuid`, `/admin/rewards`, `/admin/team`, `/admin/content`, `/admin/audit`, `/admin/guia`) e a Central Premium (`/admin/premium`, só com as flags de staging) viram a **Central do Professor**: mesa creme larga, cabeçalho `CENTRAL DO PROFESSOR` + quem está logado + `VOLTAR AO HUB`, menu lateral fixo de 8 módulos com ícone de pixel, conteúdo em painéis brancos e o Player 360 em abas — com **as mesmas chamadas, as mesmas regras, os mesmos motivos mínimos e as mesmas checagens de capacidade** de hoje.

**Architecture:** As páginas continuam nos mesmos arquivos e com os mesmos exports (`src/features/admin/Admin*Page.tsx`, porque `App.tsx` e `src/navigation/productRoutePreload.ts` importam dali); cada uma vira "contêiner" (hooks + clients iguais aos de hoje) que desenha peças de vista novas em `src/professor/`. As regras de formulário que hoje moram soltas nos `.tsx` (deltas, limites, mensagens, quando o `requestId` é reaproveitado) são **extraídas sem mudar nada** para funções puras em `src/professor/deskRules.ts`, presas por testes de caracterização antes da troca da marcação. Os rótulos humanos (status, slugs, códigos de recusa, datas) ficam em `src/professor/deskLabels.ts`. O `App.tsx` não muda: o ramo `/admin` do `HubFrame` já desenha o ADM fora do console. O servidor falso ganha o ADM inteiro, com **trava e contador de escrita**.

**Tech Stack:** React 19, TypeScript strict (`exactOptionalPropertyTypes`), Vite 8, Vitest 4 (node, sem DOM: `renderToStaticMarkup` + contratos por `?raw`), Biome, CSS puro. Nada novo instalado.

**Spec:** `docs/superpowers/specs/2026-11-23-hub-pokedex-layout-design.md` (§2 anti-objetivos, §4 fronteira, §5.6 `admin.css`, §5.7 servidor falso, §5.8, §6 etapa 7) + `docs/direcao-de-arte-pokedex.md` (§2, §3 "ADM", §4 Atkinson, §5 "ADM = Central do Professor", §7 "o ADM inteiro não se mexe", §8 linha ADM, §10.1–10.2). Inventário: `../inventario-hub.md` §3. Formato e lições: `docs/superpowers/plans/2026-11-28-etapa-6-beyond-fm-opcoes-sistemas.md`, `2026-11-27-etapa-5-champion-store.md`, `../notas-hub/etapa-{4,5,6}-ledger.md` (rulings e menores).

**Inventário do ADM de hoje (o que tem de sobreviver, palavra por palavra nas regras):**

| Página / peça | Portão | Ações e regras que ficam |
|---|---|---|
| `AdminPage` `/admin` | `status === 'admin'` (senão falso 404) | 8 módulos (`MODULES`: guide, players, pokemon, economy, world, content, audit, security) com prefixos de capacidade; disponível = guia sempre, `security` só `owner` (→ `/admin/team`), os outros com ≥ 1 capacidade do prefixo; `pokemon` e `world` levam a `/admin/players`; cartão Premium só `owner && currentPremiumManualUiMode() !== null`; contagem de capacidades |
| `AdminPlayersPage` | `player.read` | busca (`query` ≤ 80, status TODOS/ATIVOS/SUSPENSOS/ARQUIVADOS, `limit: 25`), primeira carga sem filtro, CARREGAR MAIS com `nextCursor` (anexa) |
| `AdminPlayerDetailPage` | `player.read` | `getAdminPlayer`; estados loading / not-found / error / "nome aprovado não encontrado"; `onApplied` recarrega sem desmontar; as 5 peças abaixo com as capacidades da sessão |
| `AdminPlayerAdjustments` | `progression.adjust` / `wallet.adjust` / `inventory.adjust` por tipo | delta `^-?[1-9][0-9]*$`, motivo obrigatório (≤ 2000), item/carteira obrigatórios no tipo; `requestId` guardado até sucesso/recusa, mantido na falha de rede, zerado ao editar delta/motivo/tipo |
| `AdminPokemonOperations` | `capabilityForPokemonAction` (roster / mechanics / archive) | só Pokémon `ACTIVE`; ROSTER/PROGRESS/HP/STATUS/ARCHIVE via `buildAdminPokemonOperation` + `runAdminPokemonOperation`; aprovação pendente; mesmo ciclo de `requestId` |
| `AdminPokemonGrantAndEffects` | `pokemon.create` / `pokemon.edit.mechanics` | catálogo `getAdminRewardCatalog`; criar: forma obrigatória, nível 1–100, slot ≥ 1 (Time 1–6), Box ≥ 1, slot ocupado recusa, motivo obrigatório, **confirmação com o resumo** (hoje `window.confirm`), `requestId` novo por envio; efeitos: aplicar/remover com motivo e `expectedRevision` |
| `AdminRepairOperations` | `capabilityForRepair` + fluxo ativo | BATTLE_CANCEL / ENCOUNTER_CLOSE; PVP não cancela; encontro `IN_BATTLE` com batalha não fecha; motivo via `buildAdminRepairOperation` |
| `AdminBattleCorrection` | `battle.correct_state` + batalha com participantes | PVP recusa; HP 1..maxHp; contador 0–15; PP 0..(maxPp ?? 99); pelo menos uma correção; motivo; `expectedRevision: version` |
| `AdminBatchRewardsPage` | `batch.preview` + `batch.execute.low_risk` + `player.read` + algum tipo | tipos por capacidade (PROGRESSÃO `progression.adjust`; DINHEIRO `wallet.adjust`+`economy.read`; ITEM `inventory.adjust`+`inventory.read`; POKÉDEX · VISTO `pokedex.seen.grant`+`pokedex.read`); alvo SELECIONADOS (busca ATIVOS `limit: 50`) ou STATUS; prévia → `CONFIRMAR E ENVIAR`; qualquer mudança invalida a prévia; mensagens de `adminBatchErrorMessage` |
| `AdminTeamPage` | `owner` + `getAdminTeam` ok | adicionar admin (busca ATIVOS `limit: 20`, sem nomes já na equipe, motivo), Recepção (motivo), poderes (dono protegido, marcar/desmarcar visíveis, busca, motivo, `expectedRevision`, conflito) |
| `AdminContentPage` | `content.draft.edit` ∨ `content.validate` ∨ `content.publish` | release selecionado; VALIDAR só DRAFT + `content.validate`; PUBLICAR só VALIDATED + `content.publish`; modo avançado: CREATE/REPLACE/DEACTIVATE, só em DRAFT, ID `^[0-9a-f-]{36}$` fora do CREATE, JSON objeto, motivo, `expectedRevision` |
| `AdminAuditPage` | `audit.read` | `getAdminAudit(100)`, filtro de texto + status, rótulos `OPERATION_LABELS`/`STATUS_LABELS`/`TARGET_LABELS`/`RISK_LABELS` |
| `AdminGuidePage` | `status === 'admin'` | comandos (`ALL_COMMANDS`), seção, "só os meus" por `hasCapabilities`, módulos por prefixo/`ownerOnly`, COPIAR (`navigator.clipboard`, falha silenciosa) |
| `AdminPremiumStagingPage` + gate + 9 painéis | modo `preview`/`local`; gate `owner` (+ `central.view` no `local`) | destinatário (busca `searchPremiumStagePlayers` ≥ 2 letras, ID manual por regex UUID); 7 seções; entrega 8–400 + caixa "Confirmo a identidade do jogador e esta entrega."; itens 1–1000; Master Ball 1–20; Pokémon nível 1–100; casos nota 8–1400, ≤ `maxQuantity`, transição ≥ 8 (ENCERRAR ≥ 20 + atestado); atendimento nota 8–1400; ID reaproveitado em resultado incerto |

`AdminPremiumOrderActions.tsx` não é importado por ninguém: fica intocado (sai na etapa 8). `PremiumStagingSessionGate` também é usado pela loja (`Premium2XpCartCheckout`, `access="player"`).

## Global Constraints

- Motor intocado (diff vazio desde `0983c12`): `api/**`, `vercel.json`, `wrangler.jsonc`, `src/player-api/**` (inclui `usePlayerPortalAdmin.ts` e todos os `*Admin*Client.ts`, `manualPremium*`, `premiumStaging*`, `premiumManualUiMode.ts`), `src/showcase/**`, `src/navigation/**`, `src/visual-assets/*.ts`, todo `.ts` não-teste de `src/features/**` (em especial `adminBatchRewardWorkflow.ts`, `adminPokemonOperationWorkflow.ts`, `adminRepairOperationWorkflow.ts`) e `main.tsx`. **`App.tsx` não muda nesta etapa** (fica só com as duas mudanças do Ruling 11 e as exceções 4.1 já feitas; o comentário "até a etapa 7" do `HubFrame` fica para a etapa 8).
- Os `.tsx` do ADM mantêm **exatamente** as mesmas chamadas a hooks e clients, com os mesmos argumentos (`limit`, `status`, `expectedRevision`, `requestId`), as mesmas checagens de capacidade, os mesmos limites e motivos mínimos da tabela acima. Regra extraída para `deskRules.ts` = mesmo comportamento, preso por teste escrito **contra o código de hoje** antes da troca. Os exports de hoje continuam (inclusive `getStoreFulfillmentReadiness`, `searchPremiumStagePlayers`, `PremiumStagePlayerSearch`, `AdminPremiumDeliveryPanel`).
- Testes de marcação que ficam verdes sem mudança: `premiumMobileUx.test.tsx` (`type="search"`, um `role="status"` no `PremiumStagePlayerSearch` sozinho, sem `BUSCAR</button>`, caixa de confirmação sem `disabled` com o botão `disabled=""`, `Mínimo de 8 caracteres`, `Confirmo a identidade do jogador`, `Escreva um motivo verificável`, `Selecione o jogador para consultar as entregas.`), `Premium2XpCartCheckout.test.tsx` (`Verificando uma sessão exclusiva`), `AdminPremiumFulfillmentCatalog.test.tsx`, `menuContract.test.ts` (`status === 'admin'`), `titleGate.test.ts` (`/admin` sem tela-título), `productRoutePreload.test.ts`.
- Mutações nunca de verdade na QA: o servidor falso responde **503** a todo pedido não-GET em `/api/hub/admin/**` e conta (`writes`); a única exceção é a prévia de lote (`POST /api/hub/admin/operations` com `operationType: 'batch.preview'`), que devolve uma prévia fictícia `APPLIED` e é contada à parte (`previews`) — nada é gravado. `GET /__mock/admin-calls` → `{ writes, previews }`. A captura falha se `writes` ≠ o número de envios que ela mesma fez de propósito (um só, no print 12).
- Confirmação (padrão único do ADM): todo envio que muda dado do jogo ou da equipe passa por `DeskConfirm` — diálogo `role="dialog"` + `aria-modal="true"`, `inert` em cabeçalho, menu e mesa enquanto aberto, foco começa no **NÃO** (`defaultNo` em todas as mutações do ADM), Esc = NÃO, foco volta a quem abriu, mostra o resumo e o motivo digitado; o SIM passa por `createActionLatch` guardado em `useRef` (dois cliques/Enter = um pedido). Prévia de lote, buscas, filtros e COPIAR não pedem confirmação.
- Uma só região `role="status"` por página (`DeskStatus`, dentro do `ProfessorDesk`, fora dos painéis); as mensagens dos painéis ficam visíveis no próprio painel e são anunciadas **uma vez** pela região (nada de `role="status"`/`aria-live` dentro dos painéis; o `PremiumStagePlayerSearch` só desenha o seu quando está fora da mesa, como no teste).
- Nenhum texto de máquina visível: nada de UUID, slug cru, SKU, `API`, `requestId`, `revision`/`rev.`, `capabilities`, `staging`, enum cru (`ACTIVE`, `PVP`, `BURN`, `DRAFT`, `PENDING_*`, `IN_BATTLE`…), código de recusa (`Operação rejeitada: ${code}` vira texto humano de `rejectionText`). Exceções de propósito: os comandos do bot no Manual (`/adm …`, é o que se digita), o editor do modo avançado de Conteúdo (JSON e ID de recurso — DA §4) e o **valor** do campo de ID manual da Premium. Números sem zero à esquerda (`#001` → `Nº 1`, `01 · QUEM RECEBE` → `1 · QUEM RECEBE`, horas `9:05`); acentos certos; placas Press Start pelo `PlateText` (acentos em pixel), `POKéMON` mantém o é minúsculo aprovado.
- Tipografia (DA §4): títulos e placas do ADM em Press Start 2P 12px (menu e abas 10px), MAIÚSCULAS, ≤ 4 palavras; **todo o resto em Atkinson Hyperlegible** 14/16px (`--font-work`, números tabulares em tabelas). Nenhuma fonte do sistema, nada de IBM Plex/system-ui, nada de itálico.
- Cores (DA §3 ADM, 70/20/6/4): mesa `--cream`, painéis `--white`, texto `--ink`/`--ink-2`, `--red-ui` só em ações destrutivas (arquivar, remover efeito, cancelar batalha, encerrar encontro, cancelar caso) e no item ativo do menu, `--teal` nas ações comuns e links, `--gold-ui` em "atenção" (texto; `--gold` só sem texto). Bordas 2px `--ink`, sombra dura 3px `--cream-2`, zero desfoque, zero degradê. Cores só por tokens de `src/styles/tokens.css`; nenhum token novo.
- Movimento: o ADM inteiro não se mexe (DA §7): nenhum `animation`, `@keyframes` ou `transition` em `admin.css`; só foco e hover.
- Lições das etapas 4–6: nada de JS ou CSS que estica, empurra ou esconde conteúdo para fugir da dobra (sem dobra por `opacity`, sem `min-height` em `cqh`/`vh`/`dvh`, sem medir com `getBoundingClientRect`/`ResizeObserver` para layout); rolagem normal da página; abas escondem painéis só com o atributo `hidden` (os rascunhos e o `requestId` ficam vivos ao trocar de aba). Alvos ≥ 44px no toque, foco visível (contorno 3px `--teal` com 2px de afastamento), contraste ≥ 4,5:1, imagens com `width`/`height` reais, nenhuma rolagem horizontal em 320/360/390/1440 e deitado 844×390 (`overflow-wrap: anywhere` em nomes, motivos e comandos).
- CSS: um `src/professor/admin.css` (seções comentadas por módulo) + o bloco do portão Premium da loja em `src/console/screens/store/store-screen.css`. Os 11 CSS de `src/features/admin/*.css` são apagados na tarefa que refaz o seu dono; no fim `import.meta.glob('/src/features/admin/*.css')` é vazio. Contratos de CSS por `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })` (o `test.css.include` do `vite.config.ts` ganha `/src\/professor\/.+\.css/`); TSX via `?raw`; sem `node:fs`/`process` em testes de `src/`.
- Nenhum host novo, nenhum download, nenhum arquivo de imagem novo (ícones = os 13 de `public/assets/console/icons/`, 32×32); sprites de Pokémon só pelo `OwnedSprite` (camada visual). Scripts só via `corepack pnpm@11.23.0 <script>`; validação de cada tarefa: `check`, `typecheck`, `test:run`, `check:menu-layout`, `exec vite build` verdes (suíte inteira em segundo plano). Sem push, sem lockfile, não ler `.env*` (as flags da Premium vão como variável do processo, nunca por arquivo). Commits pequenos terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Duplo envio e repetição segura.** Duplo clique ou Enter+clique no SIM; rede que cai no meio e o operador tenta de novo. Esperado: um pedido por SIM; depois de falha de rede o **mesmo** `requestId` volta (ajustes, operações Pokémon, reparos, lote, entregas Premium), depois de sucesso ou recusa um novo. → `nextRequestId` (Task 1) + contrato do latch por ref (Tasks 5–11) + contagem `writes` (Task 12).
2. **Capacidade parcial.** Conta de equipe sem `owner`, sem `audit.read`, só com `pokemon.create`, sem nenhum `*.adjust`. Esperado: menu com "sem acesso" nos módulos fechados, páginas fechadas = o 404 do console (igual a qualquer endereço desconhecido), abas da ficha com o aviso de sem permissão e **nenhum botão de ação** sem a capacidade. → matriz de `deskModuleState` (Task 1) + marcação com capacidades limitadas (Tasks 4–10) + print 02 e 24 (Task 12).
3. **Texto de máquina vindo do servidor.** Status, tipo de batalha, chave de capacidade, `effectSlug`, `operationType` ou código de recusa desconhecidos; `trainerName` nulo; atividade sem motivo (hoje mostra o `sourceId`, um UUID). Esperado: rótulo humano ou um texto neutro, nunca o valor cru. → `deskLabels` com entradas desconhecidas (Task 1) + varredura de texto (Task 12).
4. **Dados vazios e grandes.** Jogador sem Pokémon/carteira/inventário, ficha sem nome aprovado, não encontrado, erro; 100 registros de auditoria, 50 jogadores, motivo de 2000 letras, nome de 40 letras a 320px. Esperado: painel com frase de vazio, nada vaza na horizontal, nada some. → marcação dos estados (Tasks 4, 9, 10) + capturas a 320 (Task 12).
5. **Diálogo e foco.** Abrir a confirmação pelo teclado, Esc, Tab preso no diálogo, fundo inerte, voltar ao botão que abriu; trocar de aba com ← → Home End; leitor de tela ouve cada resultado uma vez. → `deskConfirmFocus`/`tabAfterKey` (Task 1) + contrato do `DeskConfirm`/`DeskTabs` (Task 3) + navegador (Task 12).

---

### Task 1: Regras, rótulos e módulos da Central (puros, sem tela)

**Files:**
- Create: `src/professor/deskModules.ts`, `src/professor/deskLabels.ts`, `src/professor/deskRules.ts`
- Test: `src/professor/deskModules.test.ts`, `src/professor/deskLabels.test.ts`, `src/professor/deskRules.test.ts`

**Interfaces (Produces):**
```ts
// deskModules.ts
export type DeskModuleId = 'guide' | 'players' | 'pokemon' | 'economy' | 'world' | 'content' | 'audit' | 'security';
export type DeskModule = { id: DeskModuleId; name: string; detail: string; prefixes: readonly string[];
  href: string | null; cta: string; icon: string };              // icon = '/assets/console/icons/….png'
export const DESK_MODULES: readonly DeskModule[];                // a ordem e os prefixos de MODULES de hoje
export type DeskAccess = { owner: boolean; capabilities: readonly string[] };
export function deskModuleState(module: DeskModule, access: DeskAccess): { available: boolean; href: string | null; grants: number };
export function activeDeskModule(path: string): DeskModuleId | 'home' | 'premium' | null; // /admin/players/* → 'players'; /admin/team → 'security'
export function premiumEntry(access: DeskAccess, mode: 'preview' | 'local' | null): { href: '/admin/premium'; badge: 'TESTES' | 'AO VIVO' } | null;
// deskLabels.ts
export function playerStatusLabel(status: string): string;       // ACTIVE Ativo · SUSPENDED Suspenso · ARCHIVED Arquivado · outro 'Outro estado'
export function liveStateLabel(battle: { status: string } | null, encounter: { status: string } | null): string; // 'Em batalha' | 'Em encontro' | 'Livre'
export function battleTypeLabel(type: string): string;           // PVP 'Contra jogador' · outro 'Contra o jogo'
export function majorStatusLabel(key: string): string;           // BURN Queimado · POISON Envenenado · BAD_POISON Muito envenenado · PARALYSIS Paralisado · SLEEP Dormindo · FREEZE Congelado
export function placementLabel(p: { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number } | null): string; // 'Time · espaço 2' | 'Box 3 · espaço 7' | 'Fora do Time e da Box'
export function slugLabel(slug: string): string;                 // 'poke-ball' → 'Poke ball' (formatNationalDexName para espécies)
export function dexNumber(dex: number): string;                  // 'Nº 1'
export function deskDate(iso: string): string;                   // Intl pt-BR: '5 de nov. de 2026, 9:05'; inválido → '—'
export function releaseStatusLabel(status: string): string;      // DRAFT Rascunho · VALIDATED Validado · PUBLISHED Publicado
export function capabilityLabel(key: string): string;            // o labelFor de AdminTeamPage; desconhecida → 'Permissão: ' + palavras do slug
export function rejectionText(code: string): string;             // conhecidos → frase; desconhecido → 'O servidor recusou a operação. Nada foi alterado.'
export function activityLine(a: { kind: string; sourceType: string; reason: string | null }): { what: string; why: string }; // why = reason ?? 'Sem motivo registrado'
// deskRules.ts — extraído dos .tsx de hoje, mesmas mensagens
export function nextRequestId(previous: string | null, outcome: 'success' | 'rejected' | 'denied' | 'network'): string | null; // network → previous; resto → null
export function adjustmentProblem(input: { kind: 'PROGRESSION' | 'WALLET' | 'INVENTORY'; delta: string; reason: string; itemId: string; currencyId: string }): string | null;
export function grantPokemonProblem(input: { formId: string; level: string; placementKind: 'TEAM' | 'BOX'; boxNo: string; slotNo: string;
  reason: string; occupied: readonly { kind: 'TEAM' | 'BOX'; boxNo: number | null; slotNo: number }[] }): string | null;
export function effectProblem(input: { pokemonId: string; effectId: string; reason: string; mode: 'apply' | 'remove' }): string | null;
export function battleCorrection(input: { battleType: string; participant: { participantId: string; maxHp: number; moves: readonly { slotNo: number; maxPp: number | null }[] } | undefined;
  hp: string; status: string; statusCounter: string; moveSlot: string; movePp: string; reason: string }): { ok: true; correction: Record<string, unknown> } | { ok: false; message: string };
export function contentDraftProblem(input: { releaseStatus: string; action: 'CREATE' | 'REPLACE' | 'DEACTIVATE'; resourceId: string; json: string; reason: string }): { ok: true; body: Record<string, unknown> } | { ok: false; message: string };
export function teamSaveProblem(input: { selectedOwner: boolean | null; reason: string }): string | null;
export function reasonHint(reason: string, min: number, max: number): string;   // 'Mínimo de 8 caracteres · 3/8' | '42/400'
```
Ícones (decisão 6): guide `key-item-rotom-catalog`, players `storage-pokemon-box`, pokemon `ball-poke`, economy `hold-item-lucky-egg`, world `medicine-potion`, content `key-item-town-map`, audit `key-item-devon-scope`, security `ball-master`, premium `ball-great`. Nomes no menu: `MANUAL`, `JOGADORES`, `POKéMON`, `ECONOMIA`, `MUNDO E BATALHA`, `CONTEÚDO`, `AUDITORIA`, `EQUIPE`; `detail` = o de hoje.
- [ ] Step 0: `git fetch origin && git merge origin/main` (spec 5.9). Mudança do parceiro em `src/features/admin/**`, `src/player-api/*Admin*`, `api/hub/admin/**` ou `vercel.json` → anotar no relatório e levar para as telas novas (e para a tabela de regras); conflito em arquivo de motor: parar e perguntar.
- [ ] Step 1: testes que falham —
  - `deskModules`: matriz com `{owner:true, caps:[]}` (guia e EQUIPE disponíveis, EQUIPE → `/admin/team`, o resto não), `{owner:false, caps:['player.read']}` (guia, players, sem EQUIPE), `{owner:false, caps:['content.publish']}` (content), `pokemon`/`world` com `href: '/admin/players'`; `activeDeskModule('/admin/players/1111…/')` = `'players'`, `('/admin')` = `'home'`, `('/admin/team')` = `'security'`, `('/jornada')` = `null`; `premiumEntry` só com `owner` e modo não nulo (`preview` → `TESTES`, `local` → `AO VIVO`).
  - `deskLabels`: cada mapa + desconhecido (`playerStatusLabel('X')` = `'Outro estado'`, `capabilityLabel('community.moderate')` = `'Permissão: Community moderate'`, `rejectionText('ADMIN_X')` = a frase neutra, nenhum resultado contém `_` ou casa `/[0-9a-f]{8}-/`); `dexNumber(1)` = `'Nº 1'`; `deskDate('2026-11-05T12:05:00Z')` sem `/\b0\d/`; `activityLine` com `reason: null` = `'Sem motivo registrado'`.
  - `deskRules` (caracterização, mensagens copiadas dos `.tsx`): `adjustmentProblem` com delta `'0'`, `'+50'`, `'-20'`, `'abc'` (só `'-20'` passa; `'+50'` dá `Informe um delta inteiro diferente de zero.` como hoje), motivo vazio, INVENTORY sem item, WALLET sem carteira; `grantPokemonProblem` nos 7 ramos (`Escolha o Pokémon.`, nível 0/101, slot 0, Time 7, Box 0, ocupado, motivo); `battleCorrection` PVP, sem participante, HP 0 e maxHp+1, contador 16, PP acima do máximo, nada escolhido, e um caso ok com `currentHp` + `majorStatus: {key:'BURN', counter:null}`; `contentDraftProblem` fora de DRAFT, ID ruim no REPLACE, JSON `[]`/inválido, ok no DEACTIVATE sem JSON; `teamSaveProblem(true, 'x')` = `'Donos são protegidos.'`; `nextRequestId('a','network')` = `'a'`, `('a','rejected')` = `null`; `reasonHint('abc', 8, 400)` = `'Mínimo de 8 caracteres · 3/8'`.
- [ ] Step 2: RED (`corepack pnpm@11.23.0 test:run src/professor`).
- [ ] Step 3: implementar.
- [ ] Step 4: GREEN; validação completa.
- [ ] Step 5: commit `feat(central): regras, rótulos e módulos da Central do Professor (puros, iguais aos de hoje)`.

### Task 2: Servidor falso do ADM com trava de escrita

**Files:**
- Create: `scripts/devMockAdminData.mjs`, `scripts/dev-mock-admin.test.mjs`
- Modify: `scripts/dev-mock-portal.mjs`, `vite.config.ts` (proxy `/api/hub/admin` com a mesma condição `MOCK_PORTAL`)

**Interfaces (Produces):**
```js
export const ADMIN_SCENARIOS; // ['owner', 'staff', 'reader', 'not-admin', 'unauthenticated', 'unavailable']
export function mockAdminResponse(scenario, method, url, body, now); // → { status, body, counted: 'write' | 'preview' | null }
```
Rotas GET (dados fictícios, nomes de treinador inventados, UUIDs v4 válidos): `self` (owner = todas as capacidades da tabela + `central.view`, `owner: true`; staff = `player.read`, `pokemon.create`, `audit.read`, `batch.preview`, `batch.execute.low_risk`, `progression.adjust`; reader = só `player.read`; not-admin = `{admin:null}`; unauthenticated = 401; unavailable = 503), `players?…` (5 jogadores: ativo em batalha PVE, ativo em encontro, ativo livre com nome de 40 letras, suspenso, arquivado; `nextCursor` na 1ª página com `limit` < 5), `players/:id` (ficha completa do 1º: 3 carteiras, 6 itens, 4 Pokémon com placements Time/Box e um shiny, 2 efeitos, batalha com 2 participantes e golpes, atividade com e sem motivo; o 4º sem Pokémon/itens; um id → 404), `reward-catalog`, `team` (dono + 2 equipe + catálogo), `audit?limit=…` (40 registros, todos os status), `premium-auth/self` (pronto como dono), `premium?…`, `premium/delivery/*`, `premium/players?q=` — cada resposta no formato que o **client de verdade** aceita. Não-GET: 503 `{ error: 'mock_admin_write_blocked' }` e `writes += 1`, exceto `POST /operations` com `operationType === 'batch.preview'` → 200 `{ operationId, status: 'APPLIED', replayed: false, result: { batchId, targetCount: 3, estimatedChunks: 1, chunkSize: 25, revision: '1', sampleTargetIds } }` e `previews += 1`. Controle: `POST /__mock/admin?as={cenário}`, `GET /__mock/admin-calls` → `{ writes, previews }`, `POST /__mock/admin-calls/reset`. A trava premium da loja (`/api/hub/player/premium/**`) continua igual.
- [ ] Step 1: testes (padrão do `dev-mock-portal.test.mjs`: `fetch` falso devolvendo `mockAdminResponse`) — cada GET passa pelo client real (`getPlayerPortalAdmin`, `searchAdminPlayers`, `getAdminPlayer`, `getAdminRewardCatalog`, `getAdminTeam`, `getAdminAudit`, `readPremiumStageSession('owner')`, os `get*` dos `manualPremium*Client` e `playerPortalAdminPremium*Client`); os 6 cenários do `self`; `adjustAdminPlayer`, `prepareAdminOperation` (tipo ≠ preview), `replaceAdminTeamCapabilities`, uma entrega Premium → `counted: 'write'` e status 503 (o client devolve recusa ou lança — nunca `ok`); `runBatchRewardPreview` com o fetch falso → `applied` com `targetCount: 3` e `counted: 'preview'`; nenhum dado do mock contém `/@|\.com\b/` (nada que pareça pessoa real).
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; `MOCK_PORTAL=1` + `node scripts/dev-mock-portal.mjs` + `corepack pnpm@11.23.0 dev`: `/jornada?showcase=advanced` mostra o tile ADMIN no MENU; `/admin` abre (ainda a tela velha); `GET /__mock/admin-calls` = `{ writes: 0, previews: 0 }`.
- [ ] Step 5: commit `test(mock): ADM inteiro no servidor falso, com escrita travada e contada`.

### Task 3: Mesa, cabeçalho, menu lateral, diálogo, abas e a página `/admin`

**Files:**
- Create: `src/professor/ProfessorDesk.tsx`, `src/professor/DeskGate.tsx`, `src/professor/DeskConfirm.tsx`, `src/professor/DeskTabs.tsx`, `src/professor/DeskStatus.tsx`, `src/professor/DeskFm.tsx`, `src/professor/DeskPanel.tsx`, `src/professor/admin.css`
- Modify: `src/features/admin/AdminPage.tsx` (refeita), `vite.config.ts` (`test.css.include` + `/src\/professor\/.+\.css/`)
- Delete: `src/features/admin/admin-page.css` (as outras páginas ainda importam: trocar o import delas por `../../professor/admin.css` neste commit, sem mudar a marcação delas; até a sua tarefa elas ficam com o visual incompleto — aceito, a entrega é um PR só no fim. O `RouteLoading` do `Suspense` do `App.tsx` fica como está: ele já sabe desenhar fora do console)
- Test: `src/professor/deskContract.test.ts`, `src/professor/deskMarkup.test.tsx`

**Interfaces (Produces):**
```ts
export function ProfessorDesk(props: { module: ReturnType<typeof activeDeskModule>; title: string; access: DeskAccess;
  trainerName: string | null; children: ReactNode; menuOnPhone?: boolean }): JSX.Element; // pura (sem hooks de rede): testável
export function useDeskAccess(): { state: PlayerPortalAdminState; trainerName: string | null }; // usePlayerPortalAdmin + usePlayerPortalBrowserSession
export function DeskGate(props: { state: PlayerPortalAdminState; allowed: boolean; loadingLabel: string; children: ReactNode }): JSX.Element;
export function DeskConfirm(props: { title: string; lines: readonly { term: string; value: string }[]; reason: string;
  yes: string; danger?: boolean; onAnswer(yes: boolean): void }): JSX.Element;
export function deskConfirmFocus(event: { key: string; shiftKey: boolean }, onNo: boolean): 'yes' | 'no' | 'cancel' | null; // Tab/Shift+Tab/setas alternam; Esc → cancel
export function DeskTabs(props: { label: string; tabs: readonly { id: string; label: string; badge?: string }[]; active: string;
  onChange(id: string): void; children: ReactNode }): JSX.Element; // painéis: <section role="tabpanel" hidden={…}>
export function tabAfterKey(key: string, index: number, total: number): number | null; // ← → Home End, dá a volta
export function useDeskAnnounce(): (text: string) => void;       // escreve na região única
export function DeskPanel(props: { title: string; note?: string; tone?: 'normal' | 'attention' | 'danger'; children: ReactNode }): JSX.Element;
```
Desenho: cabeçalho branco com borda inferior 2px ink — lente de pixel pequena, placa `CENTRAL DO PROFESSOR` (Press Start 12, `PlateText`), quem está logado (`trainerName` em Atkinson 16 negrito + selo `DONO` ou `EQUIPE` + `{n} permissões`), `DeskFm` e o link `◀ VOLTAR AO HUB` (`href="/jornada"`, teal, ≥ 44px). Menu lateral (`<nav aria-label="Módulos da Central">`, 248px, `position: sticky; top: 0`, ≥ 900px): os 8 `DESK_MODULES` + a entrada Premium, cada um com o ícone 32×32 (`width`/`height` 32, `image-rendering: pixelated`, `alt=""`) e o nome Press Start 10; ativo = fundo `--red-ui`, texto branco, `aria-current="page"`; indisponível = `<span aria-disabled="true">` com "sem acesso" (Atkinson 14, `--ink-2`), nunca link; `pokemon`/`world` dizem "pelo jogador" e nunca ficam ativos. Celular (< 900px): o menu vira lista no topo em 2 colunas (itens ≥ 48px, nome Press Start 9), e o cabeçalho quebra em duas linhas; `menuOnPhone={false}` só na página `/admin` (os cartões já são o menu). Painéis: branco, borda 2px ink, cantos 4px, sombra dura 3px `--cream-2`, título Press Start 12, corpo Atkinson 16. `DeskGate`: `loading` → `<main aria-busy="true">` neutro com `ABRINDO…` (sem o nome da Central: um jogador não descobre o ADM); `!allowed` → `<ConsoleShell section={null} path={location.pathname}><NotFoundScreen /></ConsoleShell>` (o mesmo 404 de qualquer endereço; substitui os `HiddenAdminRoute`/`AccessDenied`). `DeskFm` (decisão 1): só aparece com faixa ativa — dois `useFmSelect` de primitivo (o título da faixa ativa ou `null`, e `playback === 'playing'`), nunca o snapshot inteiro; `♪ {título}` (Atkinson 14, reticências) + um botão `data-fm-control` `Pausar música`/`Tocar música` (`aria-pressed`) que chama `fmStation.commands.toggle()`; nada pisca, nada anima. `/admin` (página): painel de boas-vindas (`Olá, {nome}.` + `A Central mostra apenas os módulos e ações liberados para esta conta.`), grade de cartões dos módulos (nome, `detail`, estado `LIBERADO`/`SEM ACESSO`, `{n} permissões` ou `Guia da equipe`, CTA de hoje) e o cartão Premium quando `premiumEntry`.
- [ ] Step 1: testes — `deskMarkup` (`renderToStaticMarkup`): `ProfessorDesk` com acesso de dono contém `CENTRAL DO PROFESSOR` (no texto escondido do `PlateText`), `VOLTAR AO HUB`, `href="/jornada"`, 8 itens + Premium só com `premiumEntry`, `aria-current="page"` no ativo, `aria-disabled="true"` sem `href` nos fechados, exatamente um `role="status"`, todo `<img` com `width="32" height="32"`; `DeskConfirm` com `aria-modal="true"`, `role="dialog"`, `aria-labelledby`, o NÃO antes do SIM no DOM e com `data-default`; `DeskTabs` com `role="tablist"`, `aria-selected`, `aria-controls`, um só `tabIndex=0`, painéis inativos com `hidden`; `AdminPage` não tem `HubMenuTrigger`. `tabAfterKey` (← no 0 → último, End → último, `a` → null); `deskConfirmFocus` (Esc → cancel, Tab alterna). `deskContract`: `admin.css` sem hex, `blur(`, `gradient`, `animation`, `@keyframes`, `transition`, `box-shadow` com desfoque, `vh`/`dvh`/`cqh`, fonte que não seja `var(--font-pixel|--font-work)`; nenhum `font-size` < 14px fora de regra com `--font-pixel` (pixel ≥ 9px); `:focus-visible` com `outline`; `min-height: 44px` nos controles; `DeskConfirm.tsx` com `inert`, `createActionLatch`, `useRef`; nenhum arquivo de `src/professor/` com `fetch(`, `/api/`, `padStart` ou `http`; `ProfessorDesk.tsx` sem `HubMenuTrigger`; `import.meta.glob('/src/features/admin/admin-page.css')` vazio.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador (mock `owner`, `staff`, `not-admin`, `unavailable`) nos 5 tamanhos: `/admin` mesa + menu; `staff` com EQUIPE "sem acesso"; `not-admin` = o 404 do console idêntico ao de `/xyz`; FM tocando no Hub → ir a `/admin` → `♪` e pausa no cabeçalho; nenhuma rolagem horizontal.
- [ ] Step 5: commit `feat(central): a mesa da Central do Professor — cabeçalho, menu lateral, diálogo, abas e a página inicial`.

### Task 4: Jogadores e a moldura do Player 360 (aba Perfil)

**Files:**
- Modify: `src/features/admin/AdminPlayersPage.tsx`, `src/features/admin/AdminPlayerDetailPage.tsx`
- Create: `src/professor/player360/PlayerHero.tsx`, `src/professor/player360/PlayerTabs.tsx`, `src/professor/player360/ProfileTab.tsx`, `src/professor/player360/player360View.ts`
- Test: `src/professor/player360/player360View.test.ts`, `src/professor/player360/player360Markup.test.tsx`

**Interfaces:** Consumes Tasks 1 e 3. Produces:
```ts
export type Player360Tab = 'perfil' | 'carteira' | 'inventario' | 'pokemon' | 'batalha' | 'reparos';
export const PLAYER360_TABS: readonly { id: Player360Tab; label: string }[]; // PERFIL, CARTEIRA, INVENTÁRIO, POKéMON, BATALHA, REPAROS
export function tabBadges(player: AdminPlayer360): Partial<Record<Player360Tab, string>>; // pokemon '4', inventario '6', batalha 'AO VIVO' só com batalha/encontro
export function playerRow(p: AdminPlayerSearchItem): { name: string; status: string; level: string; points: string; live: string };
export function PlayerTabs(props: { player: AdminPlayer360; panels: Record<Player360Tab, ReactNode> }): JSX.Element;
```
Lista: busca (rótulos `BUSCAR TREINADOR`/`SITUAÇÃO`, opções `Todos`/`Ativos`/`Suspensos`/`Arquivados`, botão `BUSCAR`), resultados como linhas-link (`<ul>`; pc em colunas Nome · Situação · Nível · Pontos · Agora; celular cartão empilhado) com `playerRow`; vazio `Nenhum jogador encontrado. Ajuste a busca ou a situação.`; erro `Não foi possível consultar os jogadores. Nada foi alterado.`; `CARREGAR MAIS`; contagem anunciada na região única (`{n} jogadores na lista.`). Ficha: `PlayerHero` (nome h1 Press Start 12 com `overflow-wrap: anywhere`, situação, 4 quadros Nível/Local/Pokédex/Agora com `liveStateLabel`), `‹ JOGADORES` no topo, `PlayerTabs` com o estado da aba em `useState` (não vai à URL, decisão 4). Aba **Perfil**: dados de perfil e onboarding com rótulos humanos (Treinador, Idioma, Região de origem = `slugLabel`, Cadastro = estado humano, Concluído em = `deskDate`), efeitos ativos (`slugLabel`) e **Atividade recente** (`activityLine` + `deskDate`, sem `sourceId`). Estados de carregar/não achado/erro/sem nome dentro da mesa, com as frases de hoje em caixa de frase.
- [ ] Step 1: testes — `player360View` (`tabBadges` com e sem batalha; `playerRow` de suspenso = `'Suspenso'`, nível sem zero); marcação com fixtures: a ficha tem as 6 abas na ordem, `Atividade recente` sem UUID nem `sourceId`, nenhum `#0`, nenhum `SUSPENDED`/`ACTIVE`; contrato: `AdminPlayersPage.tsx` ainda chama `searchAdminPlayers({ limit: 25 })` e `searchAdminPlayers({ query, status, cursor, limit: 25 })`, `AdminPlayerDetailPage.tsx` ainda chama `getAdminPlayer(playerId)` com `AbortController` e passa as capacidades às 5 peças; nenhum dos dois importa CSS de `./admin-` nem `HubMenuTrigger`.
- [ ] Step 2: RED → Step 3: implementar (as peças de ação ainda velhas dentro das abas certas: Carteira = ajustes; Pokémon = operações + entrega; Batalha = correção; Reparos = reparos) → Step 4: GREEN; validação; navegador: lista, carregar mais, ficha do 1º e do 4º (vazio), id 404, ← → nas abas.
- [ ] Step 5: commit `feat(central): Jogadores e a ficha Player 360 em abas (Perfil)`.

### Task 5: Abas Carteira e Inventário (ajustes auditados)

**Files:**
- Modify: `src/features/admin/AdminPlayerAdjustments.tsx` (ganha `kinds`), `src/features/admin/AdminPlayerDetailPage.tsx`
- Create: `src/professor/player360/WalletTab.tsx`, `src/professor/player360/InventoryTab.tsx`
- Test: `src/professor/player360/adjustmentsMarkup.test.tsx`

**Interfaces:** `AdminPlayerAdjustments` passa a aceitar `kinds: readonly ('PROGRESSION' | 'WALLET' | 'INVENTORY')[]` (a interseção com as capacidades de hoje decide o que aparece). Carteira = lista das carteiras (`displayName`, valor tabular) + pontos do treinador + ajustes `['PROGRESSION','WALLET']`; Inventário = itens (`slugLabel`, `×{n}`, ícone do `bagItemIcon` quando houver) + ajuste `['INVENTORY']`. Rótulos: tipos `PROGRESSÃO`/`DINHEIRO`/`ITENS`; campos `QUANTIDADE` (placeholder `50 ou -20`), `MOTIVO` com `reasonHint`; botão `APLICAR AJUSTE` → `DeskConfirm` (`Ajuste de {±n} em {alvo} para {nome}`; linhas Tipo/Alvo/Quantidade; motivo) → SIM chama `adjustAdminPlayer` com o mesmo `input` de hoje. Mensagens: sucesso/replay de hoje; recusa = `rejectionText(code)`; falha de rede `Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.`; sem capacidade = `Esta conta não pode ajustar carteira nem progressão.` (ou `… itens.`) sem formulário.
- [ ] Step 1: testes — marcação: sem capacidade não há `<form` nem `APLICAR`; com `wallet.adjust` só o tipo DINHEIRO; nenhum `capabilities`, `requestId`, `R2`, `WALLET`, `slug`; contrato: `adjustmentProblem(` e `nextRequestId(` usados, `adjustAdminPlayer(playerId, input)` uma vez, `createActionLatch` + `useRef`, `<DeskConfirm` com `onAnswer`; o `requestId` só é zerado em `nextRequestId` ou na edição dos campos (como hoje).
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador: Carteira e Inventário a 320 e 1440, abrir/cancelar a confirmação com Esc, o foco volta ao botão.
- [ ] Step 5: commit `feat(central): abas Carteira e Inventário com ajustes auditados e confirmação clara`.

### Task 6: Aba Pokémon (operações, entrega e efeitos)

**Files:**
- Modify: `src/features/admin/AdminPokemonOperations.tsx`, `src/features/admin/AdminPokemonGrantAndEffects.tsx`, `src/features/admin/AdminPlayerDetailPage.tsx`
- Create: `src/professor/player360/PokemonTab.tsx`, `src/professor/player360/pokemonConfirm.ts`
- Delete: `src/features/admin/admin-player360.css` (último dono)
- Test: `src/professor/player360/pokemonConfirm.test.ts`, `src/professor/player360/pokemonMarkup.test.tsx`

**Interfaces:**
```ts
export function grantSummary(input: { formName: string; level: number; nickname: string; shiny: boolean; gender: string;
  natureName: string | null; abilityName: string | null; destination: string }): { term: string; value: string }[]; // as mesmas 9 linhas do window.confirm de hoje, em pt-BR humano
export function operationSummary(action: AdminPokemonAction, pokemon: AdminPlayerPokemon, fields: AdminPokemonOperationFields): { term: string; value: string }[];
```
Aba: grade de cartões dos Pokémon (`OwnedSprite` com `max={2}`, nome = apelido ou `formatNationalDexName(speciesSlug)`, `dexNumber`, `Nv. {n}`, `placementLabel`, selo SHINY em `--gold-ui`, arquivados apagados); abaixo, três painéis: **Manutenção** (escolher Pokémon ativo, ações por capacidade `TIME / BOX`, `NÍVEL / XP`, `PS`, `ESTADO`, `ARQUIVAR`; estados de saúde por `majorStatusLabel`; sem `rev.`), **Dar Pokémon** (forma, nível, apelido, shiny, gênero, natureza e habilidade por `displayName`/`slugLabel`, destino, motivo), **Efeitos** (aplicar/remover com motivo). Cada envio: `grantPokemonProblem`/`effectProblem`/`buildAdminPokemonOperation` → `DeskConfirm` (`grantSummary` no lugar do `window.confirm`; ARQUIVAR e REMOVER EFEITO com `danger`) → SIM roda o mesmo `runAdminPokemonOperation` com os mesmos campos; aprovação pendente: `Esta operação espera a aprovação de outro administrador.` (sem o `operationId`).
- [ ] Step 1: testes — `grantSummary` (9 linhas, `Apelido: sem apelido`, `Natureza: automática`, sem slug); `operationSummary` para ARCHIVE cita o nome e o destino; marcação: só `pokemon.create` → só **Dar Pokémon**; sem Pokémon ativo → `Não há Pokémon ativo nesta ficha.`; contrato: nenhum `window.confirm` em `src/`, os 4 `operationType` de hoje (`pokemon.create`, `pokemon.effect.apply`, `pokemon.effect.remove` + os do workflow) intactos, `expectedRevision: selectedPokemon.revision` nos efeitos, `requestId: crypto.randomUUID()` por envio na entrega (como hoje), `BURN`… só como `value=` de `<option>`; `import.meta.glob('/src/features/admin/admin-player360.css')` vazio.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador: grade a 320 (2 colunas) e 1440, confirmação de arquivar com o foco no NÃO.
- [ ] Step 5: commit `feat(central): aba Pokémon — manutenção, entrega e efeitos com a confirmação no lugar do window.confirm`.

### Task 7: Abas Batalha e Reparos

**Files:**
- Modify: `src/features/admin/AdminBattleCorrection.tsx`, `src/features/admin/AdminRepairOperations.tsx`, `src/features/admin/AdminPlayerDetailPage.tsx`
- Create: `src/professor/player360/BattleTab.tsx`, `src/professor/player360/RepairTab.tsx`
- Test: `src/professor/player360/battleRepairMarkup.test.tsx`

Batalha: painel "Agora" (encontro e batalha ativos com `liveStateLabel`, `battleTypeLabel`, turno) + **Corrigir estado** (participante = nome + `Nv.` + `PS {a}/{b}`, novo PS, estado por `majorStatusLabel` com `Não alterar`/`Limpar estado`, contador, golpe/PP, motivo) usando `battleCorrection` → `DeskConfirm` → o mesmo `runAdminRepairOperation({ operationType: 'battle.correct_state', …, expectedRevision: activeBattle.version })`. Sem batalha: `Nenhuma batalha agora.`; PVP: o aviso `Batalha contra jogador: a correção por aqui não é permitida.` e sem formulário. Reparos: `CANCELAR BATALHA`/`ENCERRAR ENCONTRO` (os dois `danger`), alvo humano, os dois bloqueios de hoje como avisos em `--gold-ui` com o botão desabilitado; sem nada travado ou sem capacidade: `Nada travado para reparar.`.
- [ ] Step 1: testes — marcação: sem `battle.correct_state` nenhum formulário de correção; PVP sem `CORRIGIR`; `IN_BATTLE` com batalha → `ENCERRAR ENCONTRO` com `disabled`; nenhum `PVP`, `IN_BATTLE`, `subject-scoped`, `requestId`; contrato: `battleCorrection(`, `buildAdminRepairOperation(`, `nextRequestId(` usados; `createActionLatch` + `useRef`.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador: ficha em batalha e ficha livre.
- [ ] Step 5: commit `feat(central): abas Batalha e Reparos`.

### Task 8: Recompensas em massa

**Files:**
- Modify: `src/features/admin/AdminBatchRewardsPage.tsx`
- Create: `src/professor/rewards/rewardsView.ts`
- Delete: `src/features/admin/admin-batch-rewards.css`
- Test: `src/professor/rewards/rewardsView.test.ts`, `src/professor/rewards/rewardsMarkup.test.tsx`

**Interfaces:**
```ts
export function rewardKindsFor(capabilities: readonly string[]): readonly { value: 'PROGRESSION' | 'WALLET' | 'ITEM' | 'POKEDEX_SEEN'; label: string }[]; // a regra de hoje
export function canUseBatch(capabilities: readonly string[]): boolean;                       // a regra de hoje
export function batchResultText(r: AdminBatchRewardExecution): string; // 'Concluído: 3 de 3 jogadores atualizados.' | '… 2 deram certo e 1 falhou.' (sem códigos)
```
Página em 3 painéis numerados `1 · QUEM RECEBE`, `2 · RECOMPENSA`, `3 · REVISAR E ENVIAR` (Press Start 12, sem zero à esquerda): alvo (SELECIONADOS com busca e lista de caixas de marcar ≥ 44px, ou POR SITUAÇÃO), tipo/quantidade/direção (`DAR`/`TIRAR`), item/carteira/espécie por `displayName`, shiny visto, motivo; `PREPARAR REVISÃO` (sem confirmação) → painel da revisão (quantos jogadores, amostra por nome, lotes) → `CONFIRMAR E ENVIAR` → `DeskConfirm` (`danger` se TIRAR) → `runBatchRewardExecution`. Qualquer mudança invalida a revisão (como hoje). `adminBatchErrorMessage` continua (frases de hoje); `batchFailureCodeSummary` sai da tela (decisão 9).
- [ ] Step 1: testes — `rewardKindsFor`/`canUseBatch` na matriz da tabela; `batchResultText` sem `_` nem `×`; marcação: sem prévia não há `CONFIRMAR E ENVIAR`; contrato: os dois `useEffect` de busca/catálogo com os mesmos argumentos (`status: 'ACTIVE', limit: 50`), `invalidatePreview` em toda mudança de campo, `previewRequestId`/`executeRequestId` com `nextRequestId`.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador com o mock (`previews` sobe, `writes` fica 0 até o SIM).
- [ ] Step 5: commit `feat(central): Recompensas em massa em três passos, revisão antes do envio`.

### Task 9: Equipe (só donos)

**Files:**
- Modify: `src/features/admin/AdminTeamPage.tsx`
- Delete: `src/features/admin/admin-team.css`
- Test: `src/professor/team/teamMarkup.test.tsx`

Lista da equipe (cartões: nome, `DONO · PROTEGIDO` ou `{n} poderes`, selo Recepção) + painel do selecionado: poderes por categoria (`CATEGORY_ORDER` e `categoryFor` de hoje, `capabilityLabel` — **sem a chave** embaixo), busca, `MARCAR VISÍVEIS`/`DESMARCAR VISÍVEIS`, contagem `{marcados}/{total}`, motivo, `SALVAR PODERES` → `DeskConfirm` (quantos entram e saem). Adicionar à equipe (busca, escolha, Recepção, motivo, `ADICIONAR` → confirmação) e Recepção (motivo, `INCLUIR NA RECEPÇÃO`/`TIRAR DA RECEPÇÃO` → confirmação). Dono selecionado: sem caixas, `Donos são protegidos.`. Conflito: a frase de hoje.
- [ ] Step 1: testes — marcação com fixture: nenhuma chave `x.y` visível (`/>[a-z_]+\.[a-z_.]+</` não casa), dono sem `<input type="checkbox"`; contrato: `getAdminTeam`, `replaceAdminTeamCapabilities({ … expectedRevision: selected.revision })`, `addAdminTeamPrincipal({ … capabilities: [] … })`, `setAdminTeamReceptionStaff` com os mesmos campos; `searchAdminPlayers({ query, status: 'ACTIVE', limit: 20 })`; portão `owner` pelo `DeskGate`.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador (`owner` e `staff` → 404 do console).
- [ ] Step 5: commit `feat(central): Equipe com poderes em linguagem de gente`.

### Task 10: Conteúdo, Auditoria e Manual

**Files:**
- Modify: `src/features/admin/AdminContentPage.tsx`, `src/features/admin/AdminAuditPage.tsx`, `src/features/admin/AdminGuidePage.tsx`
- Delete: `src/features/admin/admin-content.css`, `admin-audit.css`, `admin-guide.css`
- Test: `src/professor/content/contentMarkup.test.tsx`, `src/professor/audit/auditMarkup.test.tsx`, `src/professor/guide/guideMarkup.test.tsx`

Conteúdo: lista de versões (nome, `releaseStatusLabel`, data), motivo, `VALIDAR` (só Rascunho + `content.validate`) e `PUBLICAR` (só Validado + `content.publish`) → `DeskConfirm`; **Modo avançado** (`<details>`, fechado): ação `CRIAR`/`SUBSTITUIR`/`DESATIVAR`, tipo (rótulos de hoje), ID do recurso, editor JSON (Atkinson 14 tabular, exceção de máquina permitida), motivo, `APLICAR NO RASCUNHO` → `contentDraftProblem` → confirmação. Auditoria: filtros (texto + situação com `STATUS_LABELS`), registros como linhas/cartões (o quê = `operationLabel`, quem, quando = `deskDate`, alvo = `targetLabel`, risco = `RISK_LABELS`, motivo), contagem anunciada; vazio `Nenhum registro com esse filtro.`. Manual: kicker `SEM CÓDIGO NEM ID` (no lugar de `SEM CÓDIGO · SEM UUID · SEM JSON`), "Como usar o site" (módulos filtrados como hoje), comandos do bot com busca, seção, `SÓ OS MEUS`, `COPIAR` (anuncia `Comando copiado.` ou `Não deu para copiar; selecione o texto.` — a falha deixa de ser silenciosa, decisão 10).
- [ ] Step 1: testes — marcação: release `PUBLISHED` sem `VALIDAR`/`PUBLICAR`; auditoria com 40 registros sem `_` em texto visível e sem `0` à esquerda; Manual sem `UUID`/`JSON` no texto fora dos comandos; contrato: `getAdminAudit(100)`, os `operationType` de conteúdo de hoje, `expectedRevision: selected.revision`, `hasCapabilities`/`matchesPrefixes` intactos.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador nos 5 tamanhos (auditoria a 320 em cartões).
- [ ] Step 5: commit `feat(central): Conteúdo, Auditoria e Manual na mesa`.

### Task 11: Central Premium (staging) e o portão nas duas casas

**Files:**
- Modify: `src/features/admin/AdminPremiumStagingPage.tsx`, `PremiumStagingSessionGate.tsx`, `PremiumStagePlayerSearch.tsx`, `AdminPremiumDeliveryPanel.tsx`, `AdminPremiumInventoryPanel.tsx`, `AdminPremiumMasterBallPanel.tsx`, `AdminPremiumPokemonPanel.tsx`, `AdminPremiumCasesPanel.tsx`, `AdminPremiumSupportLedger.tsx`, `AdminPremiumReadPanel.tsx`, `AdminPremiumFulfillmentCatalog.tsx`, `src/console/screens/store/store-screen.css` (bloco do portão, só dentro do checkout da loja)
- Delete: `src/features/admin/admin-premium-staging.css`, `admin-premium-support.css`, `admin-premium-delivery.css`, `premium-staging-session-gate.css`
- Test: `src/professor/premium/premiumMarkup.test.tsx`, `src/professor/premium/premiumContract.test.ts`

Página na mesa (`module='premium'`): faixa de aviso por modo (`Ambiente de testes: os registros só aparecem com o servidor de testes ligado. Nenhum pagamento é confirmado aqui.` / `Ao vivo: entregas mudam dados reais. Confira destinatário e quantidade. Não aprova pagamentos.`), passo `1 · DESTINATÁRIO` (busca, escolhido = nome + `Nível {n}` + situação, **sem o ID visível**; `Trocar jogador`; `<details>` `Não encontrou? Informar o ID manualmente` com o campo de hoje, rótulo `ID completo do jogador`), as 7 seções como `DeskTabs` (`ENTREGAS`, `PENDÊNCIAS`, `ITENS`, `POKéMON`, `GAMEPASSES`, `BENEFÍCIOS`, `ATENDIMENTOS`) mantendo o `key={playerId ?? 'unselected'}` de hoje. Painéis: mesmos campos, limites, caixas de confirmação com o texto de hoje e as dicas de motivo; o botão final abre `DeskConfirm` (decisão 7) e o SIM chama o mesmo client com o mesmo ID guardado. Textos com `API`/`STAGING`/`SKU` viram humanos (`API de entregas indisponível. Nada foi confirmado.` → `Entregas indisponíveis agora. Nada foi confirmado.`, etc.), exceto os presos pelos testes. Portão: com `access="owner"` desenhado na mesa (Atkinson, painel branco); com `access="player"` (loja) desenhado pelo bloco novo do `store-screen.css` com os tokens da loja (`--store-deep`, `--neon`, `--white`, Press Start/DotGothic), mesmos textos; o campo de ticket continua `type="password"`. `PremiumStagePlayerSearch`: dentro da mesa anuncia por `useDeskAnnounce`; fora dela, o `role="status"` de hoje.
- [ ] Step 1: testes — `premiumMobileUx.test.tsx` e `Premium2XpCartCheckout.test.tsx` intactos e verdes; marcação: a página com jogador escolhido não mostra UUID; um só `role="status"` na página inteira; nenhum `API`, `SKU`, `STAGING`, `NÃO LIVE`; contrato: `reason.trim().length >= 8 && … <= 400` (entrega, itens, Master Ball, Pokémon), `quantity >= 1 && quantity <= 1000`, `<= 20`, `level <= 100`, `comment.trim().length<(next==='CLOSED'?20:8)`, `note.trim().length<8` no atendimento, os textos `Confirmo a identidade do jogador e esta entrega.` e `Conferi o destinatário, espécie, nível e Shiny. Confirmo esta criação individual.`; `store-screen.css` com `.premium-stage-gate` só sob o seletor do checkout e sem hex; `import.meta.glob('/src/features/admin/*.css')` vazio.
- [ ] Step 2: RED → Step 3: implementar → Step 4: GREEN; validação; navegador com `VITE_PREMIUM_STAGING_UI=1 VITE_PREMIUM_STAGING_TARGET=preview` no processo do `dev`: `/admin/premium` com as 7 abas, cada painel a 320 e 1440; a loja com a mesma flag mostra o portão do checkout no visual da loja.
- [ ] Step 5: commit `feat(central): Central Premium na mesa e o portão no visual de cada casa`.

### Task 12: Portão de qualidade da etapa 7

**Files:**
- Create (NÃO commitar; `scripts/qa/` está em `.git/info/exclude`): `scripts/qa/hub7.tmp.mjs` — `chromium` de `file:///C:/Users/blake/AppData/Local/Temp/tde-fontes/node_modules/playwright-core/index.js` (se sumir, perguntar ao dono — não baixar), `chromium.launch({ channel: 'chrome' })`; sobe `node scripts/dev-mock-portal.mjs` e `corepack pnpm@11.23.0 dev` com `MOCK_PORTAL=1` (e uma segunda rodada com `VITE_PREMIUM_STAGING_UI=1 VITE_PREMIUM_STAGING_TARGET=preview` para os prints 20–23); sessão pelo `?showcase=advanced` na primeira página; troca de cenário por `POST /__mock/admin?as=…`; zera o contador no começo.

- [ ] Step 1: capturar em `C:\Users\blake\Projetos Claude\prints\hub-etapa-7\` com prefixos `pc` 1440×900, `cel` 390×844, `cel360` 360×640, `cel320` 320×568, `deitado` 844×390: 01 central (dono), 02 central-equipe (`staff`), 03 jogadores, 04 jogadores-vazio, 05 ficha-perfil, 06 ficha-carteira, 07 ficha-inventario, 08 ficha-pokemon, 09 ficha-arquivar-confirmar (diálogo aberto, foco no NÃO), 10 ficha-batalha, 11 ficha-reparos, 12 ficha-envio-recusado (um SIM de propósito num ajuste → texto humano; `writes` passa a 1; o mesmo SIM com duplo clique continua 1), 13 recompensas, 14 recompensas-revisao, 15 equipe, 16 conteudo, 17 conteudo-avancado, 18 auditoria, 19 manual, 20 premium-destinatario, 21 premium-entregas, 22 premium-pendencias, 23 premium-atendimentos, 24 oculto-404 (`not-admin` em `/admin/team`, comparado lado a lado com `/xyz`), 25 fm-na-central (tocando: `♪` e pausa no cabeçalho); regressão em `regressao\` comparada com `prints\hub-etapa-6-r3\`: 26 titulo, 27 menu (tile ADMIN), 28 pokedex, 29 especie, 30 box, 31 time, 32 jornada, 33 bolsa-item, 34 beneficio-detalhe, 35 loja, 36 carrinho, 37 fm, 38 sistemas-pagina. Gravar `prints\hub-etapa-7\checks.json` com cada checagem por print. O script falha se: `scrollWidth > innerWidth`; algum alvo (`a`, `button`, `input`, `select`, `summary`, `[role=tab]`) < 44px de altura nos tamanhos de toque; o texto visível tem UUID, `(?<![:\d.,/])0\d\b`, `\b(API|SKU|staging|requestId|revision|capabilit\w*|slug)\b`i, `\b[A-Z]+_[A-Z_]+\b`, `\b(ACTIVE|SUSPENDED|ARCHIVED|REVOKED|PVP|BURN|POISON|PARALYSIS|SLEEP|FREEZE|DRAFT|VALIDATED|PUBLISHED|APPLIED)\b` (fora do Manual nos comandos e do editor avançado); há mais de um `[role=status]` ou algum `[aria-live]` além dele; com o diálogo aberto, algum irmão do diálogo na mesa não tem `inert`, o foco não está no NÃO, ou Esc não fecha e devolve o foco a quem abriu; Tab sai do diálogo; `GET /__mock/admin-calls` termina com `writes` ≠ 1 (o do print 12) ou `previews` ≠ o número de revisões pedidas; existe `animation`/`transition` com duração > 0 em elemento da mesa (`getComputedStyle`); alguma `<img>` sem `width`/`height`; há pedido para fora de `127.0.0.1` além dos ativos conhecidos (sprites da camada visual, `opengameart.org` depois do gesto); há erro no console.
- [ ] Step 2: `visual-review` com `art-direction-critic`, `interaction-motion-critic` e `a11y-perf-critic`, computador e celular; `responsive-audit` incluído (não há animação no ADM: o `motion-review` confere só que nada se mexe e que o FM do cabeçalho não pisca); revisão de código do conjunto (`superpowers:requesting-code-review`, conferindo o `git diff 0983c12` vazio no motor e no `App.tsx`, a tabela de regras e as chamadas de client iguais). Nota ≥ 9/10 nos três, nos dois; abaixo disso, rodadas de correção com prints novos em `hub-etapa-7-r2\`, `-r3\`… com os mesmos nomes e a `regressao\`.
- [ ] Step 3: registrar rulings e menores adiados em `../notas-hub/etapa-7-ledger.md`.

---

## Decisões do plano

1. **FM na Central: um controle pequeno, não a tela FM.** Resolve a decisão 5 da etapa 6: no cabeçalho aparece `♪ {faixa}` + um botão Pausar/Tocar **só quando já há uma faixa** (tocando ou pausada); sem faixa, nada. Sem volume, sem lista, sem equalizador (o ADM não se mexe). Custo se errado: tirar um componente, ou ligá-lo sempre.
2. **`App.tsx` intocado.** O ramo `/admin` do `HubFrame` já tira o ADM do console; cada página desenha a mesa por dentro. Custo: o comentário velho "até a etapa 7" fica até a etapa 8.
3. **Falso 404 = o 404 do console.** Quem não pode entrar vê exatamente a tela de qualquer endereço desconhecido (a página monta `ConsoleShell` + `NotFoundScreen`), e o "carregando" é neutro (`ABRINDO…`, sem o nome da Central). Hoje o falso 404 e o carregando têm cara própria e entregam que ali há um ADM. Custo: um piscar de console para um admin numa página que ele não pode abrir.
4. **Abas do Player 360 sem URL**: o estado da aba é local; recarregar volta para Perfil. Rotas e `src/navigation` não mudam. Ordem e conteúdo: Perfil (dados, efeitos, atividade), Carteira (carteiras, pontos, ajustes de progressão e dinheiro), Inventário (itens, ajuste de itens), Pokémon (grade, manutenção, entrega, efeitos), Batalha (agora + correção), Reparos. Custo: um `?aba=` depois, se o dono quiser link direto.
5. **Mesmo padrão de confirmação para tudo que muda dado**: o motivo continua sendo digitado no formulário (com a contagem mínima à vista), e o botão final abre a caixa com o resumo e o motivo, com o foco no NÃO em **todas** as mutações do ADM (são todas dados reais auditados). A prévia de lote, buscas e COPIAR não pedem. Custo: um clique a mais por ação.
6. **Ícones dos módulos = 9 dos 13 ícones locais** (Rotom Catálogo, Box, Poké Ball, Ovo da Sorte, Poção, Mapa, Devon Scope, Master Ball, Great Ball). Nenhuma imagem nova. Custo: trocar um nome de arquivo por módulo.
7. **Premium ganha a caixa de confirmação por cima da caixa de marcar de hoje** (dupla trava, como pede a DA para ação perigosa; a caixa de marcar fica por causa dos testes e porque é o atestado do operador). Custo: um clique a mais nas entregas.
8. **Textos de máquina reescritos em pt-BR**: `R2 · MOTIVO OBRIGATÓRIO`, `REVISION LOCK`, `rev.`, "capabilities", "requestId", `WALLET`, `STAGING · NÃO LIVE`, `API LOCAL`, `UUID`, os estados de saúde em inglês e os códigos de recusa viram frases (`rejectionText`); os códigos somem da tela. Textos presos por teste ficam iguais. Custo: o suporte perde o código na tela (continua na Auditoria do servidor).
9. **Resultado do lote sem a lista de códigos de falha** (`ERRO ×3`): mostra quantos deram certo e quantos falharam; o detalhe fica na Auditoria. Custo: devolver a lista com rótulos humanos.
10. **COPIAR do Manual avisa quando falha** (hoje falha calada). Custo: uma frase.
11. **Menu no celular = lista de 2 colunas no topo** em toda página, menos em `/admin` (lá os cartões já são o menu). Custo: no 320×568 o conteúdo começa abaixo da lista — rolagem normal.
12. **Pokémon e Mundo e Batalha no menu levam a Jogadores** (como hoje) e dizem "pelo jogador"; nunca ficam ativos. Custo: se o dono quiser páginas próprias, é rota nova (fora desta etapa).
13. **Sprites do ADM pelo `OwnedSprite`** (pixel BW da etapa 3) no lugar da arte oficial grande; a ficha não tem 3D. Custo: trocar por `SpeciesPokemonImage` oficial.
14. **ID do jogador escolhido some da Premium** (fica só o valor do campo manual). Custo: devolver o `<code>` se o dono usar o ID para conferir.
15. **Portão Premium nas duas casas**: o CSS velho do portão sai; na loja (checkout de staging) ele ganha um bloco com os tokens da loja dentro do `store-screen.css` (único toque fora do ADM). Custo: uns 30 linhas de CSS na loja.
16. **`AdminPremiumOrderActions.tsx` (órfão) fica intocado** para a etapa 8. Custo: nenhum.
17. **Mesa sem pauta** (creme liso; a pauta é do papel do jogador) e **painéis com cantos 4px** (as telas do console usam 6px). Custo: duas variáveis no CSS.
18. **Servidor falso aceita só a prévia de lote** (não grava nada), para o print da revisão; toda outra escrita é 503 e contada, e a captura faz **um** envio de propósito para mostrar a recusa em texto humano. Custo: nenhum dado real; a prévia fictícia não passa pelo servidor de verdade.

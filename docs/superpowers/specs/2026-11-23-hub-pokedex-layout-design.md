# Hub como Pokédex portátil — projeto

Data: 2026-11-23. Fonte do protótipo (skins, sons, geometria, arte da tela-título):
`Projetos Claude/referencias/prototipo-pokemon-beyond-hub/`. Branch: `layout-pokedex` (a partir de `main` eb11355). Visual aprovado:
`docs/direcao-de-arte-pokedex.md` (é parte deste projeto; onde os dois falarem do visual, vale a direção de arte).
Inventário técnico do repositório (rotas, arquivos, contratos, testes): `../inventario-hub.md` (fora do repo,
na pasta Projetos Claude).

## 1. Intenção

O dono quer o Hub real (este repositório) com a cara do protótipo aprovado `pokemon-beyond-hub.pages.dev`: o Hub
como uma Pokédex portátil de jogo. "A única diferença é o layout": todo o conteúdo e todo o funcionamento atuais
continuam. O ADM também é refeito, mas não vira console: só fica mais amigável, no mesmo mundo visual.

O repositório é de um parceiro do dono (conta Otiosun), que continua trabalhando nele em paralelo. O site no ar
(Vercel) se atualiza pelo GitHub. Por isso a entrega é um **pull request** da branch `layout-pokedex`; o parceiro
revisa e publica. Backup completo (mirror, 170 branches) em `Projetos Claude/backups/pokemon-hub-web-backup-2026-11-23.git`.

## 2. Objetivos, não-objetivos, anti-objetivos

Objetivos
- Toda tela do jogador refeita como tela do console (direção de arte §5), incluindo estados de sessão, 404 e carregando.
- ADM refeito como "Central do Professor" (direção de arte §5), com as mesmas ações e checagens de capacidade.
- 2D = sprites de pixel Black/White do protótipo; 3D = viewer atual do repositório.
- Computador e celular, teclado, mouse e toque.

Não-objetivos
- Mudar regras, dados, API, login, CSP, hospedagem, rotas ou URLs.
- Criar a página de verificação do Trainer Card (hoje não existe; continua não existindo).
- Mexer no pipeline Python de 3D e de músicas.

Anti-objetivos (seria fracasso mesmo funcionando)
- Qualquer ação que funcionava deixar de funcionar ou mudar de regra (mover Pokémon, golpes, perfil, carrinho,
  ações de ADM, motivos mínimos, capacidades).
- Parecer "site com moldura": telas compridas rolando dentro do console.
- Quebrar links que o bot manda no WhatsApp (`/rota#hub_ticket=…`).
- Deixar o CSS velho vivo ao lado do novo.

## 3. Abordagens (decidido com o dono)

1. Vestir as páginas atuais com moldura de console: rápido, mas continua "site dentro da tela". Rejeitada.
2. **Refazer todas as telas e manter o motor** (escolhida): o que busca e grava dados fica; o que aparece é refeito.
3. Colar o protótipo vanilla e ligar dados nele: dois sistemas no mesmo app. Rejeitada.

## 4. Fronteira motor × tela

**Não muda (motor):** `api/**`, `vercel.json`, `wrangler.jsonc`, `src/player-api/**`, `src/showcase/**`,
`src/navigation/**` (roteamento por clique, histórico, preload, allow-list), todo `.ts` não-teste em
`src/features/**` (hooks `use*`, filtros, sessões, regras, workflows do ADM, catálogo e carrinho da loja, motor
de música, compositor do cartão Zhoulia), `src/visual-assets/*.ts` exceto a adição do item 4.3.

**É refeito (tela):** os 54 `.tsx` de view e os 53 `.css`. Os `.tsx` mistos mantêm exatamente as mesmas chamadas
a hooks/clients e as mesmas regras; só a marcação, o estado puramente visual e o CSS mudam.

Exceções decididas:
- 4.1 **App.tsx**: o roteamento fica; a loja (`ChampionStorePage` + `CHAMPION_STORE_OFFERS`), o 404 e o
  carregando saem para arquivos de view próprios. O conteúdo das 23 ofertas não muda.
- 4.2 **Loja**: `ChampionStoreCartBridge.tsx` e `ChampionStoreCanonicalDisplaySync.tsx` (cola por DOM) são
  removidos; a nova tela da loja lê `championStoreCatalog.ts` e usa `championStoreCartModel.ts` diretamente
  (mesmo carrinho em localStorage, mesmos preços canônicos, mesmo checkout 2XP de staging). Os testes de lógica
  do carrinho continuam; o teste de `CanonicalDisplaySync` é substituído por um teste equivalente sobre a nova
  tela (preço/imagem/texto vêm do catálogo canônico).
- 4.3 **Sprites 2D**: nova função de resolução em `src/visual-assets/pokemonVisualRegistry.ts` (Black/White
  animado ≤ 649, parado acima, costas, shiny), consumida por `PokemonPreviewImage`. Nenhuma tela busca URL direto.
- 4.4 **Beyond FM**: o motor fica; a casca (`BeyondMusicPlayer.tsx`) vira a tela FM do console + indicador na
  telinha verde. As strings/aria testadas ("Tocar música", recuperação por ZIP etc.) continuam existindo.
- 4.5 **Viewer 3D**: `GenerationsPokemonViewer.tsx` mantém a lógica; muda só a moldura (palco do console) e o CSS.

## 5. Como a tela funciona (decisões de construção)

- **URL continua sendo a verdade.** Cada rota é uma tela do console; o "empilhar telas" do protótipo é o
  histórico do navegador. B = voltar ao pai (`data-hub-parent` / `data-nav-mode="up"`, como hoje); A = abrir o item
  com cursor (é um `<a>`/`<button>` real, então mouse e toque continuam iguais). Links do WhatsApp abrem direto na
  tela pedida (a regra da tela-título está em 5.1).
- 5.1 **Tela-título**: aparece uma vez por sessão do navegador ao entrar pelo endereço raiz/Jornada; com ticket
  ou rota funda, o console já liga direto (sem atrasar o jogador). Arte SILPHWAVE do protótipo (usada com
  permissão) copiada para `public/assets/console/`.
- 5.2 **Casca do console** (novo, só view): `ConsoleShell` (corpo, tela, controles, LCD, telinha verde, skins),
  `useConsoleInput` (teclado + botões na tela → ações `up/down/left/right/a/b/start/select/skin`),
  `useCursor` (cursor sobre os itens focáveis da tela atual, rola a lista interna, alimenta o LCD),
  `RotomDialog` (texto letra a letra), `ConfirmBox` (Sim/Não), `sfx` (sons sintetizados, sem arquivo, começam
  desligados). Skin e sons guardados em localStorage (preferência visual, não dado de jogo).
- 5.3 **Foco e acessibilidade**: o cursor é o foco real do teclado (`:focus-visible` desenhado como o cursor
  vermelho); leitores de tela recebem os mesmos rótulos de hoje; `prefers-reduced-motion` respeitado (DA §7).
- 5.3a **FM, Opções e Ajuda não ganham rota** (as URLs não mudam e `src/navigation` não é tocado): são telas
  internas do MENU, como o menu já é hoje (aberto por `history.state.hubMenu`, B volta). Nos atalhos do
  computador, FM/Opções/Ajuda abrem o MENU já nessa tela. Ajuda = a cola dos controles (o que fazem ✚, A, B,
  START, SELECT, skin) dita pelo Rotom + atalho para Sistemas; não inventa regra de jogo. Opções = skin, sons,
  2D/3D preferido (as preferências que já existem).
- 5.4 **Menu global**: `HubNavigation`/`HubMenuTrigger` continuam existindo (contratos de teste e de navegação):
  o MENU passa a ser a tela MENU do console (START), com os mesmos destinos e o ADMIN condicional.
- 5.5 **Fontes locais** em `public/fonts/` (Press Start 2P, DotGothic16, Atkinson Hyperlegible; OFL), com
  `@font-face` local — a CSP (`font-src 'self'`) não muda.
- 5.6 **CSS novo**: `src/styles/tokens.css`, `console.css`, um CSS por tela e `admin.css`; o `<link>` de
  `player-portal-uat-polish.css` no `index.html` sai junto com o arquivo. Nenhum dos 53 CSS antigos sobrevive.
- 5.7 **Prévia local sem o servidor real**: `?showcase=advanced` cobre as telas do jogador. Para Benefícios e
  ADM: um servidor falso só de desenvolvimento (`scripts/dev-mock-portal.mjs`, dados fictícios no formato dos
  clients) ligado por proxy no `vite.config.ts` apenas quando `MOCK_PORTAL=1` em `vite dev`. Não entra no build,
  não altera `api/` (respeita o teste de escopo).
- 5.8 **Testes ligados à marcação** (`playerFacingProductIntegrity`, `check-menu-layout.mjs`, testes do player
  FM, `premiumMobileUx`, `Premium2XpCartCheckout`): a nova marcação mantém as classes, elementos e textos que eles
  exigem sempre que fizerem sentido; quando um contrato só existia por causa do layout antigo, o teste é
  atualizado no mesmo commit, com o motivo no commit. Testes de lógica não são tocados.
- 5.9 **Sincronizar com o parceiro**: `git merge origin/main` no começo de cada etapa; mudanças dele em telas
  antigas são levadas para a tela nova antes de seguir.

## 6. Ordem das etapas

1. Base: fontes, tokens, `ConsoleShell`, entrada, cursor, Rotom, sons, skins, tela-título, MENU, 404, carregando,
   estados de sessão.
2. Pokédex: índice (busca, filtros, regular/shiny) e espécie (2D/3D, evolução, anterior/próximo).
3. Box, ficha do Pokémon (abas, golpes, aprender golpe) e Time (editar).
4. Jornada (Trainer Card, editar perfil, batalha, insígnias), Inventário/Bolsa e Benefícios.
5. Champion Store (sem a cola por DOM).
6. Beyond FM, Opções, Ajuda e Sistemas.
7. ADM (Central do Professor), todas as 8 páginas + Premium (staging).
8. Remoção do CSS e das views antigas, testes, polimento final, PR.

Cada etapa só termina com: `pnpm check && pnpm typecheck && pnpm test:run && pnpm check:menu-layout && pnpm exec
vite build` verde, prints de computador e celular, e os três críticos (arte, interação/movimento,
acessibilidade/desempenho) com nota ≥ 9/10.

## 7. Restrições

- Node local 22.23.2; o projeto pede ≥ 24.19. Tentar com o 22 (Vite 8 aceita); se algo exigir o 24, perguntar ao
  dono antes de instalar qualquer coisa.
- Sem lockfile no repositório: instalar com `--no-frozen-lockfile` (como o CI) e não commitar lockfile novo.
- CSP inalterada: imagens só de `raw.githubusercontent.com` e dos domínios já liberados; nada de CDN de fonte.
- Não publicar nada: entrega por **um único PR no final** (escolha do dono), aberto só depois de perguntar
  "Posso publicar?" e receber OK; até lá tudo fica local na branch `layout-pokedex`, com `origin/main` mesclado no
  começo de cada etapa. Publicar o site é do parceiro.

## 8. O que fica para quem constrói

Nomes internos dos componentes novos, divisão exata de arquivos de CSS por tela, número de colunas por largura
dentro da faixa da DA, textos do Rotom (no tom do protótipo), e os dados fictícios do servidor falso.

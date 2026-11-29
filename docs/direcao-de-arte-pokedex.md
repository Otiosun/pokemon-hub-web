# Direção de arte — Hub como Pokédex portátil

Status: **aprovado pelo dono em 2026-11-23**, incluindo as decisões da §10.

Fonte do visual: o protótipo aprovado `pokemon-beyond-hub.pages.dev`. Código-fonte e arte dele (valores das
skins, sons, geometria do console, animações, arte da tela-título SILPHWAVE usada com permissão) em
`Projetos Claude/referencias/prototipo-pokemon-beyond-hub/`; prints em `Projetos Claude/prints/hub-referencia/`.
Fonte do conteúdo e do funcionamento: este repositório. Regra de ouro: **muda o que aparece na tela; o motor
(login por ticket, `src/player-api`, hooks `use*`, `.ts` das features, `api/`, regras e capacidades) não muda.**

## 1. Referências

| Referência | O que levar | O que NÃO levar |
|---|---|---|
| Protótipo: console fechado → aberto | O Hub é um objeto: corpo vermelho com lente azul, LEDs, tela com moldura cinza, d-pad, A/B, START, botão de skin, telinha verde e LCD preto que "comentam" a tela. Tela-título noturna dentro da tela. | Os dados de exemplo e o código vanilla: tudo vira React sobre o motor real. |
| Protótipo: telas de jogo | Barra vermelha com título + hora + bateria; fundo creme pautado; cartões brancos de borda grossa preta com sombra creme deslocada; item com cursor fica vermelho; rodapé escuro com dicas `✚ escolher  A abrir  B voltar`; caixa de diálogo do Rotom com texto letra a letra. | Telas que só cabem em 151 espécies: o real tem 386, 42+ Pokémon, filtros, formulários. |
| Protótipo: ficha da espécie | Palco à esquerda (sprite de pixel grande, chão claro) com seletor 2D/3D; dados à direita: nome, pílulas de tipo, altura/peso, barras de status. | — |
| Site real atual (Vercel) | O conteúdo: Trainer Card da Liga, insígnias, Box, Time, loja de 23 ofertas, Beyond FM, Sistemas, todo o ADM. Os estados de sessão ("Abra novamente o Hub pelo WhatsApp"). | O visual de site comprido com cartões soltos, as fontes que nunca carregam, os remendos de CSS. |

## 2. Conceito

**O Hub É a Pokédex do treinador**: um console portátil que se abre na tela-título e liga como um jogo; cada parte
do Hub é uma tela dele, navegada com cursor, A e B, como um jogo de bolso. O jogador deve sentir que está **segurando
o próprio aparelho**, não visitando um site. O ADM é a **Central do Professor**: o mesmo mundo e as mesmas cores,
mas uma mesa de trabalho larga e calma, feita para ler e preencher sem pressa.

## 3. Paleta

Tokens do protótipo, mantidos com os mesmos valores:

| Token | Hex | Papel | Proporção (tela do jogador) |
|---|---|---|---|
| `--cream` | `#f4ecdc` | fundo das telas (pautado) | 55% |
| `--ink` | `#2b2b2b` | texto, bordas de 3px, rodapé de dicas | 20% |
| `--white` | `#ffffff` | cartões, caixas de diálogo | 12% |
| `--red` / `--red-dark` | `#d9433f` / `#a92f2c` | barra de título, item selecionado, ações | 8% |
| `--red-ui` | `#c83c38` | fundo de texto branco (barra, item com cursor, etiqueta ROTOM, link com foco): 5,0:1 com branco; `--red` fica para fundos sem texto, contornos e setas | — |
| `--teal` | `#187c8d` | barras de status, "capturado", links de dado | 3% |
| `--gold` | `#9a7621` | insígnias, shiny, nível | 1% |
| `--neon` / `--neon-soft` | `#b026ff` / `#e0b1ff` | só a Champion Store e a skin Champion | ≤1% (loja: 15%) |
| `--cream-2` | `#e9dcc3` | sombra deslocada dos cartões, linhas da pauta | — |

Corpo do console (skin padrão Kanto): `--body #dc0a2d`, `--body-hi #ff3f57`, `--body-lo #a3061f`, `--edge #4a0010`,
lente `#33a6e8`, botões A/teclas `#2b9be0`. **Skins** mantidas: Kanto, Pikachu, Sombra, Maré, Champion Neon, Pérola
(mesmos valores do protótipo); a skin muda só o corpo, nunca a tela.

Tela-título: noite `#2b2550`, violeta `#4a3f8c`, pêssego `#ffd59a`, menta `#7fd6c8` (só na abertura).
Tipos: as cores por tipo já existentes (`typeAccent`, ícones em `public/assets/type-icons`).

Contraste (mínimo AA): ink sobre cream 12,6:1; branco sobre red 4,0:1 → texto branco sobre vermelho só em
Press Start 2P ≥ 10px **negrito de pixel** ou ≥ 18px; texto longo sempre ink sobre cream/branco.

ADM (Central do Professor): cream `#f4ecdc` como mesa, branco nos painéis, ink no texto, red só em ações
destrutivas e no item ativo do menu lateral, teal nas ações comuns e links, gold para "atenção". 70/20/6/4.

## 4. Tipografia

Fontes **hospedadas no próprio site** (`public/fonts/`, licença OFL), porque a CSP só aceita fonte do próprio domínio:

| Papel | Fonte | Onde | Escala |
|---|---|---|---|
| Rótulo de jogo | **Press Start 2P** | barra de título, botões, tiles, pílulas, números de dex, hints | 9 / 10 / 12 / 16px, sempre MAIÚSCULAS, tracking 0 |
| Texto de jogo | **DotGothic16** | diálogo do Rotom, descrições, fichas, textos de Sistemas e da loja | 15 / 17 / 20px, altura de linha 1.4 |
| Texto de trabalho (só ADM e formulários longos) | **Atkinson Hyperlegible** | tabelas, campos, motivos, JSON do conteúdo | 14 / 16px, números tabulares |

Regras: Press Start 2P nunca em frase com mais de ~4 palavras; nada de itálico; títulos do ADM em Press Start 2P
12px, todo o resto do ADM em Atkinson. Sem fontes do sistema aparecendo em lugar nenhum.

## 5. Composição

**Jogador = console.** Estrutura fixa, conteúdo trocando dentro da tela:

- **Computador (≥ 900px):** console deitado ocupando a janela (como o protótipo): metade de cima = tela grande;
  metade de baixo = d-pad, START/skin, B/A, telinha verde (onde estou), **grade de atalhos** (Jornada, Dex, Time,
  Bolsa, Store, FM, Benef., Opções, Ajuda, Menu) e LCD preto (o que está selecionado + `vistos/total` e `Nv`).
- **Celular (< 900px):** console em pé: tela em cima ocupando ~70% da altura; controles embaixo (d-pad, START,
  telinha verde, B, A). A grade de atalhos não existe no celular: o MENU faz esse papel.
- **Dentro da tela**, toda tela tem 3 faixas: barra vermelha (título · hora · bateria), área creme, rodapé escuro
  de dicas. Ponto focal: o item com cursor (vermelho) ou o palco do Pokémon.
- **Listas grandes** (Pokédex 386, Box, armazenamento do Time, loja 23, inventário): grade de cartões dentro da tela
  com rolagem interna; o cursor rola a lista sozinho; o LCD mostra o detalhe do item sob o cursor.
- **Fichas** (espécie, Pokémon possuído): palco à esquerda + dados à direita (computador); palco em cima + dados
  embaixo (celular). Abas da ficha (Resumo / Golpes / Dados) viram páginas trocadas com ◀ ▶.
- **Abrir um item** cresce o cartão até virar a tela (como o protótipo); B encolhe de volta.
- **Formulários do jogador** (editar perfil, organizar Box, trocar time, aprender golpe): sempre como
  **escolhas de jogo** (lista com cursor + caixa de confirmação "Sim / Não"), nunca formulário de site.
- **Trainer Card**: a Jornada mostra o cartão como no protótipo (LEAGUE / TRAINER REGISTRATION LICENSE). A
  emissão do cartão Zhoulia (imagem gerada) continua igual por dentro; só a moldura do botão e do modal muda.
- **Beyond FM**: deixa de ser um botão flutuante sobre o site; vira a tela **FM** do console (capa, faixa, ◀ ▶,
  volume) e, tocando, a telinha verde mostra ♪ e o nome da faixa. O motor de áudio é o mesmo.
- **Estados** (carregando, sem sessão, ticket inválido, indisponível, 404): telas próprias do console, ditas pelo
  Rotom ("Bzzt! Não achei seu registro. Abra o Hub de novo pelo WhatsApp."), nunca página em branco.

**ADM = Central do Professor** (não é console): página larga com **menu lateral** fixo (8 módulos com ícone de
pixel e nome), cabeçalho com "CENTRAL DO PROFESSOR" + quem está logado + botão "voltar ao Hub"; conteúdo em painéis
brancos de borda 2px ink sobre a mesa creme. Ficha do jogador (Player 360) em **abas** (Perfil, Carteira,
Inventário, Pokémon, Batalha, Reparos) em vez de uma página enorme; toda ação perigosa pede o motivo numa caixa de
confirmação clara. Celular: o menu lateral vira lista no topo; tabelas viram cartões empilhados.

## 6. Materiais e textura

Um só material para arte e interface: **plástico de brinquedo + pixel**.
- Corpo: plástico liso com brilho de cima (`--body-hi`) e sombra embaixo (`--body-lo`), cantos arredondados grandes,
  borda escura `--edge`. Botões em relevo que afundam 2px ao apertar.
- Tela: moldura cinza com dois parafusos e grelha de alto-falante; vidro sem reflexo exagerado.
- Dentro da tela: **bordas de 3px ink**, cantos 6px, sombra dura deslocada 3px (`--cream-2`), **zero desfoque**,
  zero degradê (exceto o corpo plástico). Pauta horizontal fina no creme.
- Imagens: sprites 2D com `image-rendering: pixelated`; artes oficiais e fotos da loja com moldura de cartão.

**2D e 3D (decisão do dono):**
- **2D = os sprites de pixel do protótipo**: sprite animado Black/White (PokeAPI, até o nº 649; acima disso, o
  sprite parado; costas animadas onde existem). Entram pela camada `src/visual-assets` (registry), nunca direto na
  tela. Shiny usa a versão shiny do mesmo conjunto.
- **3D = os modelos do próprio repositório** (`GenerationsPokemonViewer`, Generations/Cobblemon), com as regras
  atuais: um contexto WebGL por vez, só nas fichas, volta ao 2D se falhar. Seletor 2D/3D como no protótipo (▲ ▼).

## 7. Movimento

Família: **degraus de jogo** (`steps()`), curtos; só o console físico usa curva suave.

1. **Ligar** — tela-título (arte noturna, PRESS START piscando) → START → flash branco → logo cai (`steps(12)`, 1,3s)
   → menu. Sem movimento reduzido: corte direto para o menu com fade de 200ms.
2. **Trocar de tela** — cortina em 6 degraus (0,38s, `steps(6)`). Reduzido: troca instantânea.
3. **Abrir/fechar item** — o cartão cresce até a tela (0,35s) e encolhe no B. Reduzido: troca instantânea.
4. **Cursor** — moldura vermelha piscando em 2 degraus (0,6s); seta ▼ da caixa de diálogo pulando. Reduzido: parado.
5. **Rotom fala** — texto letra a letra (~30 letras/s; A completa a frase); LED amarelo pisca enquanto fala.
   Reduzido: frase inteira de uma vez.
- No computador, o console **abre** (tampa desliza, 1,1s, `cubic-bezier(.3,.05,.25,1.1)`) só na primeira entrada.
- **Nunca se mexem**: textos de dados, tabelas, o ADM inteiro (só foco e hover), o fundo enquanto se lê.
- Sons curtos de interface (cursor, A, B, erro), desligáveis em Opções e desligados por padrão até o primeiro toque.

## 8. Computador × celular (interação)

| | Computador | Celular |
|---|---|---|
| Navegar | setas/WASD, Enter/Z = A, Esc/X = B, mouse: passar = cursor, clicar = abrir | tocar = abrir (cursor vai junto); d-pad e A/B na tela também funcionam |
| Atalhos | grade de 10 atalhos sempre visível | só pelo MENU (START) |
| Ficha | palco e dados lado a lado | palco em cima, dados embaixo |
| Listas | 4–6 colunas | 2–3 colunas |
| ADM | menu lateral + conteúdo largo | menu no topo, tabelas viram cartões |

Botões de toque ≥ 44px; a tela nunca rola a página inteira (só a área interna); `safe-area` respeitada.

## 9. Não fazer

- Site comprido com seções empilhadas dentro da tela; cartões soltos sem a moldura do console.
- Fonte do sistema, Inter/Plex, itálico, texto longo em Press Start 2P.
- Desfoque, brilho neon fora da loja, degradê dentro da tela, sombra suave, ícones genéricos de biblioteca.
- Buscar imagem de fora direto no componente (sempre pela camada visual).
- Formulário de site no lado do jogador; console no ADM.
- Abrir mais de um 3D ao mesmo tempo; 3D em grade.

## 10. Decisões que tomei e você não pediu (confira)

1. ADM como "Central do Professor" com menu lateral e Player 360 em abas.
2. Fonte Atkinson Hyperlegible só no ADM e em campos longos (o pixel cansa para ler tabela).
3. Beyond FM vira a tela FM do console (em vez do botão flutuante), com o nome da faixa na telinha verde.
4. Sons de interface do protótipo voltam, começando desligados até o primeiro toque.
5. A tela de Sistemas (textos longos) usa DotGothic16 em páginas viradas com ◀ ▶, como a descrição da loja no protótipo.

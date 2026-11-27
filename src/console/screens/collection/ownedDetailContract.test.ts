import { describe, expect, it } from 'vitest';
import reexport from '../../../features/collection/OwnedPokemonDetailPage.tsx?raw';
import page from '../../../features/collection/OwnedPokemonDetailPageReal.tsx?raw';
import main from '../../../main.tsx?raw';
import stage from '../pokedex/SpeciesStage.tsx?raw';
import dialogHook from '../../useConsoleDialog.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre estes CSS).
const ownCss = import.meta.glob(['./owned-detail.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./owned-detail.css'] ?? '';

// A plaquinha MENU (Ruling 1 da etapa 3) mudou do owned-pokemon-detail-menu.css antigo para a seção dela no
// owned-detail.css (etapa 8, Task 2): os asserts são os mesmos, agora sobre a seção.
const menuCss = css.slice(css.indexOf('Ruling 1 — plaquinha MENU'));

// Todos os .ts/.tsx de src e o index.html como texto: ninguém importa os CSS apagados da ficha.
const sources = {
  ...(import.meta.glob(['../../../**/*.{ts,tsx}', '!../../../**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob('../../../../index.html', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
};

// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob([
  '../../../features/collection/owned-pokemon-detail.css',
  '../../../features/collection/owned-pokemon-detail-review-polish.css',
  '../../../features/collection/owned-pokemon-detail-menu.css',
]);
const DELETED_NAMES = [
  'owned-pokemon-detail.css',
  'owned-pokemon-detail-review-polish.css',
  'owned-pokemon-detail-menu.css',
];

const FORBIDDEN_MARKERS = [
  'SEM MUTAÇÃO LOCAL',
  'SALVAR COM API',
  'APLICAR COM API',
  'Requer API do RPG',
  'API PENDENTE',
  'ORDEM NÃO SALVA',
  'PRÉVIA LOCAL',
  'TROCA EM PRÉVIA',
  'Nenhuma mudança é aplicada localmente',
  'regras reais do RPG',
  'Abrir build de',
];

describe('ficha do Pokémon do jogador como tela do console', () => {
  it('mantém o arquivo, o export e o motor', () => {
    expect(reexport).toContain("export { OwnedPokemonDetailPage } from './OwnedPokemonDetailPageReal'");
    expect(page).toContain('export function OwnedPokemonDetailPage({');
    expect(page).toContain("returnHref = '/pokemon'");
    for (const engine of [
      'useOwnedPokemonCollection',
      'usePlayerPortalMoveChoices',
      'createOwnedPokemonView',
      'findOwnedPokemonView',
      'readCollectionSession',
      'applyCollectionFilters',
      'getPokemon3dCapability',
      'readOwnedPokemonVisualPreference',
      'rememberOwnedPokemonVisualPreference',
      'expectedPokemonRevision',
      'moveChoices.resolve({ choiceId, replaceSlotNo, expectedPokemonRevision })',
      'await collection.refresh()',
      "result.status === 'authenticated' || result.status === 'stale'",
      "get('focus') === 'moves'",
      "'journey-lead'",
    ]) {
      expect(page).toContain(engine);
    }
    expect(page).not.toContain('readTeamDraftOrder');
  });

  it('contratos do App e do menu (Ruling 1)', () => {
    expect(page).toContain('navClass="owned-pokemon-side-nav"');
    expect(page).toContain('className="owned-detail-stage-actions"');
    expect(page).toContain('<HubMenuTrigger />');
    expect(page).toContain("prevHref: `/pokemon/");
    expect(page).toContain("nextHref: `/pokemon/");
    expect(page).toContain('data-nav-mode="up"');
    expect(page).toContain('data-console-back');
    expect(page).toContain("kind: 'shrink'");
    expect(menuCss).toMatch(/\.owned-detail-stage-actions\s*\{[^}]*display:\s*flex/s);
    expect(menuCss).not.toMatch(/blur\(|backdrop-filter|rgba\(/);
  });

  it('a plaquinha MENU no tamanho aprovado: MENU em .68rem com .07em e a grade de 16px com quadradinhos de 5px', () => {
    // o pokedex-qa-fixes.css apagado na Task 1 dava esse tamanho; a seção da plaquinha o guarda (etapa 8, Task 2)
    expect(menuCss).toMatch(
      /\.owned-detail-stage-actions \.hub-menu-trigger > span:last-child \{\s*font-size: 0\.68rem;\s*letter-spacing: 0\.07em;\s*\}/,
    );
    expect(menuCss).toMatch(
      /\.owned-detail-stage-actions \.hub-menu-trigger-grid \{\s*width: 16px;\s*height: 16px;\s*grid-template-columns: repeat\(2, 5px\);\s*grid-template-rows: repeat\(2, 5px\);\s*gap: 3px;\s*\}/,
    );
  });

  it('forma certa no sprite e catálogo ausente não quebra', () => {
    expect(page).toContain('<OwnedPokemonImage');
    expect(page).toContain('formSlug={record.formSlug}');
    expect(page).toContain('speciesSlug={record.speciesSlug}');
    expect(page).toContain('record.dex !== null');
    expect(page).toContain('<SpeciesStage');
    expect(page).toContain('renderSprite=');
  });

  it('golpe novo pelo menu de escolha e caixa de confirmação, com trava contra envio duplo', () => {
    expect(page).toContain('<ChooseMenu');
    expect(page).toContain('<ConfirmBox');
    expect(page).toContain('moveChoiceOptions(');
    expect(page).toContain('NOVO GOLPE:');
    expect(page).toContain('submittingRef');
    expect(page).not.toContain('<dialog');
    expect(page).not.toContain('aria-modal');
    // Outra escolha salvando: a caixa não fica parada na tela sem responder (só a que salva continua).
    expect(page).toContain('decision && !moveLearningBlocked && (saving || !locked)');
  });

  it('a busca tira acentos com o escape visível (não com marcas invisíveis no código)', () => {
    expect(page).toContain(".replace(/[\\u0300-\\u036f]/g, '')");
    expect(page).not.toMatch(/[\u0300-\u036f]/);
  });

  it('voltando ao Time, a ficha deixa o Pokémon da tela na memória do Time', () => {
    expect(page).toContain("rememberScreenItem(TEAM_MEMORY, recordInstanceId)");
  });

  it('as mesmas frases de antes', () => {
    for (const text of [
      'Sincronizando registro oficial…',
      'Sessão do treinador indisponível.',
      'Pokémon não encontrado na sua coleção.',
      'VOLTAR AO CONTEXTO',
      'APRENDIZADO PENDENTE',
      'BLOQUEADO EM BATALHA',
      // D7: a placa sem acento agudo no pixel
      'FALTA DECIDIR',
      'Selecione o golpe que será substituído. A alteração só é salva após confirmar.',
      'Finalize a batalha ativa antes de alterar os movimentos.',
      'Sincronizando decisões de aprendizado…',
      'Abra o Hub novamente pelo WhatsApp para consultar decisões de aprendizado.',
      'Não foi possível verificar decisões de aprendizado agora.',
      'Nenhuma decisão de aprendizado está pendente para este Pokémon.',
      'Nenhum movimento registrado.',
      'MOVIMENTO INDISPONÍVEL',
      'CATÁLOGO INDISPONÍVEL',
      'NÍVEL MÁXIMO',
      'VALORES INDIVIDUAIS',
      'NA POKÉDEX',
      'Apresentação da espécie indisponível na release atual.',
      'SALVANDO…',
      '3D shiny ainda não está disponível neste pipeline',
    ]) {
      expect(page).toContain(text);
    }
    for (const marker of FORBIDDEN_MARKERS) expect(page).not.toContain(marker);
  });

  it('console: cursor, abas, Rotom, sem cabeçalho de site', () => {
    expect(page).toContain('useConsoleChrome');
    expect(page).toContain('useConsoleRoute');
    expect(page).toContain('role="tablist"');
    expect(page).toContain('data-cursor=""');
    expect(page).toContain('<RotomDialog');
    expect(page).not.toContain('HubModuleHeader');
    expect(page).not.toContain('window.scrollY');
  });

  it('gate 1: forma, 3D que falhou, aba que vai junto, anúncio, tela verde, abas e sessão lida uma vez', () => {
    // C1: forma alternativa mostra o marcador no palco (nunca o palco vazio)
    expect(page).toContain('hasOwnSprite(record.formSlug, record.speciesSlug)');
    expect(page).toContain('odt-form-mark');
    expect(css).toMatch(/\.odt-screen \.pds-stage \.pokemon-asset-placeholder\.pds-sprite\s*\{[^}]*visibility: visible/);
    // C2: o 3D que falhou fica no estado com TENTAR (como a Pokédex), sem voltar sozinho ao 2D
    const failed = page.slice(page.indexOf('onModelFailed={'), page.indexOf('onChooseMode='));
    expect(failed).toContain("setModelCapability('failed')");
    expect(failed).not.toContain("setVisualMode('2d')");
    // C3: a aba só vai junto quando o palco aceita a virada
    expect(stage).toMatch(/lastNavAtRef\.current = now;\s*onTurnAccepted\?\.\(\);/);
    expect(page).toContain('onTurnAccepted={rememberTabOnTurn}');
    expect(page).not.toContain('onClickCapture');
    // C6: o palco anuncia o Pokémon do jogador (e ao chegar por ◀ ▶)
    expect(page).toContain('announce: recordAnnouncement(');
    expect(page).toContain('announceOnMount={arrivedByTurn}');
    expect(stage).toContain('labels?.announce ?? speciesAnnouncement(');
    // A3: a telinha verde diz FICHA
    expect(page).toContain("green: 'FICHA'");
    // X4: aria-controls só na aba com painel desenhado
    expect(page).toContain('aria-controls={activeTab === tab ? `odt-panel-$' + '{tab}` : undefined}');
    // X6: a sessão da Box é lida uma vez
    expect(page).toContain('useMemo(readCollectionSession, [])');
    // A6: rótulos em português, sem NOVO GOLPE duplicado
    for (const label of ['NATUREZA', 'HABILIDADE', 'ATAQUE', 'DEFESA', 'AT. ESP.', 'DEF. ESP.', 'VELOC.']) {
      expect(page).toContain(label);
    }
    for (const label of ["'NATURE'", "'ABILITY'", "'ATTACK'", "'SP. ATK'", "'SPEED'"]) {
      expect(page).not.toContain(label);
    }
    expect(page.match(/NOVO GOLPE/g)).toHaveLength(2); // a placa e o título do LCD
    // M1: esquecer golpe começa no NÃO
    expect(page).toMatch(/<ConfirmBox[\s\S]*?defaultNo/);
    // K4: dicas e ▼ seguem o diálogo que está de fato na tela; D8: natureza em português; D2: abas ao topo
    expect(page).toContain("const hintView = !record ? 'state' : dialogOpen ? 'choose' : stageView;");
    expect(page).toContain('moreBelow && !dialogOpen');
    expect(page).toContain('natureLabel(record.nature)');
    expect(page).toContain("tabEl.scrollIntoView({ block: 'start' })");
    expect(css).toMatch(/\.odt-screen \.pds-tog\s*\{[^}]*flex-direction: column/);
    expect(css).toMatch(/\.odt-move-cat\s*\{[^}]*font: 15px\/1\.2 var\(--font-game\)/);
    // A2: os quatro golpes antes do aprendizado pendente, e o ▼ no pé
    expect(page.indexOf('MOVESET ATUAL')).toBeLessThan(page.indexOf('APRENDIZADO PENDENTE'));
    // E2: 2D/3D na calha direita, abaixo do ▶, 44 × 44; E6: menu e SIM/NÃO no mesmo lugar, rolagem de antes devolvida;
    // E7: rótulo acentuado em DotGothic
    expect(css).toMatch(/\.odt-screen \.pds-tog button\s*\{\s*min-width: 44px;\s*min-height: 44px;/);
    expect(css).toMatch(/\.odt-learn-choice > \.cs-choose,\s*\.odt-learn-choice > \.cs-confirm\s*\{[^}]*position: absolute/);
    expect(page).toContain('pushedFromRef.current = info.scrollTop;');
    // F5: a fonte é do grupo — um rótulo acentuado põe a lista inteira em DotGothic 15px; o rótulo ESPÉCIE fica só
    // para o leitor de tela (nenhum DotGothic no nível dos títulos em Press Start)
    expect(page).toContain("const accented = rows.some(([label]) => ACCENTED.test(label));");
    expect(page).toContain("className={`pds-rows$" + "{accented ? ' is-accented' : ''}`}");
    expect(page).toContain('<span className="pds-sr">ESPÉCIE: </span>');
    expect(css).toMatch(/\.odt-screen \.pds-rows\.is-accented dt\s*\{\s*font: 15px\/1\.3 var\(--font-game\);/);
    expect(css).not.toContain('.odt-dex-link > span');
    // F4: tela baixa — chip único 44 × 44 que alterna 2D/3D, palco clamp(110px, 45cqh, 260px), sem a linha do lugar
    expect(page).toContain('toggleChip');
    expect(stage).toContain('aria-pressed={mode === ' + "'model'}");
    expect(stage).toContain("aria-label={labels?.chip ?? '2D 3D: ver em 3D'}");
    expect(css).toMatch(/#console-screen\[data-short\] \.odt-screen \.pds-tog\s*\{\s*display: none;/);
    expect(css).toMatch(/#console-screen\[data-short\] \.odt-screen \.pds-tog-chip\s*\{[^}]*width: 44px;[^}]*height: 44px;/);
    expect(css).toMatch(/#console-screen\[data-short\] \.odt-screen \.pds-frame\s*\{\s*height: clamp\(110px, 45cqh, 260px\);/);
    expect(css).toMatch(/#console-screen\[data-short\] \.odt-screen \.odt-place\s*\{\s*display: none;/);
    // 3D que falhou no palco estreito: sem o selo 3D OFF (fica "3D falhou" + TENTAR)
    expect(css).toContain(".odt-screen .pds-model-plate:has(~ .pds-model-status .pds-chip-button[aria-label='Tentar novamente'])");
    // I1: a coluna larga cuida da própria rolagem com diálogo aberto; o diálogo não devolve por cima
    expect(page).toContain('data-dialog-scroll-owner=""');
    expect(dialogHook).toContain("const ownsScroll = Boolean(scroller?.hasAttribute('data-dialog-scroll-owner'));");
    expect(dialogHook).toContain('if (scroller?.isConnected && !ownsScroll) scroller.scrollTop = savedTop;');
    // F9: máscara chapada de 12px nas bordas do rolável só quando rola daquele lado
    expect(page).toContain("node.toggleAttribute('data-edge-top', node === el && el.scrollTop > 2);");
    expect(css).toMatch(/\.odt-screen\[data-edge-top\]::before,\s*\.odt-screen\[data-edge-bottom\]::after\s*\{\s*display: block;/);
    // G3: com diálogo a máscara do alto fica (só a do pé sai no celular); na coluna larga o diálogo fica acima dela
    expect(css).not.toContain('.odt-screen:has([data-console-dialog])::before');
    expect(css).toMatch(/\.odt-screen:has\(\[data-console-dialog\]\)::after\s*\{\s*display: none;/);
    expect(css).not.toContain('.odt-info:has([data-console-dialog])::before');
    expect(css).toMatch(/\/\* acima das máscaras da coluna \(G3\) \*\/\s*z-index: 7;/);
    // G6: menu e SIM/NÃO em largura inteira, SIM/NÃO lado a lado no celular de pé; 4 / 4 sobre SLOTS a 320;
    // seção órfã entra na dobra
    expect(css).toMatch(/\.odt-learn-choice > \.cs-choose\s*\{\s*width: 100%;\s*max-width: none;/);
    expect(css).toMatch(/\.odt-learn-choice \.cs-confirm-choices\s*\{\s*flex: 1 1 100%;\s*flex-direction: row;/);
    expect(css).toMatch(/\.odt-slots\s*\{\s*display: inline-flex;\s*flex-direction: column;/);
    expect(page).toContain("const EDGE_TITLES = '.pds-section-title, .odt-learn-title';");
    expect(page).toContain('.odt-tab-count');
    // G9: o nome do chip começa pelo texto à vista
    expect(page).toContain("chip: '2D 3D: ver em 3D',");
    // E1: o ▼ vai à barra de dicas
    expect(page).toContain('more: Boolean(record) && moreBelow && !dialogOpen');
    expect(page).not.toContain('className="pds-more"');
  });

  it('gate 1: movimento (M8, M9) e o selo da aba GOLPES (A1)', () => {
    expect(css).not.toContain('odt-grow');
    expect(css).toMatch(/\.odt-new-move \.odt-new-move-action\s*\{[^}]*color: var\(--red-dark\);[^}]*animation: odt-blink 0\.6s steps\(2, jump-none\) 3;/);
    expect(css).toMatch(/\.odt-tab-count\s*\{[^}]*position: absolute/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
  });

  it('apaga o CSS antigo da ficha e ninguém mais importa esses arquivos', () => {
    expect(Object.keys(deletedFiles)).toEqual([]);
    for (const [file, text] of Object.entries(sources)) {
      for (const name of DELETED_NAMES) {
        if (text.includes(name)) throw new Error(`${file} ainda cita ${name}`);
      }
    }
    expect(main).not.toContain('owned-pokemon-detail-review-polish');
  });

  it('CSS da ficha segue a DA: sem desfoque nem degradê, nada abaixo de 9px, toque 44px, movimento reduzido', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).toContain('.owned-pokemon-side-nav');
    expect(css).not.toMatch(/blur\(|backdrop-filter|gradient\(/);
    expect(css).not.toMatch(/font-size:\s*[1-8]px/);
    expect(css).not.toMatch(/font:\s*(?:[a-z-]+\s+)*[1-8]px/);
    for (const match of css.matchAll(/font(?:-size)?:\s*(?:[a-z-]+\s+)*([\d.]+)(r?em)\b/g)) {
      expect(Number(match[1]) * 16, match[0]).toBeGreaterThanOrEqual(9);
    }
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('min-height: 44px');
  });
});

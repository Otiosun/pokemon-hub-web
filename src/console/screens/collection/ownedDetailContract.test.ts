import { describe, expect, it } from 'vitest';
import reexport from '../../../features/collection/OwnedPokemonDetailPage.tsx?raw';
import page from '../../../features/collection/OwnedPokemonDetailPageReal.tsx?raw';
import main from '../../../main.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre estes CSS).
const ownCss = import.meta.glob(['./owned-detail.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./owned-detail.css'] ?? '';

const menuCssFiles = import.meta.glob(['../../../features/collection/owned-pokemon-detail-menu.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const menuCss = menuCssFiles['../../../features/collection/owned-pokemon-detail-menu.css'] ?? '';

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
]);
const DELETED_NAMES = ['owned-pokemon-detail.css', 'owned-pokemon-detail-review-polish.css'];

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
      'DECISÃO NECESSÁRIA',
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
    expect(css + menuCss).not.toMatch(/font-size:\s*[1-8]px/);
    expect(css + menuCss).not.toMatch(/font:\s*(?:[a-z-]+\s+)*[1-8]px/);
    for (const match of css.matchAll(/font(?:-size)?:\s*(?:[a-z-]+\s+)*([\d.]+)(r?em)\b/g)) {
      expect(Number(match[1]) * 16, match[0]).toBeGreaterThanOrEqual(9);
    }
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('min-height: 44px');
  });
});

import { describe, expect, it } from 'vitest';
import { journeyActions } from './journeyView';
import page from '../../../features/journey/JourneyPageV2.tsx?raw';
import license from './JourneyLicense.tsx?raw';
import battle from './JourneyBattle.tsx?raw';
import edit from './JourneyEdit.tsx?raw';
import view from './journeyView.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const ownCss = import.meta.glob(['./journey-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./journey-screen.css'] ?? '';

// Todos os .ts/.tsx de src como texto: ninguém importa os CSS apagados da Jornada.
const sources = import.meta.glob(['../../../**/*.{ts,tsx}', '!../../../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const DELETED = [
  'journey-page.css',
  'journey-page-review-fixes.css',
  'journey-uat-polish.css',
  'journey-benefits-entry.css',
];
// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob([
  '../../../features/journey/journey-page.css',
  '../../../features/journey/journey-page-review-fixes.css',
  '../../../features/journey/journey-uat-polish.css',
  '../../../features/journey/journey-benefits-entry.css',
]);
const keptFiles = import.meta.glob(['../../../features/journey/journey-trainer-card-v2.css']);

// os links das ações saem de journeyActions (journeyView); a página os desenha
const screen = `${page}\n${license}\n${battle}\n${view}`;

describe('Jornada: contrato da página', () => {
  it('o motor continua o mesmo', () => {
    for (const hook of [
      'usePlayerPortalLocation',
      'usePlayerPortalBattle',
      'useOwnedPokemonCollection',
      'usePlayerPortalMoveChoices',
      'usePlayerPortalPokedex',
      'createJourneyProfileView',
      'TRAINER_CARD_EMITTED_EVENT',
      'getTrainerCardEmissionReadiness',
      'ShareTrainerCardV2',
    ]) {
      expect(page, hook).toContain(hook);
    }
    expect(page).toContain('export function JourneyPageV2({');
  });

  it('links e navegação iguais', () => {
    expect(screen).toContain('?origin=journey-lead');
    expect(screen).toContain('/jornada/inventario');
    expect(screen).toContain('/jornada/beneficios');
    expect(page).toContain('data-hub-parent={action.parent}');
    const actions = journeyActions({
      cardLabel: null,
      isZhoulia: false,
      canEditProfile: false,
      pending: { count: 1, pokemon: 'Pikachu', move: 'Surf', instanceId: 'p1', blocked: false },
      battle: null,
    });
    const byId = Object.fromEntries(actions.map((action) => [action.id, action]));
    expect(byId.moves).toMatchObject({ href: '/pokemon/p1?focus=moves', parent: '/jornada' });
    expect(byId.benefits).toMatchObject({ href: '/jornada/beneficios', parent: '/jornada' });
    expect(byId.bag).toMatchObject({ href: '/jornada/inventario' });
    expect(byId.bag?.parent).toBeUndefined();
    expect(screen).toContain('?focus=moves');
  });

  it('uma só região do leitor de tela, na página', () => {
    expect(page.match(/role="status"/g) ?? []).toHaveLength(1);
    expect(license).not.toContain('role="status"');
    // a insígnia é uma imagem DENTRO do item da lista (axe: list só aceita <li> como filho)
    expect(license).not.toMatch(/<li[^>]*role="img"/s);
    expect(license).toContain('className="journey-badge-mark"');
    expect(battle).not.toContain('role="status"');
  });

  it('as abas são um tablist com ◀ ▶ e painéis que existem', () => {
    expect(license).toContain('role="tablist"');
    expect(license).toContain('role="tab"');
    expect(license).toContain('role="tabpanel"');
    expect(license).toContain('data-cursor-adjust="x"');
    expect(license).toContain('aria-controls={`journey-panel-');
    for (const id of ['card', 'sobre', 'registro']) {
      expect(license).toContain(`id="journey-panel-${id}"`);
      expect(license).toContain(`aria-labelledby="journey-tab-${id}"`);
    }
    expect(license).toContain('id="journey-trainer-name"');
    expect(page).toContain("'journey'");
    expect(page).toContain('rememberScreenItem(');
  });

  it('a batalha é uma sub-tela com B', () => {
    expect(page).toContain("subview: 'battle'");
    expect(page).toContain('data-console-back');
    expect(battle).toContain('Continue a batalha pelo WhatsApp.');
    expect(battle).toContain('hpTone(');
    expect(battle).toContain('PP —');
  });

  it('peças do console', () => {
    expect(page).toContain('kind="journey"');
    expect(page).toContain("green: 'JORNADA'");
    expect(license).toContain('<OwnedSprite');
    expect(license).toContain('max={2}');
    expect(page).toContain('plateClass(');
  });

  it('sai o cabeçalho de site, os <details>, os CSS antigos e a arte remota', () => {
    expect(page).not.toContain('HubModuleHeader');
    expect(screen).not.toContain('<details');
    expect(screen).not.toContain('raw.githubusercontent');
    expect(Object.keys(deletedFiles)).toEqual([]);
    for (const [path, source] of Object.entries(sources)) {
      for (const file of DELETED) expect(source, path).not.toContain(file);
    }
  });

  it('o CSS do cartão compartilhável continua (CI do Trainer Card)', () => {
    expect(Object.keys(keptFiles)).toHaveLength(1);
  });

  it('cor do perfil pelos tokens; nome longo não estoura', () => {
    expect(css).toMatch(/\[data-profile-accent=["']crimson["']\][^{]*\{[^}]*var\(--red-dark\)/);
    expect(css).toMatch(/\[data-profile-accent=["']blue["']\][^{]*\{[^}]*var\(--accent-blue\)/);
    expect(css).toMatch(/\.journey-name\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/@container journey \(min-width: 720px\)/);
  });

  it('editar perfil: mesmas chamadas, mesmas mensagens, gravação travada por ref', () => {
    const both = `${page}
${edit}`;
    for (const text of [
      'createActionLatch',
      'defaultNo',
      'updatePlayerPortalProfileCustomization',
      'publishPlayerPortalProfileUpdate',
      'accept="image/*"',
      'Use uma idade inteira entre 1 e 150, ou deixe o campo vazio.',
      'Abra novamente o Hub pelo WhatsApp para salvar o perfil.',
      'Não foi possível salvar a personalização agora.',
      'Alterar imagem de capa',
      'Alterar foto de perfil',
      'Perfil salvo.',
      'Salvar o perfil?',
      'Descartar as mudanças?',
      'SALVAR PERFIL',
      'SALVANDO…',
      'DESCARTAR',
      'Nome, região, nível e progresso continuam ligados ao registro oficial.',
    ]) {
      expect(both, text).toContain(text);
    }
    expect(page).toContain("subview: 'edit'");
    expect(page).toContain("'PERFIL'");
    // o editor é uma sub-tela com B, a escolha de cor é um ChooseMenu e as perguntas são ConfirmBox
    expect(edit).toContain('data-console-back');
    expect(edit).toContain('<ChooseMenu');
    expect(edit).toContain('<ConfirmBox');
    expect(edit).toContain('<TextEntry');
    expect(edit).toContain('plateFont(');
    expect(edit).not.toContain('role="status"');
    // a página desenha a ação EDITAR PERFIL (não a filtra mais) e o cartão sem foto abre a edição
    expect(page).not.toContain("action.id !== 'edit'");
    expect(page).not.toContain('[, setEditing]');
    // banner e foto: um botão do cursor de verdade abre o input escondido (com os aria-label de antes)
    expect(edit).toMatch(/<button[^>]*className=\{`journey-edit-row is-file[^>]*data-cursor=""/s);
    expect(edit).toContain('fileRefs.current[row]?.click()');
    expect(edit).toMatch(/type="file"\s*accept="image\/\*"\s*className="cs-sr"/);
    expect(edit).not.toContain('tabIndex={0}');
    expect(edit).not.toContain('<label');
    expect(edit).not.toContain('biome-ignore');
    // a sub-tela saindo com um diálogo aberto avisa a página (o ▼ da licença não fica escondido)
    expect(edit).toContain('() => onDialog(null)');
  });
});

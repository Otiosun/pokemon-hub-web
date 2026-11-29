import { describe, expect, it } from 'vitest';
import page from '../../../features/journey/JourneyPageV2.tsx?raw';
import rotom from '../../RotomDialog.tsx?raw';
import shellInput from '../../useConsoleInput.ts?raw';
import battle from './JourneyBattle.tsx?raw';
import edit from './JourneyEdit.tsx?raw';
import license from './JourneyLicense.tsx?raw';
import { journeyActions } from './journeyView';
import view from './journeyView.ts?raw';
import strip from './stripWhole.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const ownCss = import.meta.glob(['./journey-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./journey-screen.css'] ?? '';

// Quem ainda cita um CSS apagado: o src/styles/legacyCleanup.test.ts lê o src uma vez para todos (etapa 8, B12).
// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob([
  '../../../features/journey/journey-page.css',
  '../../../features/journey/journey-page-review-fixes.css',
  '../../../features/journey/journey-uat-polish.css',
  '../../../features/journey/journey-benefits-entry.css',
]);
// a arte do cartão compartilhável mudou dos journey-trainer-card-*.css antigos para trainer-card-art.css (etapa 8, Task 2)
const keptFiles = import.meta.glob(['./trainer-card-art.css']);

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

describe('Jornada: portão r1 (G1–G20)', () => {
  it('G1: a faixa da Jornada cresce com o recado (sem prolongamento por cima das abas) e mede de novo', () => {
    expect(page).toContain('grow');
    expect(page).toContain('<JourneyCounters counters={strip.counters} />');
    expect(css).toMatch(/\.cs-strip\.journey-strip\.is-grow\s*\{[^}]*height: auto;/);
    expect(css).toMatch(/\.journey-strip\.is-grow \.strip-msg\s*\{[^}]*position: static;/);
    expect(page).toContain('useStickyHeads(sectionRef');
  });

  it('G2: a linha-resumo existe só no celular e o cursor começa à vista', () => {
    expect(page).toContain('journeySummary(actions)');
    expect(page).toContain('data-item="summary"');
    expect(css).toMatch(/\.journey-layout > \.journey-summary\s*\{\s*display: none;/);
    expect(page).toContain('firstCursor(sectionRef.current)');
  });

  it('G3: diálogos do PERFIL com véu, pergunta no pé, menu na linha COR, entrada no alto do véu', () => {
    expect(edit).toContain('className="journey-edit-veil"');
    expect(edit).toContain('journey-edit-dock is-confirm');
    expect(edit).toContain('journey-edit-dock is-accent');
    expect(edit).toContain('journey-edit-dock is-text');
    expect(edit).toContain('onInput: setLiveTitle');
    expect(css).toMatch(/#console-screen:has\(\.journey-edit-veil\)\s*\{\s*overflow: hidden;/);
    // a idade recusada fica no cartão IDADE (A10)
    expect(edit).toContain('aria-describedby={invalid ? AGE_HINT_ID : undefined}');
    expect(edit).toContain('invalid: AGE_HINT');
  });

  it('G11/G18: a batalha fala logo abaixo do TURNO, tem a linha do leitor por lado, e só consulta com sessão', () => {
    expect(battle.indexOf('journey-battle-talk')).toBeLessThan(battle.indexOf('journey-field'));
    expect(battle).toMatch(/<p className="cs-sr"[^>]*>\s*\{spoken\}\s*<\/p>/);
    expect(page).toContain('{watchBattle ? <BattleWatch onState={onBattleState} /> : null}');
    expect(page).toContain("const watchBattle = playerPortalSession.status === 'authenticated';");
  });

  it('G12/G13: som de página nas abas, erro com som e faixa piscando, a batalha que termina avisa', () => {
    expect(license).toContain("sfx.play('page')");
    expect(page).toContain("sfx.play('error')");
    expect(page).toContain("'A batalha terminou.'");
  });

  it('G20: um h1 por tela, igual ao título; o nome do treinador é h2', () => {
    expect(page).toMatch(
      /<h1 className="cs-sr">\s*\{view === 'battle' \? 'BATALHA' : view === 'edit' \? 'PERFIL' : 'JORNADA'\}\s*<\/h1>/,
    );
    expect(page.match(/<h1[\s>]/g) ?? []).toHaveLength(1);
    expect(license).toContain('<h2 className="journey-name" id="journey-trainer-name">');
    expect(license).toContain('Parceiro: ${lead.nickname}, Nv ${lead.level}');
  });
});

/** As regras do CSS (seletor e declarações), inclusive as de dentro de @container/@media. */
function cssRules(source: string): { selector: string; body: string }[] {
  const out: { selector: string; body: string }[] = [];
  const clean = source.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const match of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    out.push({ selector: (match[1] ?? '').trim(), body: match[2] ?? '' });
  }
  return out;
}

describe('Jornada — rodada 2 do portão', () => {
  it('R1: nenhuma regra que dá display a um painel das abas vence o [hidden] (SOBRE/REGISTRO trocam no computador)', () => {
    expect(css).toMatch(/\.journey-panel\[hidden\]\s*\{\s*display:\s*none/);
    const offenders: string[] = [];
    for (const { selector, body } of cssRules(css)) {
      const display = /display:\s*([a-z-]+)/.exec(body)?.[1];
      if (!display || display === 'none') continue;
      for (const one of selector.split(',')) {
        // o sujeito do seletor (a última parte) é o painel?
        const subject =
          one
            .trim()
            .split(/[\s>+~]+/)
            .pop() ?? '';
        if (subject.includes('.journey-panel') && !subject.includes(':not([hidden])'))
          offenders.push(one.trim());
      }
    }
    expect(offenders).toEqual([]);
    // a regra larga da licença existe, mas só para o painel visível
    expect(css).toContain(
      '#console-screen:not([data-short]) .journey-panel.is-card:not([hidden]) {',
    );
  });

  it('R3: o pé do PERFIL tem a máscara de papel pautado (sem degradê) e a rolagem para acima dele', () => {
    const foot = /\.journey-edit-foot \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(foot).toContain('padding: 16px 0 10px;');
    expect(foot).toContain(
      'linear-gradient(var(--paper-rule) 1px, transparent 1px) 0 0 / 100% 3px',
    );
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\):has\(\.journey-edit-foot\) \{\s*scroll-padding-bottom: 86px;/,
    );
    // no computador as linhas cabem em quatro fileiras acima do pé
    expect(css).toContain('grid-template-columns: repeat(12, minmax(0, 1fr));');
  });

  it('R6: a batalha que acaba sozinha encolhe antes de fechar; no computador o Rotom fica logo abaixo dos golpes', () => {
    expect(page).toMatch(
      /battleState\.status !== 'loading' && !battle\) \{\s*(\/\/[^\n]*\s*)?screenTransition\.request\(\{ kind: 'shrink' \}, Date\.now\(\)\);\s*setBattleOpen\(false\);/,
    );
    expect(css).toMatch(/"field moves"\s*"field talk"\s*"field \."/);
  });

  it('R8: o menu de cor sem pulo — rola só se não couber, a faixa presa à vista, a prévia fora do véu no largo', () => {
    expect(edit).not.toContain("scrollIntoView({ block: 'start'");
    expect(edit).toContain('if (accentOpen) placeAccentRow(screen, edit, accentRowRef.current);');
    expect(edit).toMatch(/if \(inView && \(fitsBelow \|\| fitsAbove\)\) return;/);
    expect(edit).toMatch(/\(textOpen \|\| accentOpen\) &&\s*main &&\s*preview/);
    expect(css).toMatch(
      /\.journey-edit\.is-accent > \.cs-strip \{\s*position: sticky;\s*top: 8px;\s*z-index: 7;/,
    );
    // r4 D2: presa 8px abaixo da barra (nunca encostada, fatiada), com papel pautado tapando o que rola por cima dela
    expect(css).toMatch(
      /\.journey-edit\.is-accent > \.cs-strip::before \{\s*content: "";\s*position: absolute;\s*right: -13px;\s*bottom: calc\(100% \+ 3px\);\s*left: -18px;\s*height: 8px;/,
    );
    expect(edit).toContain(
      'const top = viewTop + (strip ? strip.getBoundingClientRect().height + 8 : 0);',
    );
    // a tela baixa repete a amostra no cabeçalho; o destaque a 6px da borda
    expect(edit).toContain('data-accent={draft.accent}');
    expect(css).toContain('background: var(--dock-accent, var(--teal));');
    expect(css).toMatch(
      /\.journey-edit-dock\.is-accent \.cs-choose-options \{[^}]*padding: 2px 6px 6px;/,
    );
  });

  it('R9: um símbolo só no fluxo do PERFIL (✚: as linhas e o menu de cor são grades)', () => {
    expect(page).toContain(
      "const CHOOSE_HINTS = consoleHints(['✚', 'escolher'], ['A', 'confirmar'], ['B', 'voltar']);",
    );
    expect(page).not.toContain("consoleHints(['▲▼', 'escolher']");
  });

  it('X1: o nome da linha-resumo começa pelo texto visível (WCAG 2.5.3)', () => {
    const label = 'aria-label={`${summary.plate} ${summary.text}. ${summaryAction.detail}`}';
    expect(page.split(label)).toHaveLength(3);
    expect(page).not.toContain('aria-label={`${summary.plate}: ${summaryAction.detail}`}');
  });

  it('R3: a idade recusada no computador não empurra a última fileira para trás do pé', () => {
    // r4 D7: frações fixas — o erro não muda a largura das colunas da primeira fileira
    expect(css).not.toMatch(
      /\.journey-edit-rows:has\(\.is-age\.is-invalid\) > li[^{]*\{\s*grid-column/,
    );
    expect(css).toMatch(/\.journey-edit-rows > li:has\(> \.is-title\) \{\s*grid-column: span 4;/);
    expect(css).toMatch(/\.journey-edit-rows > li:has\(> \.is-age\) \{\s*grid-column: span 5;/);
    expect(css).toMatch(/\.journey-edit-rows > li:has\(> \.is-height\) \{\s*grid-column: span 3;/);
    expect(css).toMatch(/\.journey-edit:has\(\.is-age\.is-invalid\) \{\s*row-gap: 4px;/);
  });
});

describe('Jornada — rodada 3 do portão (arte)', () => {
  it('F2: REGISTRO no computador em duas colunas (nenhuma linha cortada pelo pé da tela)', () => {
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.journey-sheet\.is-register \{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/,
    );
  });

  it('F3/D3: o pé preso vai de borda a borda (máscara sólida); o VS nunca sai pela metade por conteúdo gerado', () => {
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.journey-edit-foot \{\s*--foot-bleed: 10px;\s*margin-inline: calc\(-1 \* var\(--foot-bleed\)\);\s*padding-inline: var\(--foot-bleed\);/,
    );
    expect(battle).toMatch(/<i className="journey-vs" aria-hidden="true">\s*VS\s*<\/i>/);
    expect(css).not.toContain('content: "VS"');
  });

  it('F6: menu de cor no pc na largura da coluna das linhas, 3 cores por fileira; a 320 sem estouro', () => {
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.journey-edit-rows \{\s*container: perfil-rows \/ inline-size;/,
    );
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.journey-edit-dock\.is-accent \{\s*right: auto;\s*left: 0;\s*width: 100cqw;/,
    );
    expect(css).toMatch(
      /#console-screen:not\(\[data-short\]\) \.journey-edit-dock\.is-accent \.cs-choose-options \{\s*display: grid;\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/,
    );
    expect(css).toMatch(
      /\[data-short\] \.journey-edit-dock\.is-accent \.cs-choose-option \{\s*padding: 6px 2px 6px 14px;/,
    );
  });

  it('F14 (code-r3 M2): o [hidden] de um painel de aba vence qualquer regra de display, de qualquer CSS', () => {
    expect(css).toMatch(/\.journey-panel\[hidden\] \{\s*display: none !important;/);
  });

  it('F15: ▲▼ do teclado na aba aberta andam o cursor (a aba é tablist: o console não pega as setas dela)', () => {
    expect(license).toMatch(/event\.key === 'ArrowUp' \|\| event\.key === 'ArrowDown'/);
    expect(license).toMatch(/stepCursor\(\s*screen,\s*cursorItems\(screen\),\s*current,/);
    expect(license).toContain('focusCursor(screen, next);');
  });
});

describe('Jornada — rodada 4 do portão (D2)', () => {
  it('a rolagem do cursor acerta a faixa de contadores (inteira ou toda fora) na Jornada e no PERFIL', () => {
    expect(page).toContain(
      "import { useStripWhole } from '../../console/screens/journey/stripWhole';",
    );
    expect(page).toContain('useStripWhole(sectionRef, view);');
  });
});

describe('Jornada — rodada 4 do portão (D4)', () => {
  it('a fala do Rotom no PERFIL cabe em 2 linhas a 320 (o primeiro campo inteiro na primeira tela); a frase longa fica no LCD', () => {
    const line = /<RotomDialog\s*lines=\{\['([^']+)'\]\}/.exec(edit)?.[1] ?? '';
    expect(line).toBe('Nome, região e nível vêm do registro oficial.');
    expect(line.length).toBeLessThanOrEqual(46);
    expect(edit).toContain(
      "text: 'Nome, região, nível e progresso continuam ligados ao registro oficial.'",
    );
  });
});

describe('Jornada — rodada 4 do portão (D6)', () => {
  it('na tela baixa estreita o cabeçalho da licença é uma linha (não fica cortado pela barra ao abrir a 320×568)', () => {
    expect(css).toMatch(
      /@container license \(max-width: 499px\) \{\s*#console-screen\[data-short\] \.journey-card-top small \{\s*position: absolute;\s*width: 1px;\s*height: 1px;\s*overflow: hidden;\s*clip-path: inset\(50%\);\s*white-space: nowrap;/,
    );
  });
});

describe('Jornada — rodada 4b do portão', () => {
  it('PERFIL: ▲▼ visitam toda linha na ordem de leitura (a grade de 12 trilhas do pc não faz o cursor pular)', () => {
    expect(edit).toMatch(
      /<ul\s+ref=\{rowsRef\}\s+className="journey-edit-rows"\s+data-cursor-cols="reading"/,
    );
    expect(shellInput).toContain('const mode = group.dataset.cursorCols;');
    expect(shellInput).toContain("mode === 'reading'");
    expect(shellInput).toContain('readingStep(at, direction, visualRows(');
  });
});

describe('Jornada — rodada 4b do portão (leitor de tela)', () => {
  it('a fala curta do Rotom no PERFIL chega ao leitor de tela como a frase original inteira', () => {
    expect(edit).toMatch(
      /srLines=\{\['Nome, região, nível e progresso continuam ligados ao registro oficial\.'\]\}/,
    );
    expect(rotom).toContain('{srLines?.[state.line] ?? text}');
  });
});

describe('Jornada — rodada 4b do portão (batalha)', () => {
  it('o campo e os golpes são itens de leitura do cursor: ▲▼ andam por eles e o cursor nunca sai da vista', () => {
    expect(battle).toMatch(
      /<section\s+className="journey-field"\s+aria-label="Campo de batalha"\s+(?:aria-describedby=\{[^\n]+\}\s+)?tabIndex=\{-1\}\s+data-cursor=""/,
    );
    expect(battle).toMatch(
      /<section\s+className="journey-moves"\s+aria-label="Movimentos do Pokémon ativo"\s+(?:aria-describedby=\{movesId\}\s+)?tabIndex=\{-1\}\s+data-cursor=""/,
    );
  });
});

describe('Jornada — rodada 5 do portão', () => {
  it('E3: no computador a frase curta do erro de IDADE fica numa linha só (passa por baixo do ▶)', () => {
    expect(css).toMatch(
      /\.journey-edit-row\.is-age\.is-invalid \{\s*grid-template-areas:\s*"label go"\s*"value go"\s*"error error";/,
    );
    expect(css).toMatch(
      /\.journey-edit-row\.is-age\.is-invalid \.journey-edit-error \{\s*white-space: nowrap;/,
    );
  });
});

describe('Jornada — rodada 5 do portão (E4: primeira tela em item inteiro ou papel)', () => {
  it('a batalha e as linhas do PERFIL usam o restFit; os vãos marcados crescem por --rest-gap', () => {
    expect(battle).toContain('useRestFit(battleRef, screenFold);');
    expect(edit).toContain('useRestFit(rowsRef, perfilFold);');
    expect(css).toMatch(
      /\.journey-battle > \[data-rest-fit\],\s*\.journey-edit-rows > \[data-rest-fit\] \{\s*margin-top: var\(--rest-gap, 0px\);/,
    );
  });

  it('deitado (tela baixa e larga): os dois lados do campo lado a lado, com o VS no meio — o campo inteiro na primeira tela', () => {
    expect(css).toMatch(
      /@container journey \(min-width: 440px\) and \(max-width: 719\.98px\) \{\s*#console-screen\[data-short\] \.journey-battle \.journey-field \{\s*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/,
    );
  });
});

describe('Jornada — rodada 5 do portão (E6, E10: o recado preso)', () => {
  it('E10: "Perfil salvo." sai da faixa ao rolar a tela (ou depois de 4 s); o status do leitor continua', () => {
    expect(page).toContain('const NOTICE_MS = 4000;');
    expect(page).toMatch(
      /Math\.abs\(screen\.scrollTop - start\) > NOTICE_SCROLL_PX\)\s*setNoticeFresh\(false\)/,
    );
  });

  it('E6: embaixo do recado preso, uma tira de papel pautado (a 1ª linha do que rola por baixo não aparece fatiada)', () => {
    expect(css).toMatch(/\.cs-strip\.journey-strip\.has-message::after \{[^}]*height: 7px;/);
  });
});

describe('Jornada — rodada 5 do portão (E7: batalha no pc)', () => {
  it('a batalha é uma lista em geometria: ▲▼ seguem a coluna desenhada, ◀▶ a fileira', () => {
    expect(battle).toMatch(/className="journey-battle"[^>]*data-cursor-cols="geometry"/s);
    expect(shellInput).toContain("mode === 'geometry'");
    expect(shellInput).toContain('geometryStep(');
  });
});

describe('Jornada — rodada 5 do portão (E8, E9: teclado e leitor de tela)', () => {
  it('E8: a faixa também acerta no Tab nativo (a rolagem de antes é guardada no keydown do Tab)', () => {
    expect(strip).toContain("if (event.key !== 'Tab') return;");
    expect(strip).toContain('const before = saved ?? screen.scrollTop;');
    // code-r5 M2: foco numa doca (diálogo ancorado) fica de fora
    expect(strip).toContain('anchoredDialogOf(item)');
  });

  it('E9: o CAMPO é descrito pelas linhas dos dois lados; os GOLPES, pela lista', () => {
    expect(battle).toContain('aria-describedby={`${foeId} ${mineId}`}');
    expect(battle).toContain('aria-describedby={movesId}');
    expect(battle).toContain('<ul id={movesId}>');
    expect(battle).toMatch(/<p className="cs-sr" id=\{spokenId\}>/);
  });
});

describe('cursor de entrada (corrida antiga, portão r1 da etapa 6)', () => {
  it('a ação com atenção que chega depois leva o cursor, se ninguém o mexeu', () => {
    expect(page).toContain('entryCursorUpgrade({');
    expect(page).toContain('autoCursorRef');
    expect(page).toMatch(
      /useEffect\(\(\) => \{\s*if \(attentionKey === '\|' \|\| !autoCursorRef\.current\) return;/,
    );
  });
});

describe('cursor de entrada: limpo quando o portal respondeu (portão r2 da etapa 6, M3)', () => {
  it('uma batalha que chega minutos depois não faz o cursor pular', () => {
    expect(page).toContain('entryCursorExpired({');
    expect(page).toMatch(/if \(entryExpired\) autoCursorRef\.current = null;/);
  });
});

describe('etapa 8, Task 5 (C46): nada de ref escrito no desenho', () => {
  it('entryExpiredRef só muda dentro de um efeito (o render fica puro)', () => {
    expect(page.match(/entryExpiredRef\.current = /g) ?? []).toHaveLength(1);
    expect(page).toMatch(
      /useEffect\(\(\) => \{\s*entryExpiredRef\.current = entryExpired;\s*if \(entryExpired\) autoCursorRef\.current = null;\s*\}, \[entryExpired\]\);/,
    );
  });
});

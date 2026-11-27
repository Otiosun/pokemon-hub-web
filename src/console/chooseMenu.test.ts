import { describe, expect, it } from 'vitest';
import { chooseInitialIndex, fitOptionRows, MORE_ROOM_PX } from './ChooseMenu';
import inputSource from './useConsoleInput.ts?raw';
import screenMore from './useScreenMore.ts?raw';
import dexIndex from '../features/pokedex/PokedexIndexPage.tsx?raw';
import source from './ChooseMenu.tsx?raw';
import confirmSource from './ConfirmBox.tsx?raw';
import { DIALOG_GUARD_MS, dialogAccepts, trapTab } from './dialogGuard';
import dialogHook from './useConsoleDialog.ts?raw';
import stage from './screens/pokedex/SpeciesStage.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(['./screens/states.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const statesCss = cssFiles['./screens/states.css'] ?? '';

describe('menu de escolha (o choose() do protótipo)', () => {
  it('o cursor entra na primeira opção habilitada; -1 se todas estão desabilitadas', () => {
    expect(chooseInitialIndex([{ disabled: true }, {}, {}])).toBe(1);
    expect(chooseInitialIndex([{}, { disabled: true }])).toBe(0);
    expect(chooseInitialIndex([{ disabled: true }])).toBe(-1);
    expect(chooseInitialIndex([])).toBe(-1);
  });

  it('é um diálogo do console: B cancela, só a primeira escolha vale', () => {
    expect(source).toContain('data-console-dialog=""');
    expect(source).toContain('data-console-back=""');
    expect(source).toContain('onCancel');
    expect(source).toContain('chosenRef.current');
    expect(source).toContain('useConsoleDialog(');
    expect(dialogHook).toContain('focusCursor(');
  });

  it('modal de verdade (X1): aria-modal, Tab preso dentro, o cursor volta a quem abriu', () => {
    for (const dialog of [source, confirmSource]) {
      expect(dialog).toContain('aria-modal="true"');
      expect(dialog).toContain('data-console-dialog=""');
      expect(dialog).toContain('onKeyDown={onKeyDown}');
    }
    expect(dialogHook).toContain("event.key !== 'Tab'");
    expect(dialogHook).toContain('opener');
    expect(trapTab({ count: 3, index: 2, shift: false })).toBe(0);
    expect(trapTab({ count: 3, index: 0, shift: true })).toBe(2);
    expect(trapTab({ count: 3, index: 1, shift: false })).toBeNull();
    expect(trapTab({ count: 3, index: -1, shift: false })).toBe(0);
    expect(trapTab({ count: 0, index: -1, shift: false })).toBeNull();
  });

  it('toque duplo no A (M1): a resposta nos primeiros 180ms depois de abrir não vale', () => {
    expect(DIALOG_GUARD_MS).toBe(180);
    expect(dialogAccepts(1000, 1000)).toBe(false);
    expect(dialogAccepts(1000, 1179)).toBe(false);
    expect(dialogAccepts(1000, 1180)).toBe(true);
    expect(source).toContain('if (!accepts() || chosenRef.current) return;');
  });

  it('um som por escolha (D5): opções e SIM/NÃO com data-sfx, select só depois de accepts(), NÃO = back', () => {
    expect(source).toMatch(/className="cs-choose-option"\s+data-cursor=""[\s\S]*?data-sfx=""/);
    expect(source).toMatch(/if \(!accepts\(\) \|\| chosenRef\.current\) return;[\s\S]*?sfx\.play\('select'\)/);
    expect(confirmSource.match(/data-sfx=""/g)).toHaveLength(2);
    expect(confirmSource).toContain("answer(true, 'select')");
    expect(confirmSource.match(/data-cursor-adjust="xy"\s+data-sfx=""/g)).toHaveLength(2);
    // K3: o motivo da desabilitada também como descrição
    // K8: só no computador (no celular o motivo já está no nome da opção)
    expect(source).toContain('aria-describedby={desk && option.disabled && option.hint');
    expect(confirmSource).toContain('!accepts()');
  });

  it('ação irreversível começa no NÃO (defaultNo) e o LCD mostra a pergunta inteira', () => {
    expect(confirmSource).toContain('defaultNo ? noRef.current : yesRef.current');
    expect(confirmSource).toContain('data-lcd={question}');
  });

  it('cabe na tela (M2): a lista rola por dentro e o diálogo entra à vista', () => {
    expect(dialogHook).toContain("'--dialog-room'");
    expect(dialogHook).toContain("scrollIntoView({ block: 'nearest'");
    // D1: só rola se não estiver inteiro à vista, nunca nas docas do pé; a rolagem volta ao fechar
    // uma só lista de docas para o diálogo e para o cursor (useConsoleInput)
    expect(dialogHook).toContain('const DOCKS = CONSOLE_DIALOG_DOCKS;');
    expect(inputSource).toContain("export const CONSOLE_DIALOG_DOCKS = '.box-choose-dock, .team-choose-dock, .journey-edit-dock';");
    expect(inputSource).toContain('dialog.closest(CONSOLE_DIALOG_DOCKS)');
    expect(inputSource).not.toMatch(/const DIALOG_DOCKS /);
    expect(dialogHook).toContain("getComputedStyle(dialog).position === 'absolute'");
    expect(dialogHook).toContain('!anchored && !insideView(dialog, scroller)');
    // E4: o espaço do diálogo desconta os cabeçalhos presos
    expect(dialogHook).toContain('scroller.clientHeight - heads - ROOM_GAP_PX');
    expect(dialogHook).toContain('scroller.scrollTop = savedTop');
    expect(statesCss).toMatch(/\.cs-choose\s*\{[^}]*max-height: var\(--dialog-room, none\)/);
    expect(statesCss).toMatch(/\.cs-choose-options\s*\{[^}]*overflow-y: auto/);
  });

  it('placa curta em Press Start, título e detalhe em DotGothic (A5); nada de DotGothic abaixo de 15px (X3)', () => {
    expect(source).toContain('className="cs-choose-detail"');
    expect(statesCss).toMatch(/\.cs-choose-title\s*\{[^}]*font: 17px\/1\.3 var\(--font-game\)/);
    expect(statesCss).toMatch(/\.cs-choose-detail\s*\{[^}]*font: 17px\/1\.25 var\(--font-game\)/);
    for (const match of statesCss.matchAll(/font: (\d+)px\/[\d.]+ var\(--font-game\)/g)) {
      expect(Number(match[1]), match[0]).toBeGreaterThanOrEqual(15);
    }
  });

  it('um só desenho de cursor no menu (M6): a opção fica vermelha, sem a moldura piscando', () => {
    expect(statesCss).toMatch(
      // etapa 8, A7: com :not(.cs-rotom) o seletor ganha da moldura do cursor em qualquer ordem de carga dos CSS
      /#console-screen \.cs-choose-option\[data-cursor\]:not\(\.cs-rotom\):focus-visible,[^{]*\{[^}]*outline: none;[^}]*background: var\(--red-ui\)/,
    );
  });

  it('opção desabilitada fica no cursor (aria-disabled), toca erro e mostra a dica no LCD', () => {
    expect(source).toContain('aria-disabled={option.disabled');
    expect(source).not.toMatch(/\sdisabled=\{/);
    expect(source).toContain("sfx.play('error')");
    expect(source).toContain('data-lcd={option.hint}');
  });

  it('no celular (sem LCD) a dica da opção desabilitada aparece escrita na própria opção', () => {
    expect(source).toContain('option.disabled && option.hint ?');
    expect(source).toContain('className="cs-choose-why"');
    expect(statesCss).toMatch(/\.cs-choose-why\s*\{[^}]*display: block[^}]*font: 15px/);
    // no computador o LCD já diz o motivo: a linha sai
    expect(statesCss).toMatch(
      /@media \(min-width: 900px\) and \(min-height: 520px\) \{[^@]*\.cs-choose-why\s*\{\s*display: none;/,
    );
  });

  it('caixa dupla com ▶ na opção do cursor (styles.css .choice)', () => {
    expect(statesCss).toMatch(/\.cs-choose\s*\{[^}]*border: 4px double var\(--ink\)/);
    expect(statesCss).toMatch(/\.cs-choose-option[^{]*::before\s*\{[^}]*content: '▶'/);
    expect(statesCss).toMatch(/\.cs-choose-option\s*\{[^}]*min-height: 44px/);
  });
});

describe('palco da ficha parametrizado (a Pokédex não muda)', () => {
  it('nav, links, sprite e textos viram props com o padrão da Pokédex', () => {
    expect(stage).toContain("navClass = 'pokedex-species-side-nav'");
    expect(stage).toContain('prevHref');
    expect(stage).toContain('nextHref');
    expect(stage).toContain('renderSprite = defaultSprite');
    expect(stage).toContain('labels');
  });
});

describe('gate r4: docas, ▼ do menu, ▲▼ no diálogo ancorado e ▼ da Pokédex', () => {
  it('I3/F6: o espaço do ▼ é descontado antes de contar as opções inteiras; a doca da tela baixa tem título compacto', () => {
    expect(MORE_ROOM_PX).toBe(20);
    // 320×568: 3 opções de 44px (passo 46) cabem em 136px; com o ▼ (20px) só cabem 2 inteiras numa lista de 140
    expect(fitOptionRows(136, 46, 0)).toBe(3);
    expect(fitOptionRows(140, 46, MORE_ROOM_PX)).toBe(2);
    expect(fitOptionRows(30, 46, MORE_ROOM_PX)).toBe(1);
    expect(source).toContain("const reserve = dialogRef.current?.classList.contains('has-more') ? 0 : MORE_ROOM_PX;");
    expect(statesCss).toMatch(/\.cs-choose\.has-more\s*\{\s*padding-bottom: 20px;/);
    expect(statesCss).toMatch(/#console-screen\[data-short\] \.cs-choose-title\s*\{[^}]*padding: 3px 8px 4px;[^}]*font-size: 15px;/);
    // girar o celular: o motivo da opção (desk) e a altura que sobra (--dialog-room) são medidos de novo
    // etapa 8, A22: o motivo da opção acompanha a mídia pelo useMediaQuery da casca (o mesmo gancho da loja)
    expect(source).toContain('const desk = useMediaQuery(DESK_QUERY);');
    expect(dialogHook).toContain('new ResizeObserver(fitRoom)');
    // G4: doca com teto (a faixa do Time): o menu do pé para 4px abaixo dela
    expect(dialogHook).toContain("scroller.querySelector<HTMLElement>('[data-dock-ceiling]')");
  });

  it('F3: dentro de um diálogo ancorado (doca, menu ao lado do cartão) ▲▼ rolam só a lista de opções', () => {
    expect(inputSource).toContain('export function anchoredDialogOf(');
    expect(inputSource).toMatch(/if \(anchored\) \{\s*const list = el\.closest<HTMLElement>\('\.cs-choose-options'\);\s*if \(list && anchored\.contains\(list\)\) scrollWithin\(list, el\);\s*return;/);
  });

  it('I2: sem o conteúdo (FILTROS, esqueleto, NADA ACHADO) o ▼ da barra sai', () => {
    expect(screenMore).toMatch(/if \(!screen \|\| !content\) \{\s*setMore\(false\);\s*return;/);
    expect(dexIndex).toContain('useScreenMore(gridRef, `$' + '{view}|$' + '{controlsReady}|$' + '{loading}|$' + '{visibleSpecies.length === 0}`)');
  });
});

import { describe, expect, it } from 'vitest';
import app from '../../App.tsx?raw';
import confirmBox from '../ConfirmBox.tsx?raw';
import context from '../ConsoleContext.tsx?raw';
import shell from '../ConsoleShell.tsx?raw';
import rotom from '../RotomDialog.tsx?raw';
import help from './MenuHelp.tsx?raw';
import notFound from './NotFoundScreen.tsx?raw';
import loading from './RouteLoading.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(['./states.css', '../console.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const statesCss = cssFiles['./states.css'] ?? '';
const consoleCss = cssFiles['../console.css'] ?? '';

// Sem `eager`, o glob só lista os arquivos que existem.
const oldFallbackCss = import.meta.glob('../../hub-route-fallback-v3.css');

describe('portão final, arte 9: o Í e o Ç do 404 desenhados pela PlateText', () => {
  it('o subtítulo da placa passa pela PlateText (o Í do Press Start lia como ÷)', () => {
    expect(notFound).toContain('<PlateText text="ENDEREÇO INDISPONÍVEL" />');
    expect(notFound).toContain("import { PlateText } from '../PlateText';");
  });

  it('o 404 grande pega só o filho direto da placa, não os pedaços da PlateText', () => {
    expect(statesCss).toMatch(/\.cs-404-plate > span \{\s*font: 24px\/1 var\(--font-pixel\);/);
    expect(statesCss).not.toMatch(/\.cs-404-plate span \{/);
  });
});

describe('estados do console: 404 e carregando', () => {
  it('404 é dito pelo Rotom, com o rótulo na barra e a volta para a Jornada', () => {
    expect(notFound).toContain('ENDEREÇO INDISPONÍVEL');
    expect(notFound).toContain('Este endereço não faz parte da versão atual do Hub.');
    expect(notFound).toContain('href="/jornada"');
    expect(notFound).toContain('VOLTAR À JORNADA');
    expect(notFound).toContain('<RotomDialog');
    expect(notFound).toMatch(/<a[^>]*data-cursor=""[^>]*data-console-back=""/s);
  });

  it('as rotas usam as telas novas e a moldura antiga sai', () => {
    expect(app).toContain('<RouteLoading');
    expect(app).toContain('<NotFoundScreen');
    expect(app).not.toContain('hub-route-fallback-v3.css');
    expect(app).not.toContain('hub-route-fallback');
    expect(loading).toContain('data-hub-fallback={module}');
    expect(loading).toContain('aria-busy="true"');
    expect(notFound).toContain('data-hub-fallback="journey"');
    expect(Object.keys(oldFallbackCss)).toHaveLength(0);
  });

  it('carregando mostra o rótulo na barra e a Poké Bola em 8 degraus', () => {
    expect(loading).toContain('useConsoleChrome');
    expect(loading).toContain('…');
    expect(statesCss.length).toBeGreaterThan(0);
    expect(statesCss).toContain('steps(8)');
  });

  it('o CSS dos estados segue a DA: sem desfoque e com versão reduzida', () => {
    expect(statesCss).not.toMatch(/blur\(|backdrop-filter/);
    expect(statesCss).toContain('@media (prefers-reduced-motion: reduce)');
  });
});

describe('Rotom e caixa de confirmação', () => {
  it('o Rotom fala pela entrada do console e acende o LED amarelo pela casca', () => {
    expect(rotom).toContain('data-cursor=""');
    expect(rotom).toContain("speaker = 'ROTOM'");
    expect(rotom).toContain('useConsoleTalking');
    expect(context).toContain('useConsoleTalking');
    expect(shell).toContain('is-talking');
    expect(consoleCss).toMatch(/\.is-talking \.cs-led-y/);
  });

  it('a Ajuda usa o Rotom compartilhado', () => {
    expect(help).toContain('<RotomDialog');
    expect(help).not.toContain('setInterval');
  });

  it('a confirmação tem SIM e NÃO com cursor, e B responde NÃO', () => {
    expect(confirmBox).toContain("yes = 'SIM'");
    expect(confirmBox).toContain("no = 'NÃO'");
    expect(confirmBox).toContain('data-console-dialog=""');
    // B clica o alvo escondido, que responde NÃO em silêncio (a casca já tocou o back)
    expect(confirmBox).toContain('data-console-back="" onClick={() => answer(false, null)}');
    expect(confirmBox).toContain("onClick={() => answer(false, 'back')}");
  });

  it('a casca procura o diálogo do console de cima (o último que não está inerte)', () => {
    expect(shell).toContain('topConsoleDialog');
  });
});

describe('rodada 2 do portão da etapa 4: o cursor na fala do Rotom (R6)', () => {
  it('a caixa do Rotom com o cursor ganha o anel vermelho do cursor (parado: a entrada da caixa não se repete)', () => {
    const rule = /#console-screen \.cs-rotom\[data-cursor\]\[data-cursor-on\]:focus \{([^}]*)\}/.exec(statesCss)?.[1] ?? '';
    expect(rule).toContain('outline: 3px solid var(--red);');
    expect(rule).not.toContain('animation');
  });
});

// Polimento final (varredura do Press Start sem acento): o À de "VOLTAR À JORNADA" no 404 desenhado pela PlateText.
describe('404: VOLTAR À JORNADA com o acento desenhado (polimento final)', () => {
  it('o botão de volta passa pela PlateText', () => {
    expect(notFound).toContain('<PlateText text="VOLTAR À JORNADA" />');
  });
});

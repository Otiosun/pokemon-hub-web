import { describe, expect, it } from 'vitest';
import controller from '../../../features/music/BeyondMusicPlayer.tsx?raw';
import mainSource from '../../../main.tsx?raw';
import inputSource from '../../useConsoleInput.ts?raw';
import screen from './FmScreen.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./fm-screen.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./fm-screen.css'] ?? '';
const consoleFiles = import.meta.glob('../../console.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const consoleCss = consoleFiles['../../console.css'] ?? '';
const oldPlayerCss = import.meta.glob('/src/features/music/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Blocos `seletor { corpo }` mais internos (os de dentro de @media também). */
function blocks(source: string): { selector: string; body: string }[] {
  return Array.from(source.matchAll(/([^{}]+)\{([^{}]*)\}/g), (m) => ({
    selector: (m[1] ?? '').trim(),
    body: m[2] ?? '',
  }));
}

/** Os tamanhos em px de `font:` e `font-size:` de um bloco. */
function fontSizes(body: string): number[] {
  const sizes: number[] = [];
  for (const m of body.matchAll(/font(?:-size)?\s*:\s*([^;]+)/g)) {
    for (const px of (m[1] ?? '').matchAll(/(\d+(?:\.\d+)?)px/g)) sizes.push(Number(px[1]));
  }
  return sizes;
}

/** Alguma sombra com desfoque (3º comprimento diferente de zero)? */
function blurredShadow(body: string): boolean {
  for (const m of body.matchAll(/box-shadow\s*:\s*([^;]+)/g)) {
    for (const shadow of (m[1] ?? '').split(/,(?![^(]*\))/)) {
      const lengths = shadow.match(/-?\d+(?:\.\d+)?(?:px)?/g) ?? [];
      if (lengths.length >= 3 && Number.parseFloat(lengths[2] ?? '0') !== 0) return true;
    }
  }
  return false;
}

describe('controlador da Beyond FM', () => {
  it('não desenha nem mede nada e não busca o Rotom remoto', () => {
    for (const gone of [
      'raw.githubusercontent',
      'ResizeObserver',
      'MusicElectricProgressFrame',
      'beyond-music-player.css',
      'demoActive',
    ]) {
      expect(controller).not.toContain(gone);
    }
  });

  it('instalar a biblioteca ao montar não toca (nada antes do primeiro gesto)', () => {
    const start = controller.indexOf('hasHostedFmLibrary()');
    const catchAt = controller.indexOf('.catch(', start);
    const end = controller.indexOf('});', catchAt);
    expect(start).toBeGreaterThan(-1);
    expect(catchAt).toBeGreaterThan(start);
    expect(end).toBeGreaterThan(catchAt);
    expect(controller.slice(start, end)).not.toContain('requestPlayback');
  });

  it('o desbloqueio ignora os controles da FM e os comandos ligam na estação (e desligam só os seus)', () => {
    expect(controller).toContain('isFmControlGesture(');
    expect(controller).toContain('fmStation.connect(');
    // o desligar devolvido por connect não solta um controlador conectado depois (StrictMode)
    expect(controller).toMatch(/const release = fmStation\.connect\(/);
    expect(controller).toContain('release()');
  });

  it('main.tsx monta o controlador depois do App (a música sobrevive à troca de rota)', () => {
    const app = mainSource.indexOf('<App />');
    expect(app).toBeGreaterThan(-1);
    expect(mainSource.indexOf('<BeyondMusicPlayer />')).toBeGreaterThan(app);
  });
});

describe('tela FM', () => {
  it('tem os nomes acessíveis de sempre, a trava de tocar e o verbo do A', () => {
    for (const name of [
      'Tocar música',
      'Pausar música',
      'Música anterior',
      'Próxima música',
      'Silenciar música',
      'Ativar som',
      'Volume da música',
    ]) {
      expect(screen).toContain(name);
    }
    expect(screen).toContain('data-fm-control');
    expect(screen).toContain('createActionLatch');
    expect(screen).toContain('data-hint-a');
  });

  it('o cursor rola o papel do MENU até a faixa (o MENU não é um diálogo ancorado)', () => {
    expect(inputSource).toContain("if (dialog.id === 'hub-global-menu') return null;");
  });

  it('uma só região de status, sem zero à esquerda e sem endereço na tela', () => {
    expect(screen.match(/role="status"/g)).toHaveLength(1);
    expect(screen).not.toContain('padStart');
    expect(screen).not.toContain('http');
  });

  it('o CSS segue a DA: tokens, sem desfoque nem degradê, letra de jogo ≥ 15px', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(css).not.toContain('blur(');
    expect(css).not.toContain('gradient');
    for (const block of blocks(css)) {
      expect(blurredShadow(block.body), block.selector).toBe(false);
      if (block.body.includes('var(--font-game)')) {
        for (const size of fontSizes(block.body))
          expect(size, block.selector).toBeGreaterThanOrEqual(15);
      }
      if (block.selector.includes('fm-bar'))
        expect(block.body, block.selector).not.toContain('transition');
    }
  });

  it('o equalizador anda em degraus e para em movimento reduzido; a capa é pixelada', () => {
    expect(css).toMatch(/\.fm-eq[^{]*\{[^}]*animation:[^;]*steps\(/);
    const reduceAt = css.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(reduceAt).toBeGreaterThan(-1);
    const reduce = css.slice(reduceAt, css.indexOf('\n}', reduceAt));
    expect(reduce).toMatch(/\.fm-eq[^{]*\{[^}]*animation:\s*none/);
    expect(css).toMatch(/\.fm-cover[^{]*\{[^}]*image-rendering:\s*pixelated/);
  });

  it('a capa (192px de pixel) fica em escala inteira: borda por fora da imagem, 96px (celular) ou 192px (pc)', () => {
    const cover = blocks(css).filter((b) => /(^|[\s,])\.fm-cover$/.test(b.selector));
    expect(cover.length).toBeGreaterThan(0);
    expect(cover[0]?.body).toMatch(/box-sizing:\s*content-box/);
    const sizes = cover.flatMap((b) =>
      Array.from(b.body.matchAll(/(?:width|height):\s*(\d+)px/g), (m) => Number(m[1])),
    );
    expect(sizes).toEqual(expect.arrayContaining([96, 192]));
    for (const size of sizes) expect([96, 192]).toContain(size);
    expect(css).toMatch(/\.fm-cover img\s*\{[^}]*width:\s*100%/);
  });

  it('tudo na altura natural: nada estica até a dobra (min-height ligado à altura da tela ou do contêiner)', () => {
    expect(css).not.toMatch(/container-type/);
    expect(css).not.toMatch(/\d(?:cqh|cqb|cqmin|cqmax|vh|dvh|svh|lvh)\b/);
    for (const block of blocks(css)) {
      expect(block.body, block.selector).not.toMatch(/min-height:\s*(?:calc\()?[^;]*%/);
    }
    // sem padding ajustado a uma tela para empurrar a fala
    expect(css).not.toMatch(/data-short\][^{]*\.fm-talk\s*\{[^}]*padding-top/);
  });

  it('a fala do Rotom fica logo embaixo do cartão; a fala de espera some no celular', () => {
    const talk = screen.indexOf("idle ? 'fm-talk is-idle'");
    expect(talk).toBeGreaterThan(screen.indexOf('className="fm-now"'));
    expect(talk).toBeLessThan(screen.indexOf('className="hub-menu-list fm-volume"'));
    expect(screen).toContain('rotom === FM_WAIT_LINE');
    expect(css).toMatch(/\.fm-talk\.is-idle\s*\{\s*display:\s*none/);
  });

  it('o A da linha VOLUME diz o que faz', () => {
    // "aumentar", e "no máximo" no nível 13 (fmView.test)
    expect(screen).toContain('hintA={fmVolumeVerb(level)}');
  });

  it('o CSS do player flutuante saiu', () => {
    expect(Object.keys(oldPlayerCss)).toEqual([]);
    expect(consoleCss.length).toBeGreaterThan(0);
    expect(consoleCss).not.toContain('beyond-music');
  });
});

describe('Beyond FM na telinha verde', () => {
  it('o ♪ da telinha verde é uma linha com reticências; o título some abaixo de 900px', () => {
    const fm = blocks(consoleCss).filter((b) => /\.cs-green-fm\b/.test(b.selector));
    expect(
      fm.some(
        (b) => /text-overflow:\s*ellipsis/.test(b.body) && /white-space:\s*nowrap/.test(b.body),
      ),
    ).toBe(true);
    expect(consoleCss).toMatch(
      /@media \(max-width: 899px\), \(max-height: 519px\) \{\s*\.cs-green-fm-title \{\s*display: none;/,
    );
    // nada pisca: o ♪ fica fora do texto que pisca no B sem volta
    expect(consoleCss).not.toMatch(/\.cs-green-fm[^{]*\{[^}]*animation/);
  });
});

describe('FM: portão r1 (gesto, botões, avisos, volume, LIGANDO, recuperação, acabamento)', () => {
  const body = (selector: string) =>
    blocks(css.replace(/\/\*[\s\S]*?\*\//g, ''))
      .filter((block) => block.selector.split(',').some((part) => part.trim() === selector))
      .map((block) => block.body)
      .join(' ');

  it('A10: o primeiro gesto só liga a rádio com ativação de verdade, e avisa uma vez como pausar', () => {
    expect(controller).toContain('FM_UNLOCK_EVENTS');
    // o gesto (isFmUnlockGesture) e o pedido único (um play() por toque) moram em createFmUnlock, testado na estação
    expect(controller).toContain('createFmUnlock(');
    expect(controller).toMatch(/starting: \(\) => \{\s*if \(mounted\) setStatus\('starting'\);/);
    expect(controller).toContain('userActivation');
    expect(controller).not.toMatch(/addEventListener\('pointerdown', unlock/);
    expect(controller).not.toMatch(/addEventListener\('keydown', unlock/);
    expect(controller).toContain('fmStation.announce(FM_ON_ANNOUNCE)');
    // fora do ar, o desbloqueio não insiste sozinho
    expect(controller).toContain('unlockGaveUpRef');
  });

  it('A11: MUDO com nome fixo igual ao texto e aria-pressed; ▶/❚❚ sem aria-pressed (afundado em data-pressed)', () => {
    expect(screen).toContain('aria-label="Mudo"');
    expect(screen).toContain('aria-pressed={s.muted}');
    expect(screen).not.toContain('aria-pressed={playing}');
    expect(screen).toContain("data-pressed={playing ? 'true' : undefined}");
    expect(css).toMatch(/\.fm-key\[data-pressed="true"\]/);
  });

  it('A12: a fala do Rotom não anuncia (uma região só)', () => {
    expect(screen).toContain('announce={false}');
    expect(screen).toMatch(/fmAnnouncement\(s, \{ tuning: busy && tuning, online \}\)/);
  });

  it('A13/A14: volume com som de cursor e de erro nas pontas; LIGANDO não pede de novo', () => {
    expect(screen).toContain("sfx.play(changed ? 'cursor' : 'error')");
    expect(screen).toContain('hintA={fmVolumeVerb(level)}');
    expect(screen).toMatch(
      /if \(s\.playback === 'starting'\) \{\s*sfx\.play\('cursor'\);\s*return;/,
    );
    expect(controller).toMatch(/if \(status === 'starting'\) return;/);
  });

  it('A15: recuperação com o cursor no bloco e aria-disabled em vez de disabled', () => {
    expect(screen).not.toMatch(/[^-]disabled=\{/);
    expect(screen).toContain("aria-disabled={busy ? 'true' : undefined}");
    expect(screen).toContain("data-cursor-start={s.recovery ? undefined : ''}");
    // o LCD lê uma frase (não o texto da placa com os acentos desenhados à parte, que saía dobrado)
    expect(screen).toContain("'Escolha o ZIP com as quatro músicas.'");
  });

  it('A16: crédito sem cara de link, progresso por transform, :active 2px 2px, relógio fino só com a FM à vista', () => {
    expect(body('.fm-credit a')).toMatch(/text-decoration:\s*none/);
    expect(body('.fm-credit a')).toMatch(/color:\s*var\(--ink-2\)/);
    expect(body('.fm-credit a')).toMatch(/min-height:\s*44px/);
    expect(screen).toContain('(abre em nova aba)');
    expect(screen).toContain('scaleX(');
    expect(screen).not.toMatch(/width: `\$\{percent\}%`/);
    expect(body('.fm-key:active')).toMatch(/translate:\s*2px 2px/);
    expect(controller).toContain('fineClock ? 120 : 1000');
    expect(controller).toContain('fmStation.watched()');
    expect(screen).toContain('fmStation.watch()');
    // a posição do MediaSession não vai a cada tique
    const tick = controller.slice(
      controller.indexOf('const refreshProgress'),
      controller.indexOf('refreshProgress();'),
    );
    expect(tick).not.toContain('updatePosition');
    // a faixa é h3; o h2 escondido diz o nome (a seção não repete o nome do diálogo)
    expect(screen).toContain('<h3 className="fm-title">');
    expect(screen).not.toContain('aria-label="Beyond FM"');
    expect(body('.fm-talk.is-error .cs-rotom')).toMatch(/border-color:\s*var\(--red-ui\)/);
  });
});

describe('FM: portão r2 (B2: tecla apertada com o cursor em cima, sinal que não depende de cor)', () => {
  const body = (selector: string) =>
    blocks(css.replace(/\/\*[\s\S]*?\*\//g, ''))
      .filter((block) => block.selector.split(',').some((part) => part.trim() === selector))
      .map((block) => block.body)
      .join(' ');

  it('apertada + cursor tem estilo próprio: fundo escuro, sombra interna e 2px para baixo (só tokens)', () => {
    for (const selector of [
      '.fm-key[data-pressed="true"]:focus-visible',
      '.fm-key[data-pressed="true"][data-cursor-on]:focus',
      '.fm-key[aria-pressed="true"]:focus-visible',
      '.fm-key[aria-pressed="true"][data-cursor-on]:focus',
    ]) {
      const rule = body(selector);
      expect(rule, selector).toMatch(/background:\s*var\(--red-dark\)/);
      expect(rule, selector).toMatch(/box-shadow:\s*inset [^;]*var\(--[a-z-]+\)/);
      expect(rule, selector).toMatch(/translate:\s*0 2px/);
      expect(rule, selector).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    }
  });

  it('MUDO ligado mostra o alto-falante cortado de pixel; o nome continua fixo, com aria-pressed', () => {
    expect(screen).toMatch(/\{s\.muted \? <MutedIcon \/> : null\}/);
    expect(screen).toMatch(
      /function MutedIcon\(\)[\s\S]*?aria-hidden="true"[\s\S]*?shapeRendering="crispEdges"/,
    );
    expect(screen).toContain('aria-label="Mudo"');
    expect(screen).toContain('aria-pressed={s.muted}');
    // C51/C52 (etapa 8): ícone e palavra são um par no meio da tecla, 3px entre eles (o ícone não pesa no alto nem
    // encosta no MUDO); 8 + 3 + 10 = 21px cabem na tecla de 44px: ela não cresce
    expect(body('.fm-mute-ico')).not.toMatch(/position:\s*absolute/);
    expect(body('.fm-mute-ico')).toMatch(/display:\s*block/);
    expect(body('.fm-mute')).toMatch(/align-content:\s*center/);
    expect(body('.fm-mute')).toMatch(/row-gap:\s*3px/);
  });

  it('C52: a tecla apertada desce 2px sempre (não só com o cursor): ela não dá um pulinho quando o cursor chega', () => {
    for (const selector of ['.fm-key[data-pressed="true"]', '.fm-key[aria-pressed="true"]']) {
      expect(body(selector), selector).toMatch(/translate:\s*0 2px/);
    }
  });

  it('no mudo a régua de VOLUME fica apagada (~.45)', () => {
    expect(body('.fm-cells.is-muted')).toMatch(/opacity:\s*0\.45/);
  });
});

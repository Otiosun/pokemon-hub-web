import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { type FmCommands, type FmSnapshot, fmInitial } from '../../console/fm/fmStation';
import { FmScreen } from '../../console/screens/fm/FmScreen';

// Spec 5.8: o botão flutuante e a moldura elétrica eram layout; a FM agora é a tela do console (FmScreen).
const commands: FmCommands = {
  toggle: vi.fn(),
  step: vi.fn(),
  select: vi.fn(),
  volumeStep: vi.fn(),
  toggleMute: vi.fn(),
  importFiles: vi.fn(),
  replaceAlola: vi.fn(),
};
const render = (snapshot: FmSnapshot) =>
  renderToStaticMarkup(createElement(FmScreen, { snapshot, commands }));

describe('Beyond FM Play interaction safety', () => {
  it('does not silently disable Play when no local song library is installed', () => {
    const html = render(fmInitial('', null));
    const play = html.match(/<button[^>]*class="[^"]*\bfm-play\b[^"]*"[^>]*>/)?.[0] ?? '';
    expect(play).toContain('aria-label="Tocar música"');
    expect(play).not.toContain('disabled');
    expect(html).not.toContain('beyond-fm-library-management');
    expect(html).not.toContain('IMPORTAR 4 MÚSICAS');
    expect(html).not.toContain('SUBSTITUIR SÓ ALOLA');
  });

  it('tocando: o mesmo botão pausa e fica apertado', () => {
    const html = render({
      ...fmInitial('', null),
      library: 'public',
      playback: 'playing',
      activeId: 'town-theme',
    });
    const play = html.match(/<button[^>]*class="[^"]*\bfm-play\b[^"]*"[^>]*>/)?.[0] ?? '';
    expect(play).toContain('aria-label="Pausar música"');
    // portão r1 (a11y 3): padrão de player — o nome muda, sem aria-pressed; o afundado é só desenho
    expect(play).not.toContain('aria-pressed');
    expect(play).toContain('data-pressed="true"');
  });

  it('MUDO: nome fixo igual ao texto e aria-pressed diz se está mudo (WCAG 2.5.3)', () => {
    const on = render({ ...fmInitial('', null), library: 'public', muted: true });
    const off = render({ ...fmInitial('', null), library: 'public', muted: false });
    const mute = (html: string) =>
      html.match(/<button[^>]*class="[^"]*fm-mute[^"]*"[^>]*>[\s\S]*?<\/button>/)?.[0] ?? '';
    expect(mute(on)).toContain('aria-label="Mudo"');
    expect(mute(on)).toContain('aria-pressed="true"');
    // portão r2 (B2): ligada, o alto-falante cortado (escondido do leitor) vem antes da palavra, que não muda
    expect(mute(on)).toMatch(
      /<svg class="fm-mute-ico"[^>]*aria-hidden="true"[\s\S]*<\/svg>MUDO<\/button>$/,
    );
    expect(mute(off)).toContain('aria-label="Mudo"');
    expect(mute(off)).toContain('aria-pressed="false"');
    expect(mute(off)).not.toContain('<svg');
    expect(mute(off)).toMatch(/>MUDO<\/button>$/);
  });

  it('rádio pública (1 faixa): sem anterior e próxima', () => {
    const html = render({ ...fmInitial('', null), library: 'public' });
    expect(html).not.toContain('Música anterior');
    expect(html).not.toContain('Próxima música');
  });
});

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
const render = (snapshot: FmSnapshot) => renderToStaticMarkup(createElement(FmScreen, { snapshot, commands }));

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
    const html = render({ ...fmInitial('', null), library: 'public', playback: 'playing', activeId: 'town-theme' });
    const play = html.match(/<button[^>]*class="[^"]*\bfm-play\b[^"]*"[^>]*>/)?.[0] ?? '';
    expect(play).toContain('aria-label="Pausar música"');
    expect(play).toContain('aria-pressed="true"');
  });

  it('rádio pública (1 faixa): sem anterior e próxima', () => {
    const html = render({ ...fmInitial('', null), library: 'public' });
    expect(html).not.toContain('Música anterior');
    expect(html).not.toContain('Próxima música');
  });
});

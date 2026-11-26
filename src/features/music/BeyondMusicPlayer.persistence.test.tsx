import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { type FmCommands, fmInitial } from '../../console/fm/fmStation';
import { FmScreen } from '../../console/screens/fm/FmScreen';
import { BeyondMusicPlayer, isFmLibraryRecoveryRoute } from './BeyondMusicPlayer';

// Spec 5.8: o player flutuante (lançador, painel e moldura elétrica) era layout. O controlador não desenha nada;
// a tela FM do console mostra o estado.
const commands: FmCommands = {
  toggle: vi.fn(),
  step: vi.fn(),
  select: vi.fn(),
  volumeStep: vi.fn(),
  toggleMute: vi.fn(),
  importFiles: vi.fn(),
  replaceAlola: vi.fn(),
};

describe('o controlador da música', () => {
  it('não desenha nada (a tela FM fica no MENU do console)', () => {
    expect(renderToStaticMarkup(createElement(BeyondMusicPlayer))).toBe('');
  });
});

// Library recovery remains deliberate without adding controls to the normal UI.
describe('Beyond FM recovery URL', () => {
  it('requires an explicit recovery query parameter', () => {
    expect(isFmLibraryRecoveryRoute('')).toBe(false);
    expect(isFmLibraryRecoveryRoute('?fm-library=manage')).toBe(false);
    expect(isFmLibraryRecoveryRoute('?fm-library=recovery')).toBe(true);
    expect(isFmLibraryRecoveryRoute('?other=1&fm-library=recovery')).toBe(true);
  });
});

describe('Recovery route initial render', () => {
  it('a tela FM mostra a recuperação de imediato no link de recuperação', () => {
    const snapshot = { ...fmInitial('?fm-library=recovery', null), library: 'public' as const };
    const html = renderToStaticMarkup(createElement(FmScreen, { snapshot, commands }));
    expect(html).toContain('data-recovery="true"');
    expect(html).toContain('id="beyond-fm-library-management"');
    expect(html).toContain('ESCOLHER ZIP · 4 MÚSICAS');
    expect(html).toContain('RECUPERAR MÚSICAS');
    expect(html).not.toContain('Configurar biblioteca pessoal');
  });
});

describe('hosted Beyond FM manifest', () => {
  it('requires the exact four hosted tracks and their content hashes', async () => {
    const { hasHostedFmLibrary, BEYOND_FM_TRACKS, HOSTED_FM_TRACK_URLS } = await import('./beyondFmLibrary');
    const body = {
      version: 1,
      tracks: BEYOND_FM_TRACKS.map((track) => ({
        id: track.id,
        src: HOSTED_FM_TRACK_URLS[track.id as keyof typeof HOSTED_FM_TRACK_URLS],
        size: 12000,
        sha256: '0'.repeat(64),
      })),
    };
    const fetcher = vi.fn(async () => new Response(JSON.stringify(body), {
      status: 200, headers: { 'content-type': 'application/json' },
    }));
    expect(await hasHostedFmLibrary(fetcher)).toBe(true);
    expect(fetcher).toHaveBeenCalledWith('/beyond-fm/manifest.json', { cache: 'no-store' });

    body.tracks.pop();
    expect(await hasHostedFmLibrary(async () => new Response(JSON.stringify(body), {
      headers: { 'content-type': 'application/json' },
    }))).toBe(false);
  });

  it('rejects a Vite SPA fallback HTML page and offline fetches', async () => {
    const { hasHostedFmLibrary } = await import('./beyondFmLibrary');
    expect(await hasHostedFmLibrary(async () =>
      new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }),
    )).toBe(false);
    expect(await hasHostedFmLibrary(async () => { throw new Error('offline'); })).toBe(false);
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { knownSpriteBounds, spriteBounds } from './spriteBounds';

// Imagem 4×4 com um pixel opaco em (1, 2): o recorte é 1×1.
function fakeCanvasDocument() {
  const data = new Uint8ClampedArray(4 * 4 * 4);
  data[(2 * 4 + 1) * 4 + 3] = 255;
  return {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () => ({ drawImage: () => undefined, getImageData: () => ({ data }) }),
    }),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('recorte do sprite guardado por endereço (K3, Q11)', () => {
  it('falha não fica guardada: a próxima leitura tenta de novo', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('rede'));
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('createImageBitmap', vi.fn());
    expect(await spriteBounds('https://sprites.test/falha.png')).toBeNull();
    expect(await spriteBounds('https://sprites.test/falha.png')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(knownSpriteBounds('https://sprites.test/falha.png')).toBeUndefined();
  });

  it('resposta sem sucesso também não fica guardada', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('createImageBitmap', vi.fn());
    await spriteBounds('https://sprites.test/404.png');
    await spriteBounds('https://sprites.test/404.png');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('acerto fica guardado: sem novo fetch/canvas, e a medida sai na hora (resize)', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: async () => ({}) });
    const bitmap = vi.fn().mockResolvedValue({ width: 4, height: 4, close: () => undefined });
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('createImageBitmap', bitmap);
    vi.stubGlobal('document', fakeCanvasDocument());
    const src = 'https://sprites.test/ok.png';
    expect(knownSpriteBounds(src)).toBeUndefined();
    const first = await spriteBounds(src);
    expect(first).toEqual({ left: 1, top: 2, width: 1, height: 1 });
    expect(knownSpriteBounds(src)).toEqual(first);
    await spriteBounds(src);
    await spriteBounds(src);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(bitmap).toHaveBeenCalledTimes(1);
  });
});

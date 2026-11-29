import { type Bounds, visibleBounds } from './speciesView';

/**
 * Recorte visível de um sprite de pixel (P1, P5): os PNG de 96px têm muita sobra transparente, então a escala
 * inteira e o pé na sombra são medidos pelos pixels de verdade. Lê a imagem por fetch (o servidor de sprites
 * responde com CORS) e guarda o resultado por endereço; sem leitura possível, null (a ficha usa o quadro inteiro).
 * Só o acerto fica guardado (K3): falha de rede ou de leitura sai do cache e a próxima vez tenta de novo. A medida
 * já resolvida fica num mapa à parte, lido na hora (Q11): o resize do palco não refaz fetch nem canvas.
 */
const cache = new Map<string, Promise<Bounds | null>>();
const resolved = new Map<string, Bounds>();

/** Recorte já lido deste endereço (undefined = ainda não lido ou falhou). */
export function knownSpriteBounds(src: string): Bounds | undefined {
  return resolved.get(src);
}

async function scan(src: string): Promise<Bounds | null> {
  if (typeof fetch !== 'function' || typeof createImageBitmap !== 'function') return null;
  const response = await fetch(src, { cache: 'force-cache' });
  if (!response.ok) return null;
  const bitmap = await createImageBitmap(await response.blob());
  const { width, height } = bitmap;
  if (width <= 0 || height <= 0 || width * height > 512 * 512) {
    bitmap.close();
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    return null;
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return visibleBounds(context.getImageData(0, 0, width, height).data, width, height);
}

export function spriteBounds(src: string): Promise<Bounds | null> {
  if (!src) return Promise.resolve(null);
  const cached = cache.get(src);
  if (cached) return cached;
  const pending = scan(src)
    .catch(() => null)
    .then((bounds) => {
      if (bounds) resolved.set(src, bounds);
      else cache.delete(src);
      return bounds;
    });
  cache.set(src, pending);
  return pending;
}

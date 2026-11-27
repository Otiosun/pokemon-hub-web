import { describe, expect, it } from 'vitest';
import {
  CHAMPION_STORE_BY_CODE,
  CHAMPION_STORE_PRODUCTS,
} from '../../../features/store/championStoreCatalog';
import { STORE_INTRO, STORE_OFFERS } from './storeOffers';

const files = import.meta.glob('/public/champion-store/**/*.{jpg,webp,gif,png}');
const exists = (src: string) => Object.hasOwn(files, `/public${src}`);

describe('ofertas da Champion Store', () => {
  it('as 23 ofertas, na ordem do catálogo canônico', () => {
    expect(STORE_OFFERS).toHaveLength(23);
    expect(STORE_OFFERS.map((offer) => offer.code)).toEqual(
      CHAMPION_STORE_PRODUCTS.map((product) => product.code),
    );
  });

  it('cada variante existe no catálogo', () => {
    for (const offer of STORE_OFFERS) {
      const catalog =
        CHAMPION_STORE_BY_CODE.get(offer.code)?.variants?.map((variant) => variant.code) ?? [];
      for (const variant of offer.variants ?? []) expect(catalog).toContain(variant.code);
    }
    expect(
      STORE_OFFERS.find((offer) => offer.code === 'EGG')?.variants?.map((variant) => variant.code),
    ).toEqual(['COMUM', 'RARO', 'ESPECIAL']);
  });

  it('só arte local, e todo arquivo existe', () => {
    const sources = STORE_OFFERS.flatMap((offer) =>
      offer.art
        ? [offer.art.full, offer.art.thumb, ...(offer.art.still ? [offer.art.still] : [])]
        : [],
    );
    sources.push(...STORE_INTRO.arts.map((art) => art.src), STORE_INTRO.card.src);
    for (const src of sources) {
      expect(src.startsWith('http'), src).toBe(false);
      expect(exists(src), src).toBe(true);
    }
  });

  it('CUSTOM, KIT e MASTER sem arte; pacotes com sprite de pixel; Gênesis com quadro parado', () => {
    const byCode = new Map(STORE_OFFERS.map((offer) => [offer.code, offer]));
    expect(byCode.get('CUSTOM')?.art).toBeNull();
    expect(byCode.get('KIT')?.art).toBeNull();
    // master-ball.webp está truncado no repositório: sem arte até haver uma íntegra.
    expect(byCode.get('MASTER')?.art).toBeNull();
    for (const code of ['P-U', 'P-E', 'CAP', 'NOITE', 'AQUA', 'COL']) {
      const art = byCode.get(code)?.art;
      expect(art?.pixel, code).toBe(true);
      expect(art?.thumb, code).toBe(art?.full);
    }
    expect(byCode.get('GEN')?.art?.still).toBe('/champion-store/thumbs/pokemon-genesis-still.webp');
    expect(byCode.get('TERA')?.art?.thumb).toBe('/champion-store/thumbs/terastallization-176.webp');
    expect(byCode.get('ASH')?.art?.full).toBe('/champion-store/save-ash.webp');
  });

  it('gate r1 (S1, S3, S17, S21): tamanho real de cada arte, recorte da Terastalização, Gênesis leve, miniaturas 176', () => {
    for (const offer of STORE_OFFERS) {
      if (!offer.art) continue;
      expect(offer.art.width, offer.code).toBeGreaterThan(0);
      expect(offer.art.height, offer.code).toBeGreaterThan(0);
      if (offer.art.pixel)
        expect([offer.art.width, offer.art.height], offer.code).toEqual([30, 30]);
      else expect(offer.art.thumb, offer.code).toMatch(/-176\.webp$/);
    }
    const byCode = new Map(STORE_OFFERS.map((offer) => [offer.code, offer]));
    expect(byCode.get('TERA')?.art?.crop).toBe('top');
    expect(STORE_OFFERS.filter((offer) => offer.art?.crop).map((offer) => offer.code)).toEqual([
      'TERA',
    ]);
    expect(byCode.get('ASH')?.art).toMatchObject({ width: 512, height: 288 });
    // o GIF de 523 KB vira o WebP animado gerado dele; o quadro parado continua o mesmo arquivo
    expect(byCode.get('GEN')?.art).toMatchObject({
      full: '/champion-store/thumbs/pokemon-genesis.webp',
      still: '/champion-store/thumbs/pokemon-genesis-still.webp',
      width: 500,
      height: 259,
    });
    expect(STORE_INTRO.card).toEqual({
      src: '/champion-store/thumbs/intro-community-560.webp',
      width: 560,
      height: 315,
    });
  });

  it('gate r1 (S9): nenhum rótulo órfão ("Contém:") antes da lista — o rótulo vira a placa', () => {
    for (const offer of STORE_OFFERS) {
      for (const paragraph of offer.paragraphs) expect(paragraph, offer.code).not.toMatch(/:\s*$/);
      if (offer.bulletsTitle) expect(offer.bullets?.length, offer.code).toBeGreaterThan(0);
    }
    const titles = Object.fromEntries(
      STORE_OFFERS.map((offer) => [offer.code, offer.bulletsTitle]),
    );
    expect(titles).toMatchObject({
      GEN: 'VOCÊ PODERÁ DEFINIR',
      RED: 'CONTÉM',
      ASH: 'CONTÉM',
      BROCK: 'CONTÉM',
      CYN: 'CONTÉM',
      CAP: 'CONTEÚDO',
      COL: 'CONTEÚDO',
      KIT: 'CONTEÚDO',
    });
    expect(STORE_OFFERS.find((offer) => offer.code === 'KIT')?.paragraphs).toEqual([]);
  });

  it('C20: a arte da ficha não leva alt (a ficha mostra a arte com alt vazio; o nome já diz o que ela é)', () => {
    for (const offer of STORE_OFFERS) {
      if (offer.art) expect(Object.keys(offer.art), offer.code).not.toContain('alt');
    }
  });

  it('gate r1 (S21): as artes de abertura dizem o que mostram', () => {
    for (const art of STORE_INTRO.arts) {
      expect(art.alt).not.toMatch(/catálogo|explicação/);
      expect(art.alt.length).toBeGreaterThan(20);
    }
  });

  it('o texto do XP em Dobro é o que a tela já mostrava', () => {
    const xp = STORE_OFFERS.find((offer) => offer.code === '2XP');
    expect(
      xp?.paragraphs[0]?.startsWith('Durante 7 dias, os Pokémon recebem 2× a experiência'),
    ).toBe(true);
    expect(xp?.duration).toBe('7 DIAS');
  });

  it('abertura: 2 parágrafos sobre, 1 de como funciona, 3 artes', () => {
    expect(STORE_INTRO.title).toBe('GAMEPASS — POKÉMON BEYOND');
    expect(STORE_INTRO.howTitle).toBe('COMO FUNCIONAM?');
    expect(STORE_INTRO.about).toHaveLength(2);
    expect(STORE_INTRO.how[0]).toContain('em até 64 horas após o pagamento');
    expect(STORE_INTRO.arts).toHaveLength(3);
  });
});

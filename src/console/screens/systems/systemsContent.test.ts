import { describe, expect, it } from 'vitest';
import { ART_SIZES } from './SystemsReading';
import {
  PROFESSIONS,
  SYSTEMS_GUIDES,
  SYSTEMS_INTRO,
  type SystemsArt,
  type SystemsPageBlock,
  TRAININGS,
  TRAININGS_HEADING,
} from './systemsContent';

const files = import.meta.glob('/public/systems-doc/**/*.{jpg,gif,webp}');
const exists = (src: string) => Object.hasOwn(files, `/public${src}`);

const guide = (key: string) => {
  const found = SYSTEMS_GUIDES.find((item) => item.key === key);
  if (!found) throw new Error(key);
  return found;
};

function pageTexts(page: SystemsPageBlock): string[] {
  return [
    page.plate,
    page.title,
    ...page.paragraphs,
    ...(page.bullets ?? []),
    ...(page.facts ?? []).flatMap((fact) => [fact.term, fact.value]),
    ...(page.callout ? [page.callout] : []),
    ...(page.art ? [page.art.alt] : []),
  ];
}

const allPages = [SYSTEMS_INTRO.trainer, ...SYSTEMS_GUIDES.flatMap((item) => item.pages)];
const allTexts = [
  SYSTEMS_INTRO.plate,
  SYSTEMS_INTRO.title,
  ...SYSTEMS_INTRO.paragraphs,
  SYSTEMS_INTRO.art.alt,
  TRAININGS_HEADING.plate,
  TRAININGS_HEADING.title,
  ...SYSTEMS_GUIDES.flatMap((item) => [item.title, item.plate, item.summary]),
  ...allPages.flatMap(pageTexts),
];
const allArts: SystemsArt[] = [
  SYSTEMS_INTRO.art,
  ...SYSTEMS_GUIDES.map((item) => item.cover),
  ...allPages.flatMap((page) => (page.art ? [page.art] : [])),
];

/**
 * Zero à esquerda num número ("05", "Nº 007"), fora o relógio ("1:05"), o milhar ("1.000") e os centavos redondos
 * ("R$ 35,00"): ",05" também é zero à esquerda (C39).
 */
function hasLeadingZero(text: string): boolean {
  return /(?<![:.\d])(?<!\d,(?=00\b))0\d+\b/.test(text);
}

describe('C39: a régua do zero à esquerda', () => {
  it('reprova "05", "Nº 007" e ",05"; aceita "R$ 35,00", "1:05" e "10"', () => {
    expect(hasLeadingZero('Nível 05')).toBe(true);
    expect(hasLeadingZero('Nº 007')).toBe(true);
    expect(hasLeadingZero('R$ 35,05')).toBe(true);
    expect(hasLeadingZero('custa ,05')).toBe(true);
    expect(hasLeadingZero('R$ 35,00')).toBe(false);
    expect(hasLeadingZero('1:05')).toBe(false);
    expect(hasLeadingZero('10 páginas')).toBe(false);
    expect(hasLeadingZero('2.500 Insígnias e 1.000 XP')).toBe(false);
  });
});

/** Os bytes de um arquivo do `public/` (o `?inline` dá o data URL em base64). */
const inline = import.meta.glob('/public/systems-doc/{thumbs,still}/*.webp', {
  query: '?inline',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function bytesOf(src: string): Uint8Array {
  const url = inline[`/public${src}`] ?? '';
  const base64 = url.slice(url.indexOf(',') + 1);
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/** Largura × altura de um WebP (VP8, VP8L ou VP8X), lidas do cabeçalho. */
function webpSize(bytes: Uint8Array): readonly [number, number] {
  const tag = String.fromCharCode(...bytes.slice(12, 16));
  const at = (index: number) => bytes[index] ?? 0;
  if (tag === 'VP8X') {
    return [
      1 + (at(24) | (at(25) << 8) | (at(26) << 16)),
      1 + (at(27) | (at(28) << 8) | (at(29) << 16)),
    ];
  }
  if (tag === 'VP8L') {
    const [b0, b1, b2, b3] = [at(21), at(22), at(23), at(24)];
    return [
      1 + (((b1 & 0x3f) << 8) | b0),
      1 + (((b3 & 0xf) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6)),
    ];
  }
  return [(at(26) | (at(27) << 8)) & 0x3fff, (at(28) | (at(29) << 8)) & 0x3fff];
}

const artName = (src: string) => src.replace(/^.*\//, '').replace(/\.[a-z]+$/, '');

describe('C41/C43: as artes geradas dos Sistemas', () => {
  it('toda miniatura tem 88 × 88 e todo quadro parado tem bytes e o tamanho do GIF (ART_SIZES)', () => {
    for (const art of allArts) {
      const thumb = bytesOf(art.thumb);
      expect(thumb.length, art.thumb).toBeGreaterThan(0);
      expect(webpSize(thumb), art.thumb).toEqual([88, 88]);
      if (!art.still) continue;
      const still = bytesOf(art.still);
      expect(still.length, art.still).toBeGreaterThan(0);
      expect(webpSize(still), art.still).toEqual(ART_SIZES[artName(art.src)]);
    }
  });

  it('C43: toda arte tem o tamanho de verdade em ART_SIZES (nada cai calado em 16:9)', () => {
    for (const art of allArts) {
      expect(Object.hasOwn(ART_SIZES, artName(art.src)), art.src).toBe(true);
    }
  });
});

describe('conteúdo dos Sistemas', () => {
  it('as 10 profissões na ordem de hoje, com os 3 preços em R$', () => {
    expect(PROFESSIONS.map((profession) => profession.name)).toEqual([
      'Criador',
      'Pesquisador',
      'Explorador',
      'Ranger',
      'Pescador',
      'Artesão',
      'Coordenador',
      'Fotógrafo',
      'Campeão',
      'Colecionador — TCG',
    ]);
    const premium = guide('profissoes').pages.filter((page) => page.plate === 'PREMIUM');
    expect(premium.map((page) => page.facts)).toEqual([
      [{ term: 'PREÇO', value: 'R$ 35,00' }],
      [{ term: 'PREÇO', value: 'R$ 40,00' }],
      [{ term: 'PREÇO', value: 'R$ 35,00' }],
    ]);
    const common = guide('profissoes').pages.filter((page) => page.plate === 'COMUM');
    expect(common).toHaveLength(7);
    expect(common[0]?.facts).toEqual([{ term: 'HABILIDADE', value: 'Criador Pokémon' }]);
  });

  it('12, 8 e 10 páginas, com ids únicos por guia', () => {
    expect(SYSTEMS_GUIDES.map((item) => item.key)).toEqual([
      'profissoes',
      'progressao',
      'treinamentos',
    ]);
    expect(SYSTEMS_GUIDES.map((item) => item.pages.length)).toEqual([12, 8, 10]);
    for (const item of SYSTEMS_GUIDES) {
      const ids = item.pages.map((page) => page.id);
      expect(new Set(ids).size, item.key).toBe(ids.length);
    }
    expect(guide('profissoes').pages[8]?.title).toBe('UMA MECÂNICA PRÓPRIA NA JORNADA');
  });

  it('placas e resumos do índice, sem número na frente', () => {
    expect(SYSTEMS_GUIDES.map((item) => item.plate)).toEqual([
      'ESPECIALIZAÇÃO',
      'DESENVOLVIMENTO',
      'CENAS',
    ]);
    expect(SYSTEMS_GUIDES.map((item) => item.cover.src)).toEqual([
      '/systems-doc/18-profissoes-premium.jpg',
      '/systems-doc/30-progressao-abertura.gif',
      '/systems-doc/40-treinamentos-abertura.gif',
    ]);
  });

  it('os 7 tipos de treino com os nomes de hoje, Combate/Resistência/Velocidade com arte', () => {
    expect(TRAININGS.map((training) => training.name)).toEqual([
      'Treinamento de Combate',
      'Treinamento de Movimentos',
      'Treinamento de Resistência',
      'Treinamento de Velocidade',
      'Treinamento de Técnica',
      'Treinamento de Vínculo',
      'Treinamento Especial',
    ]);
    const types = guide('treinamentos').pages.filter((page) => page.plate === 'TIPO DE TREINO');
    expect(types).toHaveLength(7);
    expect(types.map((page) => page.art?.src ?? null)).toEqual([
      '/systems-doc/43-treino-combate-movimentos.gif',
      null,
      '/systems-doc/44-treino-resistencia.gif',
      '/systems-doc/45-treino-velocidade.gif',
      null,
      null,
      null,
    ]);
    expect(guide('treinamentos').pages[1]?.callout).toBe(
      'LIMITE · 3 TREINAMENTOS POR SEMANA · ATÉ 2 POKÉMON POR CENA',
    );
  });

  it('a tabela de XP tem 9 linhas, de 100 a 500', () => {
    const table = guide('progressao').pages.at(-1);
    expect(table?.plate).toBe('TABELA OFICIAL');
    expect(table?.xp).toHaveLength(9);
    expect(table?.xp?.map((row) => row.xp)).toEqual([100, 150, 200, 250, 300, 350, 400, 450, 500]);
    expect(table?.xp?.[0]).toEqual({ from: 1, to: 2, xp: 100 });
  });

  it('toda arte é local e existe; todo GIF tem quadro parado e .jpg não tem', () => {
    for (const art of allArts) {
      for (const src of [
        art.src,
        art.thumb,
        ...(art.still ? [art.still] : []),
        ...(art.anim ? [art.anim] : []),
      ]) {
        expect(src.startsWith('http'), src).toBe(false);
        expect(exists(src), src).toBe(true);
      }
      expect(art.thumb, art.src).toMatch(/^\/systems-doc\/thumbs\/.+-88\.webp$/);
      if (art.src.endsWith('.gif')) {
        expect(art.still, art.src).toBe(
          art.src.replace('/systems-doc/', '/systems-doc/still/').replace(/\.gif$/, '.webp'),
        );
      } else {
        expect(art.still, art.src).toBeNull();
        expect(art.anim, art.src).toBeNull();
      }
    }
  });

  it('os GIFs pesados têm a versão leve em WebP animado (o de 2,4 MB e o de 2 MB, pelo menos)', () => {
    const anim = (name: string) => allArts.find((art) => art.src.includes(name))?.anim;
    expect(anim('37-progressao-xp')).toBe('/systems-doc/anim/37-progressao-xp.webp');
    expect(anim('40-treinamentos-abertura')).toBe(
      '/systems-doc/anim/40-treinamentos-abertura.webp',
    );
    for (const art of allArts) {
      if (art.anim) expect(art.anim, art.src).toMatch(/^\/systems-doc\/anim\/.+\.webp$/);
    }
  });

  it('nenhum texto de máquina: sem http, sem zero à esquerda, sem $ sem R', () => {
    for (const text of allTexts) {
      expect(text.startsWith('http'), text).toBe(false);
      // A vírgula dos centavos ("R$ 35,00") não é zero à esquerda; ",05" é (C39).
      expect(hasLeadingZero(text), text).toBe(false);
      expect(text, text).not.toMatch(/(?<!R)\$/);
    }
  });

  it('um parágrafo por guia, palavra por palavra como hoje', () => {
    const pescador = guide('profissoes').pages.find((page) => page.id === 'pescador');
    expect(pescador?.bullets).toContain(
      'D20: 1–9 comum · 10–14 incomum · 15–17 raro · 18–19 muito raro · 20 especial.',
    );
    expect(pescador?.facts).toEqual([{ term: 'HABILIDADE', value: 'Pesca' }]);
    expect(guide('progressao').pages.find((page) => page.id === 'nivel')?.paragraphs[1]).toBe(
      'As Insígnias continuam sendo acumuladas após o jogador subir de nível. Um treinador com 2.500 Insígnias está no Nível 2, com 500 Insígnias acumuladas para o próximo nível.',
    );
    expect(guide('treinamentos').pages[0]?.paragraphs).toEqual([
      'Os treinamentos permitem que o jogador desenvolva seus Pokémon através de cenas próprias, sem depender exclusivamente de batalhas para obter XP.',
    ]);
  });

  it('a abertura e o "Crie seu treinador" de hoje', () => {
    expect(SYSTEMS_INTRO.title).toBe('SISTEMAS DA JORNADA');
    expect(SYSTEMS_INTRO.paragraphs).toHaveLength(2);
    expect(SYSTEMS_INTRO.trainer.title).toBe('CRIE SEU TREINADOR');
    expect(SYSTEMS_INTRO.trainer.art?.still).toBe('/systems-doc/still/01-crie-seu-treinador.webp');
  });
});

describe('portão r2 da etapa 6 (B4): o cabeçalho de cada guia usa uma frase, não o nome do guia de novo', () => {
  it('a abertura não repete o nome do guia (ele já está na barra de título)', () => {
    for (const item of SYSTEMS_GUIDES) {
      const lead = item.pages[0];
      expect(lead?.title, item.key).not.toBe(item.title);
    }
    // Profissões: a frase sai do próprio texto do guia ("caminhos próprios dentro de Pokémon Beyond")
    expect(guide('profissoes').pages[0]?.title).toBe('CAMINHOS PRÓPRIOS NO BEYOND');
    expect(guide('profissoes').pages[0]?.plate).toBe('ESPECIALIZAÇÃO DO TREINADOR');
    expect(guide('profissoes').pages[0]?.paragraphs?.[0]).toContain(
      'caminhos próprios dentro de Pokémon Beyond',
    );
  });
});

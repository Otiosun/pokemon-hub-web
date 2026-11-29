import { describe, expect, it } from 'vitest';
import {
  teamEmptyOptions,
  teamMemberOptions,
  teamMoveMessage,
  teamSendMessage,
  teamSlotLcd,
} from '../../console/screens/team/teamView';
import teamViewSource from '../../console/screens/team/teamView.ts?raw';
import teamPage from './TeamPage.tsx?raw';

/** O código sem comentários: só o que pode chegar à tela ou ao leitor de tela. */
const code = (source: string) =>
  source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\s\/\/ .*$/gm, '');

/** Textos entre aspas/crases (sem os seletores `data-slot`) e o texto solto do JSX. */
function visibleTexts(source: string): string[] {
  const clean = code(source);
  const strings = [...clean.matchAll(/(['"`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((m) => m[2] ?? '');
  const jsx = [...clean.matchAll(/>([^<>{}]*[A-Za-zÀ-ú][^<>{}]*)</g)].map((m) => m[1] ?? '');
  // as expressões ${...} são código (variáveis `slot`), não texto
  return [...strings, ...jsx]
    .map((text) => text.replace(/\$\{[^}]*\}/g, ''))
    .filter((text) => !text.includes('data-slot'));
}

describe('Time diz "espaço", não "slot" (varredura)', () => {
  it('nenhum texto de TeamPage.tsx nem de teamView.ts tem a palavra slot', () => {
    for (const [name, source] of [
      ['TeamPage.tsx', teamPage],
      ['teamView.ts', teamViewSource],
    ] as const) {
      const bad = visibleTexts(source).filter((text) => /\bslot\b/i.test(text));
      expect(bad, name).toEqual([]);
    }
  });
  it('o texto solto de JSX (placa) também', () => {
    expect(code(teamPage)).not.toMatch(/>\s*[^<>{}]*\bSLOT\b/);
  });
  it('a placa da faixa do TRAZER leva o Ç pelo PlateText e cabe em 320 (NO ESPAÇO, mais curta que PARA O SLOT)', () => {
    expect(teamPage).toContain('<PlateText text="NO ESPAÇO" />');
  });
  it('as funções de texto do Time', () => {
    const texts = [
      teamMoveMessage({ nick: 'Volt', occupant: null, slotNo: 2 }),
      teamMoveMessage({ nick: 'Volt', occupant: 'Rex', slotNo: 2 }),
      teamSendMessage('Volt', { placementKind: 'BOX', boxNo: 1, slotNo: 13 }),
      teamSlotLcd({
        nickname: 'Volt',
        species: 'Pikachu',
        level: 5,
        currentHp: 1,
        maxHp: 2,
        slotNo: 2,
      }).text,
    ];
    for (const text of texts) expect(text).not.toMatch(/slot/i);
    expect(texts[0]).toBe('Volt entrou no espaço 2.');
    expect(texts[2]).toBe('Volt foi enviado para Box 1 · espaço 13.');
    expect(texts[3]).toBe('Pikachu · PS 1/2 · espaço 2');
    const options = [
      ...teamMemberOptions({
        saving: false,
        lastMember: false,
        storageCount: 3,
        target: { placementKind: 'BOX', boxNo: 1, slotNo: 13 },
      }),
      ...teamEmptyOptions({ saving: false, storageCount: 3 }),
    ];
    for (const option of options) expect(option.hint).not.toMatch(/slot/i);
  });
});

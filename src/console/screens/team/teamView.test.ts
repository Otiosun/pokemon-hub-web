import { describe, expect, it } from 'vitest';
import {
  firstFreeBoxTarget,
  hpRatio,
  hpTone,
  teamEmptyOptions,
  teamHints,
  teamMemberLabel,
  teamMemberOptions,
  teamMoveMessage,
  teamSendMessage,
  teamSlotLcd,
  teamSwapMessage,
} from './teamView';

const inBox = (boxNo: number, storageSlot: number) => ({ boxNo, storageSlot });
const inTeam = { boxNo: null, storageSlot: null };

function fullBox(boxNo: number) {
  return Array.from({ length: 30 }, (_, index) => inBox(boxNo, index + 1));
}

describe('firstFreeBoxTarget (a mesma regra da TeamPage de antes)', () => {
  it('sem ninguém na Box: Box 1, slot 1', () => {
    expect(firstFreeBoxTarget([])).toEqual({ placementKind: 'BOX', boxNo: 1, slotNo: 1 });
    expect(firstFreeBoxTarget([inTeam, inTeam])).toEqual({ placementKind: 'BOX', boxNo: 1, slotNo: 1 });
  });

  it('o primeiro slot livre da primeira Box com espaço', () => {
    expect(firstFreeBoxTarget([inBox(1, 1), inBox(1, 2), inBox(1, 4)])).toEqual({
      placementKind: 'BOX',
      boxNo: 1,
      slotNo: 3,
    });
  });

  it('Box 1 cheia: Box 2', () => {
    expect(firstFreeBoxTarget([...fullBox(1), inBox(2, 1)])).toEqual({
      placementKind: 'BOX',
      boxNo: 2,
      slotNo: 2,
    });
    expect(firstFreeBoxTarget(fullBox(1))).toEqual({ placementKind: 'BOX', boxNo: 2, slotNo: 1 });
  });

  it('um buraco numa Box anterior vem antes da Box nova', () => {
    expect(firstFreeBoxTarget([...fullBox(1).slice(1), ...fullBox(2)])).toEqual({
      placementKind: 'BOX',
      boxNo: 1,
      slotNo: 1,
    });
  });

  it('todas cheias até a última ocupada: a Box seguinte, slot 1', () => {
    expect(firstFreeBoxTarget([...fullBox(1), ...fullBox(2), ...fullBox(3)])).toEqual({
      placementKind: 'BOX',
      boxNo: 4,
      slotNo: 1,
    });
  });

  it('o showcase (Boxes 1–3 com 12 cada): Box 1, slot 13', () => {
    const showcase = [1, 2, 3].flatMap((boxNo) => Array.from({ length: 12 }, (_, i) => inBox(boxNo, i + 1)));
    expect(firstFreeBoxTarget([inTeam, ...showcase])).toEqual({ placementKind: 'BOX', boxNo: 1, slotNo: 13 });
  });
});

describe('hpTone (protótipo: verde > 1/2, amarelo > 1/5, vermelho)', () => {
  it('as três cores', () => {
    expect(hpTone(100, 100)).toBe('ok');
    expect(hpTone(51, 100)).toBe('ok');
    expect(hpTone(50, 100)).toBe('warn');
    expect(hpTone(21, 100)).toBe('warn');
    expect(hpTone(20, 100)).toBe('low');
    expect(hpTone(0, 100)).toBe('low');
  });

  it('sem HP ou sem máximo: none', () => {
    expect(hpTone(null, 100)).toBe('none');
    expect(hpTone(40, null)).toBe('none');
    expect(hpTone(40, 0)).toBe('none');
  });

  it('a fração da barra fica entre 0 e 1', () => {
    expect(hpRatio(50, 100)).toBe(0.5);
    expect(hpRatio(150, 100)).toBe(1);
    expect(hpRatio(-3, 100)).toBe(0);
    expect(hpRatio(40, null)).toBe(0);
  });
});

describe('menus do Time', () => {
  it('membro: RESUMO / MOVER / ENVIAR À BOX / CANCELAR, com o destino no LCD', () => {
    const options = teamMemberOptions({
      saving: false,
      lastMember: false,
      storageCount: 36,
      target: { placementKind: 'BOX', boxNo: 1, slotNo: 13 },
    });
    expect(options.map((option) => option.label)).toEqual([
      'RESUMO',
      'MOVER',
      'TROCAR COM A BOX',
      'ENVIAR À BOX',
      'CANCELAR',
    ]);
    expect(options.every((option) => !option.disabled)).toBe(true);
    expect(options.find((option) => option.id === 'ENVIAR')?.hint).toBe('Vai para Box 1 · espaço 13.');
    expect(options.find((option) => option.id === 'TROCAR')?.hint).toBe('Escolha da Box quem entra no lugar dele.');
  });

  it('o último membro não vai para a Box (desabilitado, motivo no LCD)', () => {
    const send = teamMemberOptions({
      saving: false,
      lastMember: true,
      storageCount: 36,
      target: { placementKind: 'BOX', boxNo: 1, slotNo: 1 },
    }).find((option) => option.id === 'ENVIAR');
    expect(send?.disabled).toBe(true);
    expect(send?.hint).toBe('O Time precisa manter pelo menos um Pokémon ativo.');
  });

  it('salvando: MOVER e ENVIAR À BOX esperam', () => {
    const options = teamMemberOptions({
      saving: true,
      lastMember: false,
      storageCount: 36,
      target: { placementKind: 'BOX', boxNo: 1, slotNo: 1 },
    });
    expect(options.filter((option) => option.disabled).map((option) => option.id)).toEqual([
      'MOVER',
      'TROCAR',
      'ENVIAR',
    ]);
  });

  it('TROCAR COM A BOX: a Box vazia não tem com quem trocar (o último membro pode trocar)', () => {
    const swap = (storageCount: number, lastMember = false) =>
      teamMemberOptions({
        saving: false,
        lastMember,
        storageCount,
        target: { placementKind: 'BOX', boxNo: 1, slotNo: 1 },
      }).find((option) => option.id === 'TROCAR');
    expect(swap(0)?.disabled).toBe(true);
    expect(swap(0)?.hint).toBe('A Box está vazia.');
    expect(swap(3, true)?.disabled).toBeFalsy();
  });

  it('slot vazio: TRAZER DA BOX / CANCELAR; sem ninguém na Box, desabilitado', () => {
    expect(teamEmptyOptions({ saving: false, storageCount: 3 }).map((option) => option.label)).toEqual([
      'TRAZER DA BOX',
      'CANCELAR',
    ]);
    const bring = teamEmptyOptions({ saving: false, storageCount: 0 })[0];
    expect(bring?.disabled).toBe(true);
    expect(bring?.hint).toBe('A Box está vazia.');
    expect(teamEmptyOptions({ saving: true, storageCount: 3 })[0]?.disabled).toBe(true);
  });
});

describe('textos do Time (os mesmos de antes)', () => {
  it('trocar, entrar num slot e enviar à Box', () => {
    expect(teamMoveMessage({ nick: 'Charizard', occupant: 'Blastoise', slotNo: 2 })).toBe(
      'Charizard e Blastoise trocaram de posição.',
    );
    expect(teamMoveMessage({ nick: 'Volt', occupant: null, slotNo: 4 })).toBe('Volt entrou no espaço 4.');
    expect(teamSwapMessage('Volt', 'Charizard')).toBe('Volt entrou no Time no lugar de Charizard.');
    expect(teamSendMessage('Venusaur', { placementKind: 'BOX', boxNo: 1, slotNo: 13 })).toBe(
      'Venusaur foi enviado para Box 1 · espaço 13.',
    );
  });

  it('LCD do slot: apelido e nível; espécie e HP', () => {
    expect(
      teamSlotLcd({ nickname: 'Volt', species: 'Pikachu', level: 54, currentHp: 40, maxHp: 50, slotNo: 2 }),
    ).toEqual({ title: 'VOLT Nv54', text: 'Pikachu · PS 40/50 · espaço 2' });
    expect(
      teamSlotLcd({ nickname: 'Charizard', species: 'Charizard', level: 78, currentHp: 10, maxHp: null, slotNo: 1 }),
    ).toEqual({ title: 'CHARIZARD Nv78', text: 'PS 10/— · espaço 1' });
  });
});

describe('dicas do Time (protótipo party)', () => {
  it('lista, mover, trazer e estado', () => {
    expect(teamHints({ view: 'list', depth: 1 })).toEqual([
      ['✚', 'navegar'],
      ['A', 'opções'],
      ['B', 'voltar'],
    ]);
    expect(teamHints({ view: 'list', depth: 0 }).at(-1)).toEqual(['START', 'menu']);
    expect(teamHints({ view: 'move', depth: 1 })).toEqual([
      ['✚', 'navegar'],
      ['A', 'trocar aqui'],
      ['B', 'cancelar'],
    ]);
    expect(teamHints({ view: 'bring', depth: 1 })).toEqual([
      ['✚', 'navegar'],
      ['A', 'trazer'],
      ['B', 'voltar'],
    ]);
    expect(teamHints({ view: 'state', depth: 1 })).toEqual([['B', 'voltar']]);
  });

  it('com o menu de escolha aberto: ▲▼ escolher · A confirmar · B voltar (M5)', () => {
    expect(teamHints({ view: 'choose', depth: 0 })).toEqual([
      ['▲▼', 'escolher'],
      ['A', 'confirmar'],
      ['B', 'voltar'],
    ]);
  });
});

describe('rótulo do membro para o leitor de tela (X2)', () => {
  const base = {
    nickname: 'Brasa',
    species: 'Charizard',
    level: 78,
    currentHp: 189,
    maxHp: 196,
    shiny: false,
    fainted: false,
    sex: 'F' as const,
  };
  it('apelido, espécie, nível, posição no Time e PS atual/máximo', () => {
    expect(teamMemberLabel(base, 1)).toBe('Brasa, Charizard, nível 78, Fêmea, no Time, posição 1, PS 189 de 196');
  });
  it('brilhante e caído entram; sem apelido, o nome uma vez só', () => {
    expect(teamMemberLabel({ ...base, nickname: 'Charizard', shiny: true, fainted: true, currentHp: 0 }, 6)).toBe(
      'Charizard, nível 78, Fêmea, no Time, posição 6, PS 0 de 196, brilhante, caído',
    );
    expect(teamMemberLabel({ ...base, maxHp: null }, 2)).toBe('Brasa, Charizard, nível 78, Fêmea, no Time, posição 2, PS 189');
  });
});

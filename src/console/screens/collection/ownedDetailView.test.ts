import { describe, expect, it } from 'vitest';
import detailPage from '../../../features/collection/OwnedPokemonDetailPageReal.tsx?raw';
import { getPokemonImageSources } from '../../../visual-assets/pokemonVisualRegistry';
import {
  boxReturnMemory,
  detailTabs,
  forgetMoveQuestion,
  hasOwnSprite,
  isOwnedRecordRoute,
  moveChoiceOptions,
  ownedDetailHints,
  replaceSlotOfOption,
  returnContext,
  shrinksOnReturn,
  skipMoveQuestion,
  neighbourInstance,
  recordAnnouncement,
  topEdgeSliver,
  writesBoxMemory,
} from './ownedDetailView';

const ids = ['a', 'b', 'c'];

describe('vizinhos na ordem da coleção (sem volta ao começo)', () => {
  it('anda para trás e para frente no meio', () => {
    expect(neighbourInstance(ids, 'b', -1)).toBe('a');
    expect(neighbourInstance(ids, 'b', 1)).toBe('c');
  });
  it('nas pontas não dá a volta', () => {
    expect(neighbourInstance(ids, 'a', -1)).toBeNull();
    expect(neighbourInstance(ids, 'c', 1)).toBeNull();
  });
  it('Pokémon fora da lista (ou lista vazia) não tem vizinhos', () => {
    expect(neighbourInstance(ids, 'z', 1)).toBeNull();
    expect(neighbourInstance([], 'a', -1)).toBeNull();
  });
});

const choice = {
  moveDisplayName: 'Dragon Claw',
  currentMoves: [
    { slotNo: 1, displayName: 'Golpe Principal' },
    { slotNo: 2, displayName: 'Cobertura' },
    { slotNo: 3, displayName: 'Controle' },
    { slotNo: 4, displayName: 'Finalizador' },
  ],
};

describe('menu de escolha do golpe novo', () => {
  it('tem os 4 golpes (placa curta "GOLPE n" + o nome em DotGothic) e NÃO APRENDER no fim', () => {
    const options = moveChoiceOptions(choice);
    expect(options).toHaveLength(5);
    expect(options.map((option) => option.label)).toEqual(['GOLPE 1', 'GOLPE 2', 'GOLPE 3', 'GOLPE 4', 'NÃO APRENDER']);
    expect(options.map((option) => option.detail)).toEqual([
      'Golpe Principal',
      'Cobertura',
      'Controle',
      'Finalizador',
      undefined,
    ]);
    // Press Start só em placa curta (≤ 4 palavras, MAIÚSCULAS)
    for (const option of options) {
      expect(option.label).toBe(option.label.toUpperCase());
      expect(option.label.split(' ').length).toBeLessThanOrEqual(4);
    }
    expect(new Set(options.map((option) => option.id)).size).toBe(5);
  });
  it('a opção vira o slot do resolve (NÃO APRENDER = null; desconhecida = undefined)', () => {
    const options = moveChoiceOptions(choice);
    expect(options.slice(0, 4).map((option) => replaceSlotOfOption(option.id))).toEqual([1, 2, 3, 4]);
    expect(replaceSlotOfOption(options[4]?.id ?? '')).toBeNull();
    expect(replaceSlotOfOption('outra')).toBeUndefined();
  });
  it('perguntas da caixa de confirmação', () => {
    expect(forgetMoveQuestion('Cobertura', 'Dragon Claw')).toBe('Esquecer Cobertura e aprender Dragon Claw?');
    expect(skipMoveQuestion('Thunder Wave')).toBe('Manter moveset e não aprender Thunder Wave?');
  });
});

describe('abas, rota e dicas', () => {
  it('três abas na ordem do jogo', () => {
    expect(detailTabs()).toEqual(['RESUMO', 'GOLPES', 'DADOS']);
  });
  it('a rota da ficha é /pokemon/<id> (a Box /pokemon não conta)', () => {
    expect(isOwnedRecordRoute('/pokemon/00000000-0000-4000-8000-000000001006')).toBe(true);
    expect(isOwnedRecordRoute('/pokemon/abc?focus=moves')).toBe(true);
    expect(isOwnedRecordRoute('/pokemon')).toBe(false);
    expect(isOwnedRecordRoute('/pokemon/')).toBe(false);
    expect(isOwnedRecordRoute(null)).toBe(false);
  });
  it('A só promete girar no 2D; escolhendo, ▲▼ A e B são do menu (sem "✚ escolher A escolher")', () => {
    const twoD = ownedDetailHints({ view: '2d' });
    expect(twoD).toContainEqual(['A', 'girar']);
    expect(twoD).toContainEqual(['◀ ▶', 'Pokémon']);
    expect(ownedDetailHints({ view: '3d-busy' })).not.toContainEqual(['A', 'girar']);
    expect(ownedDetailHints({ view: 'choose' })).toEqual([['▲▼', 'escolher'], ['A', 'confirmar'], ['B', 'voltar']]);
    expect(ownedDetailHints({ view: 'state' })).toEqual([['B', 'voltar']]);
  });
  it('r3: a dica de ◀ ▶ só promete a seta que anda (sem vizinho, a seta tracejada não aparece na barra)', () => {
    const keys = (list: ReturnType<typeof ownedDetailHints>) => list.map(([key, action]) => `${key} ${action}`);
    // com os dois vizinhos, o texto aprovado da etapa 3 não muda
    expect(ownedDetailHints({ view: '2d', neighbours: { prev: true, next: true } })).toEqual(
      ownedDetailHints({ view: '2d' }),
    );
    expect(keys(ownedDetailHints({ view: '2d', neighbours: { prev: false, next: true } }))).toContain('▶ Pokémon');
    expect(keys(ownedDetailHints({ view: '2d', neighbours: { prev: true, next: false } }))).toContain('◀ Pokémon');
    const alone = keys(ownedDetailHints({ view: '2d', neighbours: { prev: false, next: false } }));
    expect(alone.join('|')).not.toContain('Pokémon');
    expect(alone).toContain('✚ 2D/3D·dados');
    expect(alone).toContain('▲ 2D/3D');
  });
});

describe('forma alternativa, anúncio do palco e a aba que vai junto', () => {
  it('forma alternativa não tem sprite próprio (o registry não dá fonte): o palco mostra o marcador (C1)', () => {
    expect(hasOwnSprite('charizard', 'charizard')).toBe(true);
    expect(hasOwnSprite(null, 'charizard')).toBe(true);
    expect(hasOwnSprite('charizard', null)).toBe(true);
    expect(hasOwnSprite('charizard-mega-x', 'charizard')).toBe(false);
    // a regra é a mesma do registry do 2D: forma diferente = nenhuma fonte
    expect(getPokemonImageSources(6, 'pixel-animated', 'regular', 'charizard-mega-x', 'charizard')).toEqual([]);
    expect(getPokemonImageSources(6, 'pixel-animated', 'regular', 'charizard', 'charizard').length).toBeGreaterThan(0);
  });

  it('o leitor ouve o Pokémon do jogador (apelido + nº), não "Nº 000 desconhecido" (C6)', () => {
    expect(recordAnnouncement({ nickname: 'Blaze', species: 'Charizard', dex: 6 })).toBe('Blaze, Charizard Nº 006');
    expect(recordAnnouncement({ nickname: 'Charizard', species: 'Charizard', dex: 6 })).toBe('Charizard, Nº 006');
    expect(recordAnnouncement({ nickname: 'Sombra', species: 'Pokémon', dex: null })).toBe('Sombra, sem catálogo');
    // dois da mesma espécie: frases diferentes (o palco anuncia também essa virada)
    expect(recordAnnouncement({ nickname: 'Brasa', species: 'Charmander', dex: 4 })).not.toBe(
      recordAnnouncement({ nickname: 'Fagulha', species: 'Charmander', dex: 4 }),
    );
  });
});

describe('voltar ao contexto', () => {
  it('Time, Jornada ou Box, pelas mesmas regras de antes', () => {
    expect(returnContext('/team')).toBe('team');
    expect(returnContext('/team?x=1')).toBe('team');
    expect(returnContext('/jornada?pokemonContext=lead')).toBe('journey');
    expect(returnContext('/jornada')).toBe('journey');
    expect(returnContext('/pokemon')).toBe('box');
    expect(returnContext('/pokemon?species=25')).toBe('box');
  });
  it('a Box e o Time recebem o cartão encolhendo (eles devolvem o retângulo)', () => {
    expect(shrinksOnReturn('box')).toBe(true);
    expect(shrinksOnReturn('team')).toBe(true);
    expect(shrinksOnReturn('journey')).toBe(false);
  });
  it('a Box volta na aba do Pokémon da ficha (TODOS fica em TODOS)', () => {
    expect(boxReturnMemory('TIME', { instanceId: 'x', teamSlot: null, boxNo: 2 })).toEqual({
      item: 'x',
      tab: 'BOX 2',
    });
    expect(boxReturnMemory('BOX 3', { instanceId: 'y', teamSlot: 4, boxNo: null })).toEqual({
      item: 'y',
      tab: 'TIME',
    });
    expect(boxReturnMemory('TODOS', { instanceId: 'z', teamSlot: 1, boxNo: null })).toEqual({
      item: 'z',
      tab: 'TODOS',
    });
    expect(boxReturnMemory(null, { instanceId: 'w', teamSlot: null, boxNo: null })).toEqual({
      item: 'w',
      tab: 'BOX 1',
    });
  });
});

// Etapa 8, A18 (e3 L29): a ficha não grava a memória da Box ao montar — a Box já gravou o Pokémon e a aba no clique
// que abriu a ficha. Grava quando a ficha troca de Pokémon (◀ ▶, também a montagem que veio de uma virada).
describe('writesBoxMemory: a memória da Box só muda pela virada (A18)', () => {
  it('fora da Box (Time, Jornada) nunca', () => {
    expect(writesBoxMemory({ context: 'team', mounting: false, arrivedByTurn: true })).toBe(false);
    expect(writesBoxMemory({ context: 'journey', mounting: false, arrivedByTurn: false })).toBe(
      false,
    );
  });

  it('a montagem aberta pela Box não grava (a Box já gravou)', () => {
    expect(writesBoxMemory({ context: 'box', mounting: true, arrivedByTurn: false })).toBe(false);
  });

  it('a montagem que veio de ◀ ▶ grava; a troca de Pokémon depois da montagem também', () => {
    expect(writesBoxMemory({ context: 'box', mounting: true, arrivedByTurn: true })).toBe(true);
    expect(writesBoxMemory({ context: 'box', mounting: false, arrivedByTurn: false })).toBe(true);
  });
});

// Fix 1 da Task 3 (A3): o pé de cartão sem cabeça só some inteiro até 96px com um diálogo aberto; rolando à vontade,
// vale a regra aprovada da etapa 3 (o cartão já passou da borda e sobra até 48px).
describe('topEdgeSliver: a ponta de cima do cartão na máscara da ficha', () => {
  const viewTop = 100;

  it('sem diálogo: a regra da etapa 3, exatamente', () => {
    // passou da borda e sobram 40px: some inteira
    expect(topEdgeSliver({ top: 60, bottom: 140 }, viewTop, false)).toBe(true);
    // sobram 49px: não
    expect(topEdgeSliver({ top: 60, bottom: 149 }, viewTop, false)).toBe(false);
    // a cabeça acabou de entrar na máscara de 12px (ainda na borda ou abaixo): o cartão quase inteiro fica à vista
    expect(topEdgeSliver({ top: 100, bottom: 180 }, viewTop, false)).toBe(false);
    expect(topEdgeSliver({ top: 106, bottom: 186 }, viewTop, false)).toBe(false);
  });

  it('com diálogo: o pé sem cabeça some inteiro até duas linhas (96px)', () => {
    expect(topEdgeSliver({ top: 106, bottom: 186 }, viewTop, true)).toBe(true);
    expect(topEdgeSliver({ top: 60, bottom: 196 }, viewTop, true)).toBe(true);
    expect(topEdgeSliver({ top: 60, bottom: 197 }, viewTop, true)).toBe(false);
    // a cabeça abaixo da máscara: inteiro à vista, nada some
    expect(topEdgeSliver({ top: 112, bottom: 190 }, viewTop, true)).toBe(false);
  });

  it('a ficha passa o diálogo aberto à máscara e mede de novo quando ele abre ou fecha', () => {
    expect(detailPage).toContain('const topSliver = topEdgeSliver(box, view.top, dialogOpen);');
    expect(detailPage).toContain('}, [recordReady, activeTab, choosing, pendingMoveDecision, dialogOpen]);');
  });

  it('A18: a montagem é o primeiro Pokémon guardado (o StrictMode roda o efeito duas vezes)', () => {
    expect(detailPage).toContain('firstRecordRef.current ??= recordInstanceId;');
    expect(detailPage).not.toMatch(/firstRecordRef\.current = false/);
  });
});

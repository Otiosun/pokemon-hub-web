import { describe, expect, it } from 'vitest';
import { formatNationalDexName } from '../features/pokedex/nationalDexRuntime';
import {
  activityLine,
  battleTypeLabel,
  CAPABILITY_KEYS,
  capabilityLabel,
  deskDate,
  dexNumber,
  effectLabel,
  liveStateLabel,
  majorStatusLabel,
  placementLabel,
  playerStatusLabel,
  rejectionText,
  releaseStatusLabel,
  slugLabel,
  speciesLabel,
} from './deskLabels';

const machine = (text: string) => text.includes('_') || /[0-9a-f]{8}-/.test(text);

describe('deskLabels', () => {
  it('status do jogador', () => {
    expect(playerStatusLabel('ACTIVE')).toBe('Ativo');
    expect(playerStatusLabel('SUSPENDED')).toBe('Suspenso');
    expect(playerStatusLabel('ARCHIVED')).toBe('Arquivado');
    expect(playerStatusLabel('X')).toBe('Outro estado');
  });

  it('estado ao vivo', () => {
    expect(liveStateLabel({ status: 'ACTIVE' }, null)).toBe('Em batalha');
    expect(liveStateLabel({ status: 'ACTIVE' }, { status: 'IN_BATTLE' })).toBe('Em batalha');
    expect(liveStateLabel(null, { status: 'OPEN' })).toBe('Em encontro');
    expect(liveStateLabel(null, null)).toBe('Livre');
  });

  it('tipo de batalha e status maior', () => {
    expect(battleTypeLabel('PVP')).toBe('Contra jogador');
    expect(battleTypeLabel('WILD')).toBe('Contra o jogo');
    expect(majorStatusLabel('BURN')).toBe('Queimado');
    expect(majorStatusLabel('POISON')).toBe('Envenenado');
    expect(majorStatusLabel('BAD_POISON')).toBe('Muito envenenado');
    expect(majorStatusLabel('PARALYSIS')).toBe('Paralisado');
    expect(majorStatusLabel('SLEEP')).toBe('Dormindo');
    expect(majorStatusLabel('FREEZE')).toBe('Congelado');
    expect(machine(majorStatusLabel('SOMETHING_NEW'))).toBe(false);
  });

  it('posição do Pokémon', () => {
    expect(placementLabel({ kind: 'TEAM', boxNo: null, slotNo: 2 })).toBe('Time · espaço 2');
    expect(placementLabel({ kind: 'BOX', boxNo: 3, slotNo: 7 })).toBe('Box 3 · espaço 7');
    expect(placementLabel(null)).toBe('Fora do Time e da Box');
  });

  it('slug, número e data', () => {
    expect(slugLabel('poke-ball')).toBe('Poke ball');
    expect(slugLabel('x_item')).toBe('X item');
    // espécies pelo nome da Pokédex (etapa 8, D9)
    expect(speciesLabel('mr-mime')).toBe(formatNationalDexName('mr-mime'));
    expect(speciesLabel('mr-mime')).toBe('Mr Mime');
    expect(dexNumber(1)).toBe('Nº 1');
    const date = deskDate('2026-11-05T12:05:00Z');
    expect(date).toMatch(/^\d{1,2} de \p{L}+\.? de 2026, \d{1,2}:\d{2}$/u);
    expect(date).not.toMatch(/(^|\s)0\d/);
    expect(deskDate('não é data')).toBe('—');
  });

  it('release', () => {
    expect(releaseStatusLabel('DRAFT')).toBe('Rascunho');
    expect(releaseStatusLabel('VALIDATED')).toBe('Validado');
    expect(releaseStatusLabel('PUBLISHED')).toBe('Publicado');
    expect(machine(releaseStatusLabel('ROLLED_BACK'))).toBe(false);
  });

  it('capacidades', () => {
    expect(capabilityLabel('player.read')).toBe('Ver jogadores');
    expect(capabilityLabel('audit.read')).toBe('Ver auditoria');
    // sem nome conhecido: um texto neutro em português, nunca as palavras da chave (em inglês)
    expect(capabilityLabel('community.moderate')).toBe('Permissão nova (sem nome ainda)');
    expect(capabilityLabel('future.capability.unknown')).toBe('Permissão nova (sem nome ainda)');
    expect(machine(capabilityLabel('admin_ops.deep_clean'))).toBe(false);
  });

  it('cada poder tem um nome só dele, que diz o que libera, sem "release"', () => {
    const labels = CAPABILITY_KEYS.map(capabilityLabel);
    const loose = (text: string) =>
      text
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLocaleLowerCase('pt-BR')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    expect(new Set(labels).size).toBe(labels.length);
    expect(new Set(labels.map(loose)).size).toBe(labels.length);
    for (const label of labels) {
      expect(label).not.toMatch(/release/i);
      expect(label).not.toMatch(/^Permissão:/);
      // nada de prefixo "Operação:": frases naturais
      expect(label).not.toMatch(/^Operação|:/);
      expect(machine(label)).toBe(false);
    }
    expect(capabilityLabel('encounter.support')).toMatch(/^Narrar encontros/);
    for (const [a, b] of [
      ['pokemon.roster.manage', 'pokemon.roster.move'],
      ['pokemon.archive', 'pokemon.archive_remove'],
      ['progression.trainer.adjust', 'progression.adjust'],
    ] as const) {
      const [la, lb] = [loose(capabilityLabel(a)), loose(capabilityLabel(b))];
      expect(la).not.toBe(lb);
      expect(la.includes(lb) || lb.includes(la)).toBe(false);
    }
  });

  it('recusas', () => {
    const neutral = 'O servidor recusou a operação. Nada foi alterado.';
    expect(rejectionText('ADMIN_X')).toBe(neutral);
    expect(rejectionText('ADMIN_INVALID_OPERATION_STATE')).not.toBe(neutral);
    for (const code of [
      'ADMIN_TEAM_REJECTED',
      'ADMIN_OPERATION_UNKNOWN_RESULT',
      'ADMIN_OPERATION_STEP_LIMIT',
      'ADMIN_INVALID_OPERATION_STATE',
      'ADMIN_DOMAIN_OPERATION_REJECTED',
      'ADMIN_X',
    ]) {
      expect(machine(rejectionText(code))).toBe(false);
    }
  });

  it('atividade', () => {
    expect(activityLine({ kind: 'WALLET', sourceType: 'ADMIN_ADJUSTMENT', reason: null }).why).toBe(
      'Sem motivo registrado',
    );
    expect(activityLine({ kind: 'WALLET', sourceType: 'X', reason: 'Prêmio do torneio' }).why).toBe(
      'Prêmio do torneio',
    );
    for (const kind of [
      'TRAINER_PROGRESS',
      'INVENTORY',
      'WALLET',
      'POKEMON_HISTORY',
      'NOVO_TIPO',
    ]) {
      const line = activityLine({ kind, sourceType: 'SOME_SOURCE', reason: null });
      expect(line.what.length).toBeGreaterThan(0);
      expect(machine(line.what)).toBe(false);
    }
  });
});

describe('effectLabel', () => {
  it('efeitos conhecidos em português com acento; desconhecido legível pelo slug; sem letras, UUID ou número vira nome neutro', () => {
    expect(effectLabel('xp-boost-leve')).toBe('Bônus leve de XP');
    expect(effectLabel('protecao-de-batalha')).toBe('Proteção de batalha');
    // desconhecido com palavras: o nome legível do slug (o admin precisa saber qual efeito é)
    expect(effectLabel('iron-defense')).toBe('Iron defense');
    expect(effectLabel('efeito-desconhecido-9')).toBe('Efeito desconhecido 9');
    // sem letras, UUID ou número: nome neutro
    expect(effectLabel('')).toBe('Efeito especial');
    expect(effectLabel('---')).toBe('Efeito especial');
    expect(effectLabel('1234')).toBe('Efeito especial');
    expect(effectLabel('c7000000-0000-4000-8000-000000000003')).toBe('Efeito especial');
  });
});

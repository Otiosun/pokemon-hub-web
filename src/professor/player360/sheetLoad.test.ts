import { describe, expect, it } from 'vitest';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { FULL_PLAYER } from './player360Fixtures';
import { createLoadSequence, EMPTY_SHEET, REFRESH_FAILED, settleSheet } from './sheetLoad';

const pages = import.meta.glob('/src/features/admin/AdminPlayerDetailPage.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const page = pages['/src/features/admin/AdminPlayerDetailPage.tsx'] ?? '';

const ID = FULL_PLAYER.player.id;
const ready = {
  player: FULL_PLAYER as AdminPlayer360,
  load: 'ready',
  refreshFailed: false,
} as const;

describe('ficha: a recarga que falha não apaga a ficha (portão r1)', () => {
  it('primeira carga: ok mostra, não achado e erro ficam sem jogador', () => {
    expect(settleSheet(EMPTY_SHEET, { status: 'ok', player: FULL_PLAYER }, ID)).toEqual(ready);
    expect(settleSheet(EMPTY_SHEET, { status: 'not-found' }, ID)).toEqual({
      player: null,
      load: 'not-found',
      refreshFailed: false,
    });
    expect(settleSheet(EMPTY_SHEET, { status: 'error' }, ID)).toEqual({
      player: null,
      load: 'error',
      refreshFailed: false,
    });
  });

  it('recarga que falha: o mesmo jogador fica na tela, com o aviso', () => {
    for (const result of [{ status: 'error' }, { status: 'not-found' }] as const) {
      const next = settleSheet(ready, result, ID);
      expect(next.player).toBe(FULL_PLAYER);
      expect(next.load).toBe('ready');
      expect(next.refreshFailed).toBe(true);
    }
    // e uma recarga boa depois tira o aviso
    const failed = settleSheet(ready, { status: 'error' }, ID);
    expect(settleSheet(failed, { status: 'ok', player: FULL_PLAYER }, ID).refreshFailed).toBe(
      false,
    );
    expect(REFRESH_FAILED).toBe('Não deu para atualizar a ficha.');
  });

  it('outro jogador no endereço: a ficha velha não serve de reserva', () => {
    expect(settleSheet(ready, { status: 'error' }, 'outro').player).toBeNull();
  });

  it('respostas fora de ordem: só a da última recarga vale', () => {
    const seq = createLoadSequence();
    const first = seq.next();
    const second = seq.next();
    expect(seq.isCurrent(first)).toBe(false);
    expect(seq.isCurrent(second)).toBe(true);
  });

  it('a página usa a sequência, mostra TENTAR DE NOVO e não zera o jogador na recarga', () => {
    expect(page).toContain('createLoadSequence');
    expect(page).toContain('isCurrent(');
    expect(page).toContain('settleSheet(');
    expect(page).toContain('TENTAR DE NOVO');
    expect(page).not.toContain('setPlayer(null)');
  });
});

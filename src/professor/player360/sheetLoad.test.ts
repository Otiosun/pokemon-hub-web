import { describe, expect, it } from 'vitest';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { FULL_PLAYER } from './player360Fixtures';
import {
  createLoadSequence,
  EMPTY_SHEET,
  holdRemaining,
  lastTryText,
  REFRESH_FAILED,
  settleSheet,
} from './sheetLoad';

const pages = import.meta.glob('/src/features/admin/AdminPlayerDetailPage.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const page = pages['/src/features/admin/AdminPlayerDetailPage.tsx'] ?? '';

const ID = FULL_PLAYER.player.id;
const AT = 1_000;
const ready = {
  player: FULL_PLAYER as AdminPlayer360,
  load: 'ready',
  refreshFailed: false,
  failedAt: null,
} as const;

describe('ficha: a recarga que falha não apaga a ficha (portão r1)', () => {
  it('primeira carga: ok mostra, não achado e erro ficam sem jogador', () => {
    expect(settleSheet(EMPTY_SHEET, { status: 'ok', player: FULL_PLAYER }, ID, AT)).toEqual(ready);
    expect(settleSheet(EMPTY_SHEET, { status: 'not-found' }, ID, AT)).toEqual({
      player: null,
      load: 'not-found',
      refreshFailed: false,
      failedAt: null,
    });
    expect(settleSheet(EMPTY_SHEET, { status: 'error' }, ID, AT)).toEqual({
      player: null,
      load: 'error',
      refreshFailed: false,
      failedAt: null,
    });
  });

  it('recarga com erro: o mesmo jogador fica na tela, com o aviso e a hora da tentativa', () => {
    const next = settleSheet(ready, { status: 'error' }, ID, AT);
    expect(next.player).toBe(FULL_PLAYER);
    expect(next.load).toBe('ready');
    expect(next.refreshFailed).toBe(true);
    expect(next.failedAt).toBe(AT);
    // e uma recarga boa depois tira o aviso
    expect(settleSheet(next, { status: 'ok', player: FULL_PLAYER }, ID, AT + 1).refreshFailed).toBe(
      false,
    );
    expect(REFRESH_FAILED).toBe('Não deu para atualizar a ficha.');
  });

  it('nova falha no TENTAR DE NOVO: outra hora (o aviso é anunciado de novo)', () => {
    const first = settleSheet(ready, { status: 'error' }, ID, AT);
    const second = settleSheet(first, { status: 'error' }, ID, AT + 60_000);
    expect(second.refreshFailed).toBe(true);
    expect(second.failedAt).toBe(AT + 60_000);
  });

  it('recarga que volta "não encontrado": a frase própria, nunca a ficha velha (code-r2)', () => {
    expect(settleSheet(ready, { status: 'not-found' }, ID, AT)).toEqual({
      player: null,
      load: 'not-found',
      refreshFailed: false,
      failedAt: null,
    });
  });

  it('outro jogador no endereço: a ficha velha não serve de reserva', () => {
    expect(settleSheet(ready, { status: 'error' }, 'outro', AT).player).toBeNull();
  });

  it('respostas fora de ordem: só a da última recarga vale', () => {
    const seq = createLoadSequence();
    const first = seq.next();
    const second = seq.next();
    expect(seq.isCurrent(first)).toBe(false);
    expect(seq.isCurrent(second)).toBe(true);
  });

  it('a hora da última tentativa, com segundos e sem zero à esquerda na hora', () => {
    expect(lastTryText(new Date(2026, 10, 27, 11, 9, 4).getTime())).toBe(
      'Última tentativa: 11:09:04',
    );
    expect(lastTryText(new Date(2026, 10, 27, 9, 5, 30).getTime())).toBe(
      'Última tentativa: 9:05:30',
    );
    expect(lastTryText(new Date(2026, 10, 27, 0, 30, 59).getTime())).toBe(
      'Última tentativa: 0:30:59',
    );
  });

  it('o ATUALIZANDO… fica pelo menos 400ms: sobra só o que falta', () => {
    expect(holdRemaining(1000, 1050)).toBe(350);
    expect(holdRemaining(1000, 1400)).toBe(0);
    expect(holdRemaining(1000, 2000)).toBe(0);
    expect(holdRemaining(1000, 900)).toBe(400);
  });

  it('a página usa a sequência, mostra TENTAR DE NOVO e não zera o jogador na recarga', () => {
    expect(page).toContain('createLoadSequence');
    expect(page).toContain('isCurrent(');
    expect(page).toContain('settleSheet(');
    expect(page).toContain('TENTAR DE NOVO');
    expect(page).not.toContain('setPlayer(null)');
  });

  it('TENTAR DE NOVO: "ATUALIZANDO…" com aria-disabled e saída antecipada; anuncia cada falha', () => {
    expect(page).toContain("retrying ? 'ATUALIZANDO…' : 'TENTAR DE NOVO'");
    expect(page).toMatch(/aria-disabled=\{retrying \? 'true' : undefined\}/);
    expect(page).toMatch(/if \(retrying\) return;/);
    expect(page).toMatch(/announce\(REFRESH_FAILED\);\s*\}, \[announce, failedAt\]\);/);
    expect(page).toContain('lastTryText(failedAt)');
    expect(page).toContain('holdRemaining(');
  });

  it('durante a nova tentativa a hora velha some; volta com a hora da falha nova (etapa 8, D6)', () => {
    expect(page).toMatch(
      /\{retrying \? null : <span className="pd-hint">\{lastTryText\(failedAt\)\}<\/span>\}/,
    );
  });
});

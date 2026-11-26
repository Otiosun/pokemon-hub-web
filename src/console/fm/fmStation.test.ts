import { describe, expect, it, vi } from 'vitest';
import {
  createFmStation,
  type FmCommands,
  fmInitial,
  isFmControlGesture,
  isFmLibraryRecoveryRoute,
} from './fmStation';

function fakeElement(insideFm: boolean): Element {
  return {
    closest: (selector: string) => (insideFm && selector === '[data-fm-control]' ? {} : null),
  } as unknown as Element;
}

function fakeCommands(): FmCommands {
  return {
    toggle: vi.fn(),
    step: vi.fn(),
    select: vi.fn(),
    volumeStep: vi.fn(),
    toggleMute: vi.fn(),
    importFiles: vi.fn(),
    replaceAlola: vi.fn(),
  };
}

describe('rota de recuperação da biblioteca (mesma regra de antes)', () => {
  it('só ?fm-library=recovery abre a recuperação', () => {
    expect(isFmLibraryRecoveryRoute('')).toBe(false);
    expect(isFmLibraryRecoveryRoute('?fm-library=manage')).toBe(false);
    expect(isFmLibraryRecoveryRoute('?fm-library=recovery')).toBe(true);
    expect(isFmLibraryRecoveryRoute('?other=1&fm-library=recovery')).toBe(true);
  });
});

describe('estado inicial da FM: nada toca sem gesto', () => {
  it('sem nada salvo: padrão, esperando o toque, biblioteca carregando', () => {
    expect(fmInitial('', null)).toMatchObject({
      enabled: true,
      muted: false,
      volume: 0.22,
      playback: 'waiting',
      library: 'loading',
      recovery: false,
    });
  });

  it('JSON ruim volta ao padrão; o link de recuperação liga recovery', () => {
    expect(fmInitial('?fm-library=recovery', '{')).toMatchObject({
      enabled: true,
      muted: false,
      volume: 0.22,
      playback: 'waiting',
      recovery: true,
    });
  });

  it('rádio desligada fica pausada; volume salvo é limitado', () => {
    const s = fmInitial('', '{"enabled":false,"volume":9}');
    expect(s.playback).toBe('paused');
    expect(s.volume).toBe(0.65);
  });

  it('nunca começa em starting', () => {
    expect(fmInitial('', '{"enabled":true}').playback).not.toBe('starting');
  });
});

describe('estação da FM', () => {
  it('subscribe avisa a cada publish e para depois do retorno', () => {
    const station = createFmStation();
    const listener = vi.fn();
    const stop = station.subscribe(listener);
    station.publish({ ...station.get(), seconds: 1 });
    station.publish({ ...station.get(), seconds: 2 });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(station.get().seconds).toBe(2);
    stop();
    station.publish({ ...station.get(), seconds: 3 });
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('publish do mesmo objeto não avisa', () => {
    const station = createFmStation();
    const listener = vi.fn();
    station.subscribe(listener);
    station.publish(station.get());
    expect(listener).not.toHaveBeenCalled();
  });

  it('comandos antes de connect e depois de connect(null) não lançam', () => {
    const station = createFmStation();
    expect(() => {
      station.commands.toggle();
      station.commands.step('next');
      station.commands.select('cynthia');
      station.commands.volumeStep(1);
      station.commands.toggleMute();
      station.commands.importFiles([]);
      station.commands.replaceAlola(undefined);
    }).not.toThrow();
    const c = fakeCommands();
    station.connect(c);
    station.commands.toggle();
    expect(c.toggle).toHaveBeenCalledTimes(1);
    station.commands.step('previous');
    expect(c.step).toHaveBeenCalledWith('previous');
    station.connect(null);
    expect(() => station.commands.toggle()).not.toThrow();
    expect(c.toggle).toHaveBeenCalledTimes(1);
  });
});

describe('dois controladores em seguida (StrictMode, remontagem)', () => {
  it('o desligar do primeiro não solta o segundo', () => {
    const station = createFmStation();
    const first = fakeCommands();
    const second = fakeCommands();
    const releaseFirst = station.connect(first);
    const releaseSecond = station.connect(second);
    releaseFirst();
    station.commands.toggle();
    expect(second.toggle).toHaveBeenCalledTimes(1);
    expect(first.toggle).not.toHaveBeenCalled();
    releaseSecond();
    station.commands.toggle();
    expect(second.toggle).toHaveBeenCalledTimes(1);
  });
});

describe('gesto num controle da FM', () => {
  it('alvo dentro de [data-fm-control]', () => {
    expect(isFmControlGesture(fakeElement(true), null)).toBe(true);
  });
  it('foco dentro de [data-fm-control] (o A da casca)', () => {
    expect(isFmControlGesture(fakeElement(false), fakeElement(true))).toBe(true);
  });
  it('nenhum dos dois', () => {
    expect(isFmControlGesture(fakeElement(false), fakeElement(false))).toBe(false);
    expect(isFmControlGesture(null, null)).toBe(false);
  });
});

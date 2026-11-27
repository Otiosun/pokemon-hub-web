import { describe, expect, it, vi } from 'vitest';
import {
  createFmStation,
  createFmUnlock,
  FM_UNLOCK_EVENTS,
  type FmCommands,
  fmInitial,
  isFmControlGesture,
  isFmLibraryRecoveryRoute,
  isFmUnlockGesture,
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

describe('a tela FM à vista e os avisos da rádio', () => {
  it('watch conta quem olha a FM; onWatch avisa a cada mudança; o desligar velho não solta duas vezes', () => {
    const station = createFmStation();
    const seen: boolean[] = [];
    const off = station.onWatch(() => seen.push(station.watched()));
    expect(station.watched()).toBe(false);
    const a = station.watch();
    const b = station.watch();
    expect(station.watched()).toBe(true);
    a();
    a();
    expect(station.watched()).toBe(true);
    b();
    expect(station.watched()).toBe(false);
    off();
    station.watch();
    expect(seen).toEqual([true, true, true, false]);
  });

  it('announce entrega o texto a quem ouve (a casca põe na região viva)', () => {
    const station = createFmStation();
    const heard: string[] = [];
    const off = station.onAnnounce((text) => heard.push(text));
    station.announce('Rádio ligada. Para pausar: MENU › FM.');
    off();
    station.announce('ninguém ouve');
    expect(heard).toEqual(['Rádio ligada. Para pausar: MENU › FM.']);
  });
});

describe('o primeiro gesto que liga a rádio (Decisão 4) só vale como ativação de verdade', () => {
  it('ouve pointerup, click e keyup (pointerdown não é ativação no celular)', () => {
    expect([...FM_UNLOCK_EVENTS].sort()).toEqual(['click', 'keyup', 'pointerup']);
  });

  it('com a API do navegador, só com navigator.userActivation.isActive; tecla segurada nunca', () => {
    expect(
      isFmUnlockGesture({
        type: 'keyup',
        key: 'Enter',
        repeat: false,
        trusted: true,
        userActivation: true,
      }),
    ).toBe(true);
    // um clique feito por script (el.click()) não é gesto, mesmo com a página já ativada
    expect(
      isFmUnlockGesture({
        type: 'click',
        key: '',
        repeat: false,
        trusted: false,
        userActivation: true,
      }),
    ).toBe(false);
    expect(
      isFmUnlockGesture({
        type: 'pointerup',
        key: '',
        repeat: false,
        trusted: true,
        userActivation: false,
      }),
    ).toBe(false);
    expect(
      isFmUnlockGesture({
        type: 'keyup',
        key: 'ArrowDown',
        repeat: true,
        trusted: true,
        userActivation: true,
      }),
    ).toBe(false);
  });

  it('sem a API: clique, pointerup e keyup (menos Esc), como o desbloqueio dos sons da casca', () => {
    const base = { key: '', repeat: false, trusted: true, userActivation: undefined };
    expect(isFmUnlockGesture({ ...base, type: 'click' })).toBe(true);
    expect(isFmUnlockGesture({ ...base, type: 'pointerup' })).toBe(true);
    expect(isFmUnlockGesture({ ...base, type: 'keyup', key: 'Escape' })).toBe(false);
    expect(isFmUnlockGesture({ ...base, type: 'keydown', key: 'Enter' })).toBe(false);
  });
});

describe('Esc nunca liga a rádio (portão r2, B8)', () => {
  it('um Esc (keyup) logo depois de um clique não liga, mesmo com a ativação do clique ainda valendo', () => {
    expect(
      isFmUnlockGesture({
        type: 'keyup',
        key: 'Escape',
        repeat: false,
        trusted: true,
        userActivation: true,
      }),
    ).toBe(false);
  });
});

describe('desbloqueio da FM: um play() por toque (portão r2, B9 M1/M7)', () => {
  /** Um motor falso: conta os play() e nunca toca som (nada de Audio aqui). */
  function fakeEngine() {
    const engine = {
      plays: 0,
      state: 'idle' as 'idle' | 'running' | 'closed',
      resolve: (_state: 'running' | 'closed') => {},
      start(): Promise<'running' | 'closed'> {
        engine.plays += 1;
        return new Promise((resolve) => {
          engine.resolve = (state) => {
            engine.state = state;
            resolve(state);
          };
        });
      },
    };
    return engine;
  }
  const touch = (type: 'pointerup' | 'click' | 'keyup', key = '') => ({
    type,
    key,
    repeat: false,
    trusted: true,
    userActivation: true,
    fromControl: false,
  });

  function setup() {
    const engine = fakeEngine();
    const starting = vi.fn();
    const done = vi.fn();
    const failed = vi.fn();
    const unlock = createFmUnlock({
      ready: () => engine.state !== 'running',
      starting,
      start: () => engine.start(),
      done,
      failed,
    });
    return { engine, starting, done, failed, unlock };
  }

  it('pointerup + click do mesmo toque = um só play()', async () => {
    const { engine, starting, unlock } = setup();
    expect(unlock(touch('pointerup'))).toBe(true);
    expect(unlock(touch('click'))).toBe(false);
    expect(engine.plays).toBe(1);
    // M1: o desbloqueio marca LIGANDO antes de esperar o motor (o ▶ da FM não pede de novo)
    expect(starting).toHaveBeenCalledTimes(1);
    engine.resolve('running');
    await Promise.resolve();
    await Promise.resolve();
    // tocando: o toque seguinte não pede outro play()
    expect(unlock(touch('click'))).toBe(false);
    expect(engine.plays).toBe(1);
  });

  it('o toque num controle da FM não desbloqueia (o controle já pede o seu play)', () => {
    const { engine, unlock } = setup();
    expect(unlock({ ...touch('click'), fromControl: true })).toBe(false);
    expect(engine.plays).toBe(0);
  });

  it('sem gesto de verdade nada toca', () => {
    const { engine, unlock } = setup();
    expect(unlock({ ...touch('click'), trusted: false })).toBe(false);
    expect(unlock({ ...touch('pointerup'), userActivation: false })).toBe(false);
    expect(unlock(touch('keyup', 'Escape'))).toBe(false);
    expect(engine.plays).toBe(0);
  });

  it('depois de terminar, o motor responde ao chamador (o anúncio e a desistência ficam com ele)', async () => {
    const { engine, done, unlock } = setup();
    unlock(touch('click'));
    engine.resolve('closed');
    await Promise.resolve();
    await Promise.resolve();
    expect(done).toHaveBeenCalledWith('closed');
  });

  it('C45: o motor recusa o primeiro toque (start rejeitado): avisa quem chama (volta a esperar) e o toque seguinte tenta de novo', async () => {
    const failed = vi.fn();
    const done = vi.fn();
    let plays = 0;
    const unlock = createFmUnlock({
      ready: () => true,
      starting: vi.fn(),
      start: () => {
        plays += 1;
        return Promise.reject(new Error('recusado'));
      },
      done,
      failed,
    });
    expect(unlock(touch('click'))).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(failed).toHaveBeenCalledTimes(1);
    expect(done).not.toHaveBeenCalled();
    expect(unlock(touch('click'))).toBe(true);
    expect(plays).toBe(2);
  });
});

describe('estação: um ouvinte que lança não cala os outros (C26)', () => {
  it('publish, watch e announce avisam todos e lançam o erro depois', () => {
    const station = createFmStation();
    const after = vi.fn();
    station.subscribe(() => {
      throw new Error('ouvinte quebrado');
    });
    station.subscribe(after);
    expect(() => station.publish({ ...station.get(), seconds: 5 })).toThrow('ouvinte quebrado');
    expect(after).toHaveBeenCalledTimes(1);
    expect(station.get().seconds).toBe(5);

    // fix 1: watch() devolve quem solta mesmo com um ouvinte quebrado (o erro vai ao reportError, sem vazar a conta)
    const reported = vi.fn();
    vi.stubGlobal('reportError', reported);
    const watched = vi.fn();
    station.onWatch(() => {
      throw new Error('relógio quebrado');
    });
    station.onWatch(watched);
    const release = station.watch();
    expect(typeof release).toBe('function');
    expect(watched).toHaveBeenCalledTimes(1);
    expect(station.watched()).toBe(true);
    expect(reported).toHaveBeenCalledWith(new Error('relógio quebrado'));
    // soltar também avisa todos e não lança na limpeza da tela
    expect(() => release()).not.toThrow();
    expect(station.watched()).toBe(false);
    expect(watched).toHaveBeenCalledTimes(2);
    expect(reported).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();

    const heard = vi.fn();
    station.onAnnounce(() => {
      throw new Error('região quebrada');
    });
    station.onAnnounce(heard);
    expect(() => station.announce('Rádio ligada.')).toThrow('região quebrada');
    expect(heard).toHaveBeenCalledWith('Rádio ligada.');
  });
});

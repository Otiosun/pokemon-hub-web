import { describe, expect, it } from 'vitest';
import { type FmSnapshot, fmInitial } from './fmStation';
import {
  FM_TRACK_FAIL_LINE,
  fmAnnouncement,
  fmCanSkip,
  fmClock,
  fmEngineLine,
  fmGreen,
  fmLcd,
  fmLevel,
  fmPlate,
  fmRotomLine,
  fmRows,
  fmTracks,
  fmVolumeAfter,
} from './fmView';

const WAIT_LINE = 'Toque em ▶ para ouvir. O navegador pede um toque antes do som.';

function snap(patch: Partial<FmSnapshot>): FmSnapshot {
  return { ...fmInitial('', null), library: 'hosted', ...patch };
}

describe('faixas da FM', () => {
  it('rádio pública tem 1 faixa; hospedada tem 5 com Town Theme por último', () => {
    expect(fmTracks('public').length).toBe(1);
    const hosted = fmTracks('hosted');
    expect(hosted.length).toBe(5);
    expect(hosted[4]?.title).toBe('Town Theme');
  });

  it('só pula faixa com a biblioteca cheia', () => {
    expect(fmCanSkip('ready')).toBe(true);
    expect(fmCanSkip('hosted')).toBe(true);
    expect(fmCanSkip('public')).toBe(false);
    expect(fmCanSkip('loading')).toBe(false);
    expect(fmCanSkip('importing')).toBe(false);
  });

  it('linhas numeradas sem zero à esquerda; a ativa tocando pede pausar', () => {
    const rows = fmRows(snap({ activeId: 'national-park', playback: 'playing' }));
    expect(rows.map((r) => r.number)).toEqual(['1', '2', '3', '4', '5']);
    expect(rows.some((r) => r.number.startsWith('0'))).toBe(false);
    const active = rows.find((r) => r.id === 'national-park');
    expect(active).toMatchObject({ current: true, playing: true, hintA: 'pausar' });
    const other = rows.find((r) => r.id === 'cynthia');
    expect(other).toMatchObject({ current: false, playing: false, hintA: 'tocar', time: '2:19' });
  });

  it('ativa pausada pede tocar', () => {
    const rows = fmRows(snap({ activeId: 'cynthia', playback: 'paused' }));
    expect(rows[0]).toMatchObject({ current: true, playing: false, hintA: 'tocar' });
  });
});

describe('relógio', () => {
  it('m:ss; inválido ou negativo vira 0:00', () => {
    expect(fmClock(139.46)).toBe('2:19');
    expect(fmClock(Number.NaN)).toBe('0:00');
    expect(fmClock(-1)).toBe('0:00');
    expect(fmClock(5)).toBe('0:05');
  });
});

describe('placa de estado', () => {
  it('os 6 casos', () => {
    expect(fmPlate(snap({ library: 'loading', playback: 'playing' }))).toBe('CARREGANDO');
    expect(fmPlate(snap({ library: 'importing' }))).toBe('CARREGANDO');
    expect(fmPlate(snap({ playback: 'playing' }))).toBe('NO AR');
    expect(fmPlate(snap({ playback: 'waiting' }))).toBe('TOQUE PARA OUVIR');
    expect(fmPlate(snap({ playback: 'starting' }))).toBe('LIGANDO');
    expect(fmPlate(snap({ playback: 'unavailable' }))).toBe('INDISPONÍVEL');
    expect(fmPlate(snap({ playback: 'paused' }))).toBe('PAUSADO');
  });
});

describe('volume em 14 níveis', () => {
  it('nível', () => {
    expect(fmLevel(0.22)).toBe(4);
    expect(fmLevel(0.65)).toBe(13);
    expect(fmLevel(0)).toBe(0);
  });
  it('passo limitado', () => {
    expect(fmVolumeAfter(0.65, 1)).toBe(0.65);
    expect(fmVolumeAfter(0, -1)).toBe(0);
    expect(fmVolumeAfter(0.22, 1)).toBe(0.25);
    expect(fmVolumeAfter(0.25, -1)).toBe(0.2);
  });
});

describe('telinha verde, Rotom, anúncio e LCD', () => {
  it('telinha verde só tocando', () => {
    expect(fmGreen(snap({ activeId: 'town-theme', playback: 'playing' }))).toBe('♪ Town Theme');
    expect(fmGreen(snap({ activeId: 'town-theme', playback: 'paused' }))).toBeNull();
  });

  it('fala do Rotom: o texto do motor, a espera, ou nada', () => {
    expect(
      fmRotomLine(
        snap({ playbackIssue: 'A rádio pública não respondeu.', playback: 'unavailable' }),
      ),
    ).toBe('A rádio pública não respondeu.');
    expect(fmRotomLine(snap({ playback: 'waiting' }))).toBe(WAIT_LINE);
    expect(fmRotomLine(snap({ activeId: 'cynthia', playback: 'playing' }))).toBeNull();
  });

  it('textos do motor que apontam para a tela antiga viram fala do Rotom; os outros passam', () => {
    expect(fmEngineLine('O navegador bloqueou o som automático. Clique em Play novamente.')).toBe(
      'O navegador segurou o som. Toque em ▶ de novo para ouvir.',
    );
    expect(
      fmEngineLine(
        'O navegador recusou o áudio nas duas formas de reprodução. Consulte o diagnóstico abaixo.',
      ),
    ).toBe(FM_TRACK_FAIL_LINE);
    expect(fmEngineLine('A reprodução falhou. Consulte o diagnóstico abaixo.')).toBe(
      FM_TRACK_FAIL_LINE,
    );
    expect(
      fmEngineLine(
        'O navegador recusou esta faixa M4A. Use SUBSTITUIR POR MP3 e importe o pacote MP3 compatível.',
      ),
    ).toBe(
      'Este navegador não toca a faixa em M4A. Abra o link de recuperação e importe o pacote em MP3.',
    );
    expect(
      fmEngineLine('Rádio pública indisponível no momento. Verifique a conexão e tente novamente.'),
    ).toBe('Rádio pública indisponível no momento. Verifique a conexão e tente novamente.');
    expect(
      fmRotomLine(
        snap({
          playback: 'waiting',
          playbackIssue: 'A reprodução falhou. Consulte o diagnóstico abaixo.',
        }),
      ),
    ).toBe(FM_TRACK_FAIL_LINE);
    for (const line of [
      fmEngineLine('O navegador bloqueou o som automático. Clique em Play novamente.'),
      FM_TRACK_FAIL_LINE,
    ]) {
      expect(line).not.toMatch(/Play|diagnóstico|SUBSTITUIR|Clique/);
    }
  });

  it('anúncio: importError primeiro, depois a troca, depois o estado', () => {
    const withError = snap({
      importError: 'Arquivo não reconhecido.',
      replacementMessage: 'Salvo.',
    });
    expect(fmAnnouncement(withError)).toBe('Arquivo não reconhecido.');
    expect(fmAnnouncement(snap({ replacementMessage: 'Salvo.' }))).toBe('Salvo.');
    expect(fmAnnouncement(snap({ activeId: 'town-theme', playback: 'playing' }))).toBe(
      'Tocando Town Theme, de cynicmusic.',
    );
    expect(fmAnnouncement(snap({ playback: 'paused' }))).toBe('Música pausada.');
    expect(fmAnnouncement(snap({ library: 'loading' }))).toBe('Carregando a rádio.');
    expect(fmAnnouncement(snap({ playback: 'unavailable' }))).toBe('Rádio indisponível.');
    expect(fmAnnouncement(snap({ playback: 'waiting' }))).toBe('Toque em tocar para ouvir.');
  });

  it('o anúncio nunca repete a fala do Rotom', () => {
    const states: FmSnapshot[] = [
      snap({ playback: 'waiting' }),
      snap({ playback: 'unavailable', playbackIssue: 'A rádio pública não respondeu.' }),
      snap({ playback: 'unavailable', playbackIssue: 'Falhou.', importError: 'Arquivo ruim.' }),
      snap({ playback: 'playing', activeId: 'alola' }),
    ];
    for (const s of states) expect(fmAnnouncement(s)).not.toBe(fmRotomLine(s));
  });

  it('LCD: faixa · artista, ou o texto padrão', () => {
    expect(fmLcd(snap({}))).toEqual({
      title: 'BEYOND FM',
      text: 'A rádio do Beyond enquanto você explora.',
    });
    expect(fmLcd(snap({ activeId: 'driftveil' }))).toEqual({
      title: 'BEYOND FM',
      text: 'Driftveil City · The Zame',
    });
  });
});

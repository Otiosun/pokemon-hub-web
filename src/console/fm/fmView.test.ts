import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import playlistEngine from '../../features/music/beyondFmPlaylistEngine.ts?raw';
import musicEngine from '../../features/music/beyondMusicEngine.ts?raw';
import fmScreen from '../screens/fm/FmScreen.tsx?raw';
import { type FmSnapshot, fmInitial } from './fmStation';
import {
  FM_ENGINE_TEXTS,
  FM_TRACK_FAIL_LINE,
  FM_TUNING_LINE,
  fmAnnouncement,
  fmCanSkip,
  fmClock,
  fmEngineLine,
  fmGreen,
  fmHints,
  fmLcd,
  fmLevel,
  fmPlate,
  fmRotomLine,
  fmRows,
  fmTracks,
  fmTuningKeep,
  fmTuningOn,
  fmVolumeAfter,
  fmVolumeVerb,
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
      fmEngineLine(
        'Rádio pública indisponível no momento. Verifique a conexão e tente novamente.',
        {
          online: false,
        },
      ),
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

  it('anúncio (região única: a fala do Rotom não anuncia): o erro do motor e a sintonia vêm primeiro', () => {
    const issue = 'O navegador bloqueou o som automático. Clique em Play novamente.';
    expect(fmAnnouncement(snap({ playback: 'waiting', playbackIssue: issue }))).toBe(
      'O navegador segurou o som. Toque em ▶ de novo para ouvir.',
    );
    expect(fmAnnouncement(snap({ library: 'loading' }), { tuning: true })).toBe(FM_TUNING_LINE);
    // a espera não é aviso: o anúncio continua curto
    expect(fmAnnouncement(snap({ playback: 'waiting' }))).toBe('Toque em tocar para ouvir.');
  });

  it('"Verifique sua conexão" só quando o navegador está sem rede', () => {
    const offline = 'Não foi possível carregar a rádio pública. Verifique sua conexão.';
    expect(fmEngineLine(offline, { online: false })).toMatch(/conexão/);
    expect(fmEngineLine(offline, { online: true })).not.toMatch(/conexão/);
    expect(fmEngineLine(offline, { online: true })).toMatch(/▶/);
    const hosted =
      'Não foi possível carregar a música do servidor. Verifique sua conexão e tente novamente.';
    expect(fmEngineLine(hosted, { online: true })).not.toMatch(/conexão|servidor/);
    expect(
      fmRotomLine(snap({ playback: 'unavailable', playbackIssue: offline }), { online: true }),
    ).not.toMatch(/conexão/);
  });

  it('volume: o A diz "no máximo" no nível 13', () => {
    expect(fmVolumeVerb(12)).toBe('aumentar');
    expect(fmVolumeVerb(13)).toBe('no máximo');
  });

  it('LCD indisponível não promete a faixa', () => {
    expect(fmLcd(snap({ activeId: 'town-theme', playback: 'unavailable' })).text).not.toMatch(
      /Town Theme/,
    );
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

describe('etapa 8, Task 5: FM (C25, C28, C29, C30)', () => {
  const text = (node: ReturnType<typeof fmHints>) =>
    renderToStaticMarkup(createElement(Fragment, null, node)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  it('C25: as dicas da FM dizem o verbo do A; na linha de ajuste, ◀ ▶ mudar', () => {
    const rest = text(fmHints(null, false));
    expect(rest).toContain('escolher');
    expect(rest).toContain('tocar');
    expect(rest).toContain('voltar');
    expect(rest).not.toContain('mudar');
    expect(text(fmHints('pausar', false))).toContain('pausar');
    const adjust = text(fmHints('aumentar', true));
    expect(adjust).toContain('mudar');
    expect(adjust).toContain('aumentar');
    expect(adjust).not.toContain('escolher');
    // sem verbo, o A da linha de ajuste troca (como nas Opções)
    expect(text(fmHints(null, true))).toContain('trocar');
  });

  it('C28: LIGANDO anuncia "Carregando a rádio."; o texto do motor vem primeiro, mesmo igual a um texto de estado', () => {
    expect(fmAnnouncement(snap({ playback: 'starting' }))).toBe('Carregando a rádio.');
    expect(fmAnnouncement(snap({ playback: 'starting', activeId: null }))).toBe('Carregando a rádio.');
    // um texto do motor igual ao de um estado continua sendo o do motor (e vence o estado atual)
    expect(fmAnnouncement(snap({ playback: 'playing', playbackIssue: 'Música pausada.' }))).toBe(
      'Música pausada.',
    );
    expect(
      fmAnnouncement(snap({ playback: 'paused', playbackIssue: 'Rádio indisponível.' }), { tuning: true }),
    ).toBe('Rádio indisponível.');
  });

  it('C29: todo texto do motor que a FM traduz existe no motor (senão a tradução nunca vale)', () => {
    expect(FM_ENGINE_TEXTS.length).toBeGreaterThanOrEqual(7);
    for (const engineText of FM_ENGINE_TEXTS) {
      expect(`${playlistEngine}
${musicEngine}`, engineText).toContain(`'${engineText}'`);
    }
  });

  it('fix 1 (C30): importing → ready → importing não traz o aviso de volta sem um ▶ novo', () => {
    // ▶ apertado durante uma importação: o aviso vale
    let from = fmTuningKeep('importing', 'importing');
    expect(fmTuningOn(from, 'importing')).toBe(true);
    // a importação termina: o passo guardado é esquecido
    from = fmTuningKeep(from, 'ready');
    expect(from).toBeNull();
    // outra importação, sem ▶: nada de "Bzzt! Ainda estou sintonizando"
    from = fmTuningKeep(from, 'importing');
    expect(fmTuningOn(from, 'importing')).toBe(false);
    // ainda ocupada: o passo guardado continua
    expect(fmTuningKeep('loading', 'importing')).toBe('loading');
  });

  it('fix 1 (C30): a tela esquece o passo guardado quando a biblioteca sai de carregar', () => {
    expect(fmScreen).toMatch(/const keptTuning = fmTuningKeep\(tuningFrom, s\.library\);/);
    expect(fmScreen).toMatch(/if \(keptTuning !== tuningFrom\) setTuningFrom\(keptTuning\);/);
  });

  it('C30: o aviso de sintonia vale só enquanto a biblioteca está no mesmo passo em que ▶ foi apertado', () => {
    expect(fmTuningOn('loading', 'loading')).toBe(true);
    expect(fmTuningOn('importing', 'importing')).toBe(true);
    // o salto direto loading → importing apaga o aviso (ele não volta sozinho numa importação)
    expect(fmTuningOn('loading', 'importing')).toBe(false);
    expect(fmTuningOn('loading', 'ready')).toBe(false);
    expect(fmTuningOn(null, 'loading')).toBe(false);
  });
});

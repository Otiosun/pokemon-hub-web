import { useEffect, useRef, useState } from 'react';
import { PUBLIC_FM_TRACK } from '../../../features/music/beyondFmLibrary';
import { type ActionLatch, createActionLatch } from '../../actionLatch';
import { type FmCommands, type FmSnapshot, fmStation, useFmSnapshot } from '../../fm/fmStation';
import {
  FM_OFF_AIR_LCD,
  FM_TUNING_LINE,
  FM_WAIT_LINE,
  fmAnnouncement,
  fmCanSkip,
  fmClock,
  fmLevel,
  fmPlate,
  fmRotomLine,
  fmRows,
  fmTuningKeep,
  fmTuningOn,
  fmVolumeAfter,
  fmVolumeVerb,
} from '../../fm/fmView';
import { useFrameQueue } from '../../frameQueue';
import { PlateText } from '../../PlateText';
import { RotomDialog } from '../../RotomDialog';
import { sfx } from '../../sfx';
import { OptionRow } from '../OptionRow';
import './fm-screen.css';

const EQ_BARS = Array.from({ length: 12 }, (_, index) => index);
/** O navegador diz que tem rede? (sem a informação, vale sim: o Rotom não culpa a conexão à toa) */
const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false;
const VOLUME_CELLS = Array.from({ length: 13 }, (_, index) => index);

/** O alto-falante cortado da MUDO ligada: pixels de 2px (corpo, cone e um X), na cor da letra da tecla. */
function MutedIcon() {
  return (
    <svg
      className="fm-mute-ico"
      viewBox="0 0 14 8"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <rect x="0" y="2" width="2" height="4" />
      <rect x="2" y="1" width="2" height="6" />
      <rect x="4" y="0" width="2" height="8" />
      <rect x="8" y="1" width="2" height="2" />
      <rect x="12" y="1" width="2" height="2" />
      <rect x="10" y="3" width="2" height="2" />
      <rect x="8" y="5" width="2" height="2" />
      <rect x="12" y="5" width="2" height="2" />
    </svg>
  );
}

/**
 * BEYOND FM: sub-tela do MENU (spec 5.3a). Pura: desenha o retrato da estação e chama os comandos; o som mora no
 * controlador (BeyondMusicPlayer, em main.tsx). Todo controle tem `data-fm-control` (o desbloqueio global não pede um
 * segundo play) e os de tocar passam por uma trava (A, clique e Enter no mesmo tick = um pedido só).
 * Ordem (a mesma do cursor): o cartão no ar (capa, faixa, tempo e as teclas), a fala do Rotom (quando há), o VOLUME,
 * as faixas e o crédito. Tudo na altura natural: nada estica até a dobra.
 */
export function FmScreen({
  snapshot: s,
  commands,
}: {
  snapshot: FmSnapshot;
  commands: FmCommands;
}) {
  const latchRef = useRef<ActionLatch | null>(null);
  const frames = useFrameQueue();
  latchRef.current ??= createActionLatch();
  const zipRef = useRef<HTMLInputElement>(null);
  const alolaRef = useRef<HTMLInputElement>(null);
  // tocar com a biblioteca ainda carregando: som de erro e o Rotom explica enquanto ela fica no passo em que ▶ foi
  // apertado (guardado aqui); carregou ou pulou de passo (loading → importing), o aviso sai e não volta sozinho (C30)
  const [tuningFrom, setTuningFrom] = useState<FmSnapshot['library'] | null>(null);
  const busy = s.library === 'loading' || s.library === 'importing';
  // a biblioteca saiu de carregar: o passo guardado é esquecido já no desenho (ajuste de estado no render, sem efeito)
  const keptTuning = fmTuningKeep(tuningFrom, s.library);
  if (keptTuning !== tuningFrom) setTuningFrom(keptTuning);
  const tuning = fmTuningOn(keptTuning, s.library);
  // a tela FM à vista: o relógio da rádio anda fino (120 ms) só enquanto ela está montada
  useEffect(() => fmStation.watch(), []);

  const rows = fmRows(s);
  const current = rows.find((row) => row.current);
  const playing = s.playback === 'playing';
  const skip = fmCanSkip(s.library);
  const plate = fmPlate(s);
  const level = fmLevel(s.volume);
  const privateLibrary = s.library === 'ready' || s.library === 'hosted';
  const online = isOnline();
  const offAir = s.playback === 'unavailable';
  const rotom = tuning ? FM_TUNING_LINE : fmRotomLine(s, { online });
  // a fala de espera (sem aviso nem erro): no celular ela some, a placa e a dica já dizem
  const idle = rotom === FM_WAIT_LINE;
  // um aviso ou erro novo do Rotom vem à vista (na tela baixa o cartão ocupa o vidro inteiro); a espera não rola nada
  const talkRef = useRef<HTMLDivElement>(null);
  const notice = idle ? null : rotom;
  useEffect(() => {
    if (notice) talkRef.current?.scrollIntoView({ block: 'nearest' });
  }, [notice]);
  // a barra anda por transform (sem refazer o layout a cada tique)
  const fraction = Math.round(Math.min(1, Math.max(0, s.progress)) * 1000) / 1000;
  // sem duração conhecida (nada no ar), nada de "0:00 / 0:00": só a barra, como a lista sem duração
  const timed = s.duration > 0;

  // Um gesto = um pedido de tocar (a trava abre no tick seguinte); com a rádio carregando, o pedido vira aviso; já
  // LIGANDO, o pedido não sai de novo (só o som do cursor: o primeiro ainda está a caminho).
  const once = (run: () => void) => () => {
    if (busy) {
      sfx.play('error');
      setTuningFrom(s.library);
      return;
    }
    if (s.playback === 'starting') {
      sfx.play('cursor');
      return;
    }
    const latch = latchRef.current;
    if (!latch?.enter()) return;
    sfx.play('select');
    try {
      run();
    } finally {
      frames.later(() => latch.leave(), 0);
    }
  };

  return (
    <section
      className="hub-menu-sub fm"
      data-recovery={s.recovery ? 'true' : 'false'}
      data-playback={s.playback}
    >
      {/* o diálogo do MENU já se chama BEYOND FM: aqui só o título escondido, e a faixa é o h3 */}
      <h2 className="cs-sr">Beyond FM</h2>
      {/* a primeira página: o cartão, o volume e as faixas (a fala do Rotom fica depois dela) */}
      <div className="fm-main">
        <div className="fm-deck">
          <div className="fm-now">
            <div className="fm-cover">
              <img src="/beyond-fm-cover.png" alt="" width={192} height={192} decoding="async" />
              <span className={playing ? 'fm-plate is-on' : 'fm-plate'}>
                <PlateText text={plate} />
              </span>
            </div>
            <div className="fm-info">
              <h3 className="fm-title">{current?.title ?? 'Beyond FM'}</h3>
              <p className="fm-artist">{current?.artist ?? 'A rádio do Beyond.'}</p>
              <div className="fm-eq" aria-hidden="true">
                {EQ_BARS.map((bar) => (
                  <i key={bar} />
                ))}
              </div>
              <div className="fm-time">
                <span>{timed ? fmClock(s.seconds) : ''}</span>
                <span className="fm-bar" aria-hidden="true">
                  <i style={{ transform: `scaleX(${fraction})` }} />
                </span>
                <span>{timed ? fmClock(s.duration) : ''}</span>
              </div>
            </div>

            <div className={skip ? 'fm-keys' : 'fm-keys is-two'} data-cursor-cols="4">
              {skip ? (
                <button
                  type="button"
                  className="fm-key"
                  data-cursor=""
                  data-sfx=""
                  data-fm-control=""
                  data-hint-a="anterior"
                  aria-label="Música anterior"
                  onClick={once(() => commands.step('previous'))}
                >
                  <i className="fm-ico is-prev" aria-hidden="true" />
                </button>
              ) : null}
              <button
                type="button"
                className="fm-key fm-play"
                data-cursor=""
                // pelo link de recuperação o cursor começa no bloco de recuperação
                data-cursor-start={s.recovery ? undefined : ''}
                data-sfx=""
                data-fm-control=""
                data-hint-a={playing ? 'pausar' : 'tocar'}
                data-lcd={
                  offAir
                    ? FM_OFF_AIR_LCD
                    : current
                      ? `${current.title} · ${current.artist}`
                      : undefined
                }
                // padrão de player: o nome muda (tocar/pausar), sem aria-pressed; o afundado é só visual
                aria-label={playing ? 'Pausar música' : 'Tocar música'}
                data-pressed={playing ? 'true' : undefined}
                onClick={once(() => commands.toggle())}
              >
                <i className={playing ? 'fm-ico is-pause' : 'fm-ico is-play'} aria-hidden="true" />
              </button>
              {skip ? (
                <button
                  type="button"
                  className="fm-key"
                  data-cursor=""
                  data-sfx=""
                  data-fm-control=""
                  data-hint-a="próxima"
                  aria-label="Próxima música"
                  onClick={once(() => commands.step('next'))}
                >
                  <i className="fm-ico is-next" aria-hidden="true" />
                </button>
              ) : null}
              {/* MUDO: nome fixo igual ao texto (WCAG 2.5.3) e aria-pressed diz se está ligado */}
              <button
                type="button"
                className="fm-key fm-mute"
                data-cursor=""
                data-fm-control=""
                data-hint-a={s.muted ? 'ligar som' : 'silenciar'}
                data-lcd={
                  s.muted
                    ? 'Ativar som: A liga a música de novo.'
                    : 'Silenciar música: A deixa a rádio muda.'
                }
                aria-label="Mudo"
                aria-pressed={s.muted}
                onClick={() => commands.toggleMute()}
              >
                {s.muted ? <MutedIcon /> : null}
                MUDO
              </button>
            </div>
          </div>

          {/* a fala do Rotom logo embaixo do cartão: é para onde o jogador olha quando aperta ▶. No celular, a fala de
              espera não aparece em repouso (a placa TOQUE PARA OUVIR e a dica "A tocar" já dizem); só avisos e erros. */}
          {rotom ? (
            <div
              ref={talkRef}
              className={
                idle ? 'fm-talk is-idle' : s.playbackIssue ? 'fm-talk is-error' : 'fm-talk'
              }
            >
              {/* a região de status da tela (fmAnnouncement) já diz o aviso: a fala não anuncia de novo */}
              <RotomDialog lines={[rotom]} announce={false} />
            </div>
          ) : null}

          <ul className="hub-menu-list fm-volume" data-cursor-cols="1">
            <OptionRow
              label="VOLUME"
              // curto: a frase não muda de altura ao apertar MUDO (as FAIXAS não pulam)
              hint={s.muted ? 'Mudo.' : 'O som da rádio.'}
              value={
                <>
                  <span className={s.muted ? 'fm-cells is-muted' : 'fm-cells'} aria-hidden="true">
                    {VOLUME_CELLS.map((cell) => (
                      <i key={cell} className={cell < level ? 'is-on' : undefined} />
                    ))}
                  </span>
                  <span className="cs-sr">{level} de 13</span>
                </>
              }
              valueLabel={`Volume da música: ${level} de 13`}
              lcd="O volume da rádio. ◀ ▶ muda."
              hintA={fmVolumeVerb(level)}
              fmControl
              onStep={(step) => {
                // a linha cala a casca (data-sfx): o som é daqui — o cursor quando muda, o erro nas pontas
                const changed = fmLevel(fmVolumeAfter(s.volume, step)) !== level;
                sfx.play(changed ? 'cursor' : 'error');
                if (changed) commands.volumeStep(step);
              }}
            />
          </ul>
        </div>

        <div className="fm-side">
          <h3 className="fm-head">FAIXAS</h3>
          <ol className="fm-tracks" data-cursor-cols="1">
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  className={row.current ? 'fm-track is-current' : 'fm-track'}
                  data-cursor=""
                  data-sfx=""
                  data-fm-control=""
                  data-hint-a={row.hintA}
                  data-lcd={`${row.title} · ${row.artist}`}
                  aria-current={row.current ? 'true' : undefined}
                  aria-label={`${row.title}, de ${row.artist}${row.time === '0:00' ? '' : `, ${row.time}`}${row.playing ? ', tocando' : ''}`}
                  onClick={once(() => (row.current ? commands.toggle() : commands.select(row.id)))}
                >
                  <span
                    className={row.playing ? 'fm-track-n is-note' : 'fm-track-n'}
                    aria-hidden="true"
                  >
                    {row.playing ? '♪' : row.number}
                  </span>
                  <span className="fm-track-name" aria-hidden="true">
                    <b>{row.title}</b>
                    <small>{row.artist}</small>
                  </span>
                  <span className="fm-track-time" aria-hidden="true">
                    {/* a faixa livre toca em repetição: sem duração conhecida, nada de 0:00 */}
                    {row.time === '0:00' ? '' : row.time}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="fm-credit" data-cursor-cols="1">
            <a
              href={PUBLIC_FM_TRACK.sourcePage}
              target="_blank"
              rel="noopener noreferrer"
              data-cursor=""
              data-fm-control=""
              data-hint-a="abrir"
            >
              Town Theme por cynicmusic (licença CC0)
              <span className="fm-credit-out" aria-hidden="true">
                ↗
              </span>
              <span className="cs-sr"> (abre em nova aba)</span>
            </a>
          </p>

          {s.recovery && s.library !== 'hosted' ? (
            <div id="beyond-fm-library-management" className="fm-recovery">
              <p className="fm-recovery-head">
                <span className="fm-recovery-plate">
                  <PlateText text="RECUPERAR MÚSICAS" />
                </span>
                <span className="fm-recovery-tag">
                  {privateLibrary ? '4 FAIXAS SALVAS' : 'MODO PRIVADO'}
                </span>
              </p>
              <p>
                {s.library === 'loading'
                  ? 'Verificando as músicas deste navegador…'
                  : s.library === 'importing'
                    ? 'Lendo e verificando as quatro músicas…'
                    : privateLibrary
                      ? s.storageWarning
                        ? 'As cinco faixas estão disponíveis nesta sessão, mas o navegador não salvou sua biblioteca. Não feche esta aba antes de resolver o armazenamento.'
                        : 'Biblioteca encontrada: as quatro músicas pessoais mais Town Theme estão disponíveis neste navegador.'
                      : 'Este navegador ainda só tem Town Theme. Escolha o ZIP de quatro músicas para restaurar a playlist de cinco faixas.'}
              </p>
              <p>
                O ZIP é lido aqui, sem enviar seus MP3 ao servidor. Outros navegadores e abas
                privadas não compartilham esta biblioteca.
              </p>
              <input
                ref={zipRef}
                type="file"
                hidden
                accept=".zip,.mp3,.m4a,audio/mpeg,audio/mp4,audio/x-m4a"
                multiple
                aria-label="Importar biblioteca pessoal"
                onChange={(event) => {
                  const files = [...(event.currentTarget.files ?? [])];
                  event.currentTarget.value = '';
                  commands.importFiles(files);
                }}
              />
              {/* VERIFICANDO: aria-disabled (o cursor não perde o lugar), o clique só dá o som de erro */}
              <button
                type="button"
                className="fm-recovery-key"
                data-cursor=""
                data-cursor-start=""
                data-fm-control=""
                data-hint-a="abrir"
                // o LCD lê esta frase (o texto da placa tem os acentos desenhados à parte)
                data-lcd={
                  busy
                    ? 'Verificando as músicas. Espere um pouco.'
                    : privateLibrary
                      ? 'Troque a biblioteca deste navegador por outro ZIP.'
                      : 'Escolha o ZIP com as quatro músicas.'
                }
                aria-disabled={busy ? 'true' : undefined}
                onClick={() => {
                  if (busy) {
                    sfx.play('error');
                    return;
                  }
                  zipRef.current?.click();
                }}
              >
                <PlateText
                  text={
                    s.library === 'importing'
                      ? 'VERIFICANDO…'
                      : privateLibrary
                        ? 'TROCAR BIBLIOTECA LOCAL'
                        : 'ESCOLHER ZIP · 4 MÚSICAS'
                  }
                />
              </button>
              {privateLibrary ? (
                <>
                  <input
                    ref={alolaRef}
                    type="file"
                    hidden
                    accept=".mp3,audio/mpeg"
                    aria-label="Escolher novo MP3 de Alola"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      event.currentTarget.value = '';
                      commands.replaceAlola(file);
                    }}
                  />
                  <button
                    type="button"
                    className="fm-recovery-key"
                    data-cursor=""
                    data-fm-control=""
                    data-hint-a="abrir"
                    data-lcd="Escolha um MP3 novo para a faixa de Alola."
                    aria-disabled={s.replacement === 'saving' ? 'true' : undefined}
                    onClick={() => {
                      if (s.replacement === 'saving') {
                        sfx.play('error');
                        return;
                      }
                      alolaRef.current?.click();
                    }}
                  >
                    {s.replacement === 'saving' ? 'SALVANDO…' : 'REPARAR FAIXA LOCAL'}
                  </button>
                </>
              ) : null}
              {s.replacementMessage ? <p className="fm-note">{s.replacementMessage}</p> : null}
              {s.storageWarning ? (
                <p className="fm-note is-error">
                  O armazenamento está indisponível; a biblioteca poderá precisar de nova
                  importação.
                </p>
              ) : null}
              {s.importError ? <p className="fm-note is-error">{s.importError}</p> : null}
            </div>
          ) : null}
          {s.recovery && s.library === 'hosted' ? (
            <p className="fm-note">
              Cinco músicas disponíveis no servidor. Não é necessário importar arquivos.
            </p>
          ) : null}
        </div>
      </div>

      <p className="cs-sr" role="status">
        {fmAnnouncement(s, { tuning: busy && tuning, online })}
      </p>
    </section>
  );
}

/** A tela FM dentro do MENU: lê a estação viva e manda os comandos para o controlador. */
export function MenuFm() {
  const snapshot = useFmSnapshot();
  return <FmScreen snapshot={snapshot} commands={fmStation.commands} />;
}

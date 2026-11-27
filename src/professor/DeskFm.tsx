import { fmStation, useFmSelect } from '../console/fm/fmStation';
import { BEYOND_FM_TRACKS, PUBLIC_FM_TRACK } from '../features/music/beyondFmLibrary';

const TRACKS = [...BEYOND_FM_TRACKS, PUBLIC_FM_TRACK];

/**
 * A rádio no cabeçalho da Central (decisão 1): só com uma faixa ativa. Lê dois pedaços primitivos da estação (o
 * título e se está tocando), nunca o retrato inteiro: o cabeçalho não redesenha a cada tique. Nada pisca.
 */
export function DeskFm() {
  const title = useFmSelect((s) => TRACKS.find((track) => track.id === s.activeId)?.title ?? null);
  const playing = useFmSelect((s) => s.playback === 'playing');
  if (title === null) return null;
  return (
    <div className="pd-fm">
      <span className="pd-fm-track">
        <span aria-hidden="true">♪ </span>
        {title}
      </span>
      <button
        type="button"
        className="pd-fm-toggle"
        data-fm-control=""
        aria-pressed={playing}
        onClick={() => fmStation.commands.toggle()}
      >
        {playing ? 'Pausar música' : 'Tocar música'}
      </button>
    </div>
  );
}

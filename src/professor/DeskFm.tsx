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
      {/* o nome inteiro à vista: quebra nas palavras no computador e ganha linha própria no celular (admin.css) */}
      <span className="pd-fm-track">
        <span aria-hidden="true">♪ </span>
        {title}
      </span>
      {/* só o ícone à vista (a mesma moldura de 44px do VOLTAR); o nome muda e é lido (estado só no nome) */}
      <button
        type="button"
        className="pd-fm-toggle"
        data-fm-control=""
        onClick={() => fmStation.commands.toggle()}
      >
        <span aria-hidden="true">{playing ? '❚❚' : '▶'}</span>
        <span className="pd-sr">{playing ? 'Pausar música' : 'Tocar música'}</span>
      </button>
    </div>
  );
}

import {
  type CSSProperties,
  createContext,
  type ReactNode,
  type SyntheticEvent,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
} from 'react';
import { SpeciesPokemonImage } from '../../../visual-assets/PokemonPreviewImage';
import { type Bounds, seatHeight, spriteFit } from './speciesView';
import { spriteBounds } from './spriteBounds';

/**
 * Sprite assentado numa caixa fixa (cartões da linha evolutiva): a caixa tem o tamanho que o CSS dá a
 * `.pdx-card-sprite.is-seated`; escala inteira até `max`, pé no fundo.
 */
export type ArtSeat = { max: number };

/** O que cada cartão diz ao grupo: a escala que caberia nele e a altura do recorte visível (px da imagem). */
type SeatReport = { scale: number; cropped: number | null };
type SeatGroupValue = { report: (id: string, seat: SeatReport) => void; scale: number | null };
const SeatGroupContext = createContext<SeatGroupValue | null>(null);
/** Se um sprite do grupo não responde (rede lenta), os outros aparecem assim mesmo. */
const GROUP_WAIT_MS = 1200;

/**
 * Os cartões de uma linha evolutiva usam a MESMA escala inteira (a maior que cabe em todos): o Bulbasaur nunca
 * aparece maior que o Venusaur (P5). Cada cartão diz a escala que caberia nele; o grupo usa a menor quando todos
 * (`expected`) responderam. A altura da arte da linha (`--evo-art-h`, Q5) é o maior recorte × essa escala (piso
 * de 48px): a caixa acompanha o sprite, sem 2/3 de branco. Quem usa dá uma `key` por linha (K2): outra espécie,
 * grupo novo, sem escalas da anterior.
 */
export function SeatGroup({ expected, children }: { expected: number; children: ReactNode }) {
  const [seats, setSeats] = useState<Record<string, SeatReport>>({});
  const [waited, setWaited] = useState(false);
  const report = useCallback(
    (id: string, seat: SeatReport) =>
      setSeats((current) => {
        const known = current[id];
        if (known && known.scale === seat.scale && known.cropped === seat.cropped) return current;
        return { ...current, [id]: seat };
      }),
    [],
  );
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), GROUP_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const values = Object.values(seats);
  const complete = values.length >= expected;
  const scale = (complete || waited) && values.length > 0 ? Math.min(...values.map((seat) => seat.scale)) : null;
  const cropped = values.flatMap((seat) => (seat.cropped === null ? [] : [seat.cropped]));
  const height = seatHeight(cropped, scale);
  const value = useMemo(() => ({ report, scale }), [report, scale]);
  return (
    <SeatGroupContext.Provider value={value}>
      <div
        className="pds-evo-seats"
        style={height === null ? undefined : ({ '--evo-art-h': `${height}px` } as CSSProperties)}
      >
        {children}
      </div>
    </SeatGroupContext.Provider>
  );
}

type Measured = { width: number; height: number; bounds: Bounds | null; own: number };

/**
 * Arte de cartão (índice e linha evolutiva, X3): só o sprite de pixel. Se ele falha, o cartão mostra o "?" de
 * reserva em vez de cair na arte oficial pesada (A7): o erro do sprite é pego na captura, antes de a imagem
 * trocar de fonte.
 *
 * Com `seat`, o sprite fica numa caixa fixa, em escala inteira medida pelo recorte visível e apoiado no fundo da
 * caixa (P5); até a medida chegar, fica escondido (sem pulo de tamanho).
 */
export function CardArt({
  dex,
  variant = 'regular',
  seat,
}: {
  dex: number;
  variant?: 'regular' | 'shiny';
  seat?: ArtSeat;
}) {
  const id = useId();
  const group = useContext(SeatGroupContext);
  const [failed, setFailed] = useState(false);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const report = group?.report;

  // No grupo, o cartão diz a escala que caberia nele e a altura do recorte; um sprite que falhou não segura os
  // outros (nem conta na altura).
  useEffect(() => {
    if (!report) return;
    if (failed) report(id, { scale: Number.POSITIVE_INFINITY, cropped: null });
    else if (measured)
      report(id, { scale: measured.own, cropped: measured.bounds?.height ?? measured.height });
  }, [report, id, failed, measured]);

  if (failed) return <span className="pokemon-asset-placeholder">?</span>;
  const onErrorCapture = (event: SyntheticEvent<HTMLElement>) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.dataset.assetRole === 'pixel') setFailed(true);
  };
  const onLoadCapture = (event: SyntheticEvent<HTMLElement>) => {
    const img = event.target;
    const box = event.currentTarget;
    if (!seat || !(img instanceof HTMLImageElement) || !img.naturalWidth) return;
    const { naturalWidth: width, naturalHeight: height } = img;
    const boxWidth = box.clientWidth;
    // a escala é medida na caixa padrão (--evo-box-h), não na altura já ajustada da linha (Q5)
    const fullHeight = Number.parseFloat(getComputedStyle(box).getPropertyValue('--evo-box-h'));
    const boxHeight = Number.isFinite(fullHeight) && fullHeight > 0 ? fullHeight : box.clientHeight;
    void spriteBounds(img.currentSrc || img.src).then((bounds) => {
      const own = spriteFit({ width, height, bounds, boxWidth, boxHeight, max: seat.max }).scale;
      setMeasured({ width, height, bounds, own });
    });
  };

  let style: CSSProperties | undefined;
  const scale = group ? group.scale : (measured?.own ?? null);
  if (seat && measured && scale !== null) {
    const used = Math.min(scale, measured.own);
    const box = measured.bounds ?? { left: 0, top: 0, width: measured.width, height: measured.height };
    const offsetX = measured.bounds ? Math.round((measured.width / 2 - (box.left + box.width / 2)) * used) : 0;
    const offsetY = measured.bounds ? Math.round((measured.height - (box.top + box.height)) * used) : 0;
    style = {
      width: measured.width * used,
      height: measured.height * used,
      translate: `calc(-50% + ${offsetX}px) ${offsetY}px`,
      visibility: 'visible',
    };
  }

  return (
    <span
      className={`pdx-card-sprite${seat ? ' is-seated' : ''}`}
      onErrorCapture={onErrorCapture}
      onLoadCapture={onLoadCapture}
    >
      <SpeciesPokemonImage
        dex={dex}
        assetRole="pixel"
        variant={variant}
        alt=""
        loading={seat ? 'eager' : 'lazy'}
        decoding="async"
        fallbackLabel="?"
        width={96}
        height={96}
        style={style}
      />
    </span>
  );
}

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
import { type Bounds, spriteFit } from './speciesView';
import { spriteBounds } from './spriteBounds';

/**
 * Sprite assentado numa caixa fixa (cartões da linha evolutiva): a caixa tem o tamanho que o CSS dá a
 * `.pdx-card-sprite.is-seated`; escala inteira até `max`, pé no fundo.
 */
export type ArtSeat = { max: number };

type SeatGroupValue = { report: (id: string, scale: number) => void; scale: number | null };
const SeatGroupContext = createContext<SeatGroupValue | null>(null);
/** Se um sprite do grupo não responde (rede lenta), os outros aparecem assim mesmo. */
const GROUP_WAIT_MS = 1200;

/**
 * Os cartões de uma linha evolutiva usam a MESMA escala inteira (a maior que cabe em todos): o Bulbasaur nunca
 * aparece maior que o Venusaur (P5). Cada cartão diz a escala que caberia nele; o grupo usa a menor quando todos
 * (`expected`) responderam.
 */
export function SeatGroup({ expected, children }: { expected: number; children: ReactNode }) {
  const [scales, setScales] = useState<Record<string, number>>({});
  const [waited, setWaited] = useState(false);
  const report = useCallback(
    (id: string, scale: number) =>
      setScales((current) => (current[id] === scale ? current : { ...current, [id]: scale })),
    [],
  );
  useEffect(() => {
    const timer = window.setTimeout(() => setWaited(true), GROUP_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, []);
  const values = Object.values(scales);
  const complete = values.length >= expected;
  const scale = (complete || waited) && values.length > 0 ? Math.min(...values) : null;
  const value = useMemo(() => ({ report, scale }), [report, scale]);
  return <SeatGroupContext.Provider value={value}>{children}</SeatGroupContext.Provider>;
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

  // No grupo, o cartão diz a escala que caberia nele; um sprite que falhou não segura os outros.
  useEffect(() => {
    if (!report) return;
    if (failed) report(id, Number.POSITIVE_INFINITY);
    else if (measured) report(id, measured.own);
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
    const boxHeight = box.clientHeight;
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
        style={style}
      />
    </span>
  );
}

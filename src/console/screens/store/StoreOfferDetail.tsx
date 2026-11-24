import { useId } from 'react';
import { type ChampionStoreProduct, formatBrl } from '../../../features/store/championStoreCatalog';
import { PlateText } from '../../PlateText';
import { DetailCard } from '../DetailCard';
import type { StoreArt, StoreOffer } from './storeOffers';
import { type AddState, STORE_COPY } from './storeView';

/**
 * Poké Ball de pixel da loja (8 × 8, 2px por pixel): a das ofertas sem arte (Poké Ball Personalizada, Kit do
 * Treinador, Master Ball). As cores vêm do CSS (store-screen.css), metade de cima no roxo da loja.
 */
export function StorePixelBall({ className }: { className?: string }) {
  return (
    <svg
      className={className ? `store-ball ${className}` : 'store-ball'}
      viewBox="0 0 8 8"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path className="store-ball-line" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z" />
      <path className="store-ball-top" d="M2 1h4v1h1v2H1V2h1z" />
      <path className="store-ball-bottom" d="M1 5h6v1H6v1H2V6H1z" />
      <path className="store-ball-line" d="M0 3h8v2H0z" />
      <path className="store-ball-button" d="M3 3h2v2H3z" />
    </svg>
  );
}

/**
 * A arte inteira da ficha: o sprite de pixel em escala inteira, a ilustração na moldura de cartão (o Gênesis animado
 * vira o quadro parado com movimento reduzido), ou a Poké Ball de pixel quando a oferta não tem arte.
 */
function OfferArt({ art }: { art: StoreArt | null }) {
  if (!art) return <StorePixelBall className="is-detail" />;
  if (art.pixel) {
    return (
      <img
        className="store-detail-art is-pixel"
        src={art.full}
        alt={art.alt}
        width={120}
        height={120}
        decoding="async"
      />
    );
  }
  return (
    <picture className="store-detail-picture">
      {art.still ? <source srcSet={art.still} media="(prefers-reduced-motion: reduce)" /> : null}
      <img
        className="store-detail-art"
        src={art.full}
        alt={art.alt}
        decoding="async"
        loading="lazy"
      />
    </picture>
  );
}

/** O Gênesis junta as partes num item só ("Nome • Aparência • …"): na ficha, uma por linha. */
function includedLines(bullets: readonly string[]): string[] {
  return bullets.flatMap((bullet) => bullet.split(' • '));
}

/**
 * A ficha de uma Gamepass (protótipo SCREENS.detail, kind 'pass'), sobre o cartão de detalhe no tom da loja: a
 * categoria, a arte inteira, o nome, os fatos e, no miolo, a descrição em texto de leitura (sem páginas), o que
 * inclui, as variantes para escolher e as ações. A fala única do Rotom é a nota do carrinho de hoje. As regras
 * (o estado do botão, a trava de um toque) moram na página: aqui só o desenho.
 */
export function StoreOfferDetail({
  offer,
  product,
  title,
  facts,
  variant,
  addState,
  lcd,
  onVariant,
  onAdd,
  onCart,
}: {
  offer: StoreOffer;
  product: ChampionStoreProduct;
  title: string;
  facts: readonly { term: string; value: string }[];
  variant: string | undefined;
  addState: AddState;
  lcd: { title: string; text: string };
  onVariant(code: string): void;
  onAdd(): void;
  onCart(): void;
}) {
  const noteId = useId();
  const lines = offer.bullets ? includedLines(offer.bullets) : [];
  const variants = product.variants ?? [];
  const descriptions = new Map(
    (offer.variants ?? []).map((entry) => [entry.code, entry.description]),
  );
  const addName = `${addState.label}${addState.count === null ? '' : `, ${addState.count} no carrinho`}`;
  return (
    <DetailCard
      tone="store"
      lcd={lcd}
      category={offer.category}
      art={<OfferArt art={offer.art} />}
      name={title}
      facts={facts}
      lines={[STORE_COPY.checkoutNote]}
    >
      <div className="store-detail-text">
        {offer.paragraphs.map((paragraph, index) => (
          <p
            // biome-ignore lint/suspicious/noArrayIndexKey: o texto fixo da oferta, a ordem não muda
            key={`${offer.code}-p${index}`}
            className="store-read"
            tabIndex={-1}
            data-cursor=""
            data-lcd-title={lcd.title}
            data-lcd={lcd.text}
          >
            {paragraph}
          </p>
        ))}
      </div>
      {lines.length > 0 ? (
        <section className="store-detail-block" aria-label="Inclui">
          <h3 className="store-plate">
            <PlateText text="INCLUI" />
          </h3>
          <ul
            className="store-includes store-read"
            tabIndex={-1}
            data-cursor=""
            data-lcd-title="INCLUI"
            data-lcd={`O que vem com ${product.title}.`}
          >
            {lines.map((line, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: o texto fixo da oferta, a ordem não muda
              <li key={`${offer.code}-i${index}`}>{line}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {variants.length > 0 ? (
        <section className="store-detail-block" aria-label="Escolha">
          <h3 className="store-plate">
            <PlateText text="ESCOLHA" />
          </h3>
          <div className="store-variants" data-cursor-cols="1">
            {variants.map((entry) => (
              <button
                key={entry.code}
                type="button"
                className="store-variant"
                data-cursor=""
                data-lcd-title={entry.label}
                data-lcd={`${formatBrl(entry.unitPriceCents)} · A escolhe.`}
                aria-pressed={entry.code === variant}
                onClick={() => onVariant(entry.code)}
              >
                <span className="store-variant-head">
                  <b className="store-variant-name">{entry.label}</b>
                  <span className="store-variant-price">{formatBrl(entry.unitPriceCents)}</span>
                </span>
                {descriptions.get(entry.code) ? (
                  <span className="store-variant-text">{descriptions.get(entry.code)}</span>
                ) : null}
              </button>
            ))}
          </div>
        </section>
      ) : null}
      <div className="store-actions" data-cursor-cols="1">
        <button
          type="button"
          className={`store-add${addState.disabled ? ' is-off' : ''}`}
          data-cursor=""
          data-sfx=""
          data-lcd-title={lcd.title}
          data-lcd={
            addState.disabled
              ? (addState.note ?? 'Já está no carrinho.')
              : 'Põe no carrinho, sem cobrar.'
          }
          aria-disabled={addState.disabled ? 'true' : undefined}
          aria-label={addName}
          aria-describedby={addState.note ? noteId : undefined}
          onClick={onAdd}
        >
          <span className="store-add-label">
            <PlateText text={addState.label} />
          </span>
          {addState.count === null ? null : (
            <b className="store-add-count" aria-hidden="true">
              {addState.count}
            </b>
          )}
        </button>
        {addState.note ? (
          <p id={noteId} className="store-add-note">
            {addState.note}
          </p>
        ) : null}
        <button
          type="button"
          className="store-to-cart"
          data-cursor=""
          data-lcd-title="CARRINHO"
          data-lcd="Confere o pedido no carrinho."
          onClick={onCart}
        >
          VER CARRINHO
        </button>
      </div>
    </DetailCard>
  );
}

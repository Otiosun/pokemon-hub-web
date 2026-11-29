import { useId } from 'react';
import { type ChampionStoreProduct, formatBrl } from '../../../features/store/championStoreCatalog';
import { PlateText } from '../../PlateText';
import { sentenceCase } from '../../text';
import { DetailCard } from '../DetailCard';
import type { StoreArt, StoreOffer } from './storeOffers';
import { type AddState, addButtonText, STORE_COPY } from './storeView';

/**
 * A Poké Ball de pixel da loja (12 × 12, com brilho, sombra e uma fileira de sombra de chão embaixo: viewBox 12 × 13):
 * a única bola da loja — as ofertas sem arte (Poké Ball Personalizada, Kit do Treinador, Master Ball) e o carrinho
 * vazio. Tampa vermelha; as cores e a escala inteira vêm do CSS (store-screen.css).
 */
export function StorePixelBall() {
  return (
    <svg
      className="store-ball"
      viewBox="0 0 12 13"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path className="store-ball-floor" d="M2 12h8v1H2z" />
      <path
        className="store-ball-line"
        d="M4 0h4v1H4zM2 1h2v1H2zM8 1h2v1H8zM1 2h1v2H1zM10 2h1v2H10zM0 4h1v1H0zM4 4h4v1H4zM11 4h1v1H11zM0 5h5v2H0zM7 5h5v2H7zM0 7h1v1H0zM4 7h4v1H4zM11 7h1v1H11zM1 8h1v2H1zM10 8h1v2H10zM2 10h2v1H2zM8 10h2v1H8zM4 11h4v1H4z"
      />
      <path
        className="store-ball-top"
        d="M4 1h4v1H4zM2 2h2v1H2zM6 2h4v1H6zM2 3h1v1H2zM4 3h6v1H4zM1 4h3v1H1zM8 4h3v1H8z"
      />
      <path className="store-ball-shine" d="M4 2h2v1H4zM3 3h1v1H3z" />
      <path
        className="store-ball-bottom"
        d="M5 5h2v2H5zM1 7h3v1H1zM8 7h3v1H8zM2 8h8v1H2zM2 9h6v1H2z"
      />
      <path className="store-ball-shade" d="M8 9h2v1H8zM4 10h4v1H4z" />
    </svg>
  );
}

/**
 * A bola no ladrilho da noite (a ficha sem arte e o carrinho vazio); na grade o ladrilho é a própria moldura. Na ficha
 * sem arte a bola fica num chão de pontos 2 × 2 neon, uma elipse em degraus 1,5 × a largura da bola (o palco do pc não
 * lê como vitrine apagada; o CSS só o mostra no pc).
 */
export function StoreBallTile({ size }: { size: 'detail' | 'state' }) {
  const floorId = useId();
  return (
    <span className={`store-ball-tile is-${size}`}>
      <StorePixelBall />
      {size === 'detail' ? (
        <svg
          className="store-stage-floor"
          viewBox="0 0 72 5"
          aria-hidden="true"
          focusable="false"
          shapeRendering="crispEdges"
        >
          <defs>
            <pattern id={floorId} width="2" height="2" patternUnits="userSpaceOnUse">
              <rect width="1" height="1" />
              <rect x="1" y="1" width="1" height="1" />
            </pattern>
          </defs>
          <path
            fill={`url(#${floorId})`}
            d="M12 0h48v1h6v1h6v1h-6v1h-6v1H12V4H6V3H0V2h6V1h6z"
          />
        </svg>
      ) : null}
    </span>
  );
}

/**
 * A arte inteira da ficha, carregada já (é o alto da ficha) e com a largura e a altura reais (nada pula quando ela
 * chega): o sprite de pixel em escala inteira, a ilustração na moldura de cartão (o Gênesis animado vira o quadro
 * parado com movimento reduzido; a Terastalização mostra só o alto), ou a Poké Ball de pixel quando não há arte.
 * A arte é decorativa (`alt=""`): o nome da ficha já diz o que ela é (T6; o alt não fala "animada" do quadro parado).
 */
function OfferArt({ art }: { art: StoreArt | null }) {
  if (!art) return <StoreBallTile size="detail" />;
  if (art.pixel) {
    return (
      <img
        className="store-detail-art is-pixel"
        src={art.full}
        alt=""
        width={art.width}
        height={art.height}
        decoding="async"
        fetchPriority="high"
      />
    );
  }
  return (
    <picture className="store-detail-picture">
      {art.still ? (
        <source
          srcSet={art.still}
          media="(prefers-reduced-motion: reduce)"
          width={art.width}
          height={art.height}
        />
      ) : null}
      <img
        className={`store-detail-art${art.crop === 'top' ? ' is-crop-top' : ''}`}
        src={art.full}
        alt=""
        width={art.width}
        height={art.height}
        decoding="async"
        fetchPriority="high"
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
  bump,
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
  /** Quantas vezes ADICIONAR somou nesta ficha: a plaquinha do número pisca a cada uma (0 = parada). */
  bump: number;
  onVariant(code: string): void;
  onAdd(): void;
  onCart(): void;
}) {
  const noteId = useId();
  const choiceId = useId();
  const listTitle = offer.bulletsTitle ?? 'INCLUI';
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
      art={
        // o palco: no celular é o próprio quadro da arte (display: contents); no computador, o cartão roxo que centra
        // na primeira tela da coluna e fica preso ao rolar o texto longo (store-screen.css, T5)
        <span className="store-stage">
          <OfferArt art={offer.art} />
        </span>
      }
      name={title}
      facts={facts}
      lines={[STORE_COPY.checkoutNote]}
      // a região única da página diz a ficha; a nota do Rotom fica como descrição da caixa dele (sem leitura dupla)
      announce={false}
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
        <section className="store-detail-block" aria-label={sentenceCase(listTitle)}>
          <h3 className="store-plate">
            <PlateText text={listTitle} />
          </h3>
          {/* cada linha é um item de leitura (C3): a lista longa (o Gênesis) nunca vira um item mais alto que a tela */}
          <ul className="store-includes" data-cursor-cols="1">
            {lines.map((line, index) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: o texto fixo da oferta, a ordem não muda
                key={`${offer.code}-i${index}`}
                className="store-read"
                tabIndex={-1}
                data-cursor=""
                data-lcd-title={listTitle}
                data-lcd={`O que vem com ${product.title}.`}
              >
                {line}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {variants.length > 0 ? (
        <section className="store-detail-block">
          <h3 className="store-plate" id={choiceId}>
            <PlateText text="ESCOLHA" />
          </h3>
          {/* uma escolha só entre as variantes: o leitor ouve "botão de opção, marcado" */}
          <div
            className="store-variants"
            role="radiogroup"
            aria-labelledby={choiceId}
            data-cursor-cols="1"
          >
            {variants.map((entry) => (
              // biome-ignore lint/a11y/useSemanticElements: o cartão inteiro é o item do cursor do console (botão com data-cursor, A marca); um <input type="radio"> não leva a descrição nem a moldura
              <button
                key={entry.code}
                type="button"
                role="radio"
                className="store-variant"
                data-cursor=""
                data-hint-a="marcar"
                data-lcd-title={entry.label}
                data-lcd={`${formatBrl(entry.unitPriceCents)} · A marca esta opção.`}
                aria-checked={entry.code === variant}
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
          data-hint-a={addState.disabled ? '' : 'adicionar'}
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
            <PlateText text={addButtonText(addState)} />
          </span>
          {addState.count === null ? null : (
            // a cada ADICIONAR a plaquinha nasce de novo e pisca 2 degraus (parada no movimento reduzido)
            <b
              key={bump}
              className={`store-add-count${bump > 0 ? ' is-bump' : ''}`}
              aria-hidden="true"
            >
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
          data-hint-a="ver carrinho"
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

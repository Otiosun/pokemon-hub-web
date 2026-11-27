import { type CSSProperties, type ReactNode, useState } from 'react';
import { PlateText } from '../../PlateText';
import { sentenceCase } from '../store/storeView';
import { SYSTEMS_LABELS, type SystemsArt, type SystemsPageBlock } from './systemsContent';
import { pageCard, xpRows } from './systemsView';

/**
 * O tamanho de verdade de cada arte de `public/systems-doc/` (o quadro parado tem o mesmo tamanho do GIF): a página
 * não pula quando a arte chega.
 */
const ART_SIZES: Readonly<Record<string, readonly [number, number]>> = {
  '00-beyond-intro': [736, 736],
  '01-crie-seu-treinador': [500, 375],
  '10-profissao-criador': [736, 414],
  '11-profissao-pesquisador': [640, 360],
  '12-profissao-explorador': [735, 513],
  '13-profissao-ranger': [576, 288],
  '14-profissao-pescador': [736, 499],
  '15-profissao-artesao': [280, 210],
  '16-profissao-coordenador': [563, 347],
  '17-profissoes-transicao': [736, 552],
  '18-profissoes-premium': [736, 736],
  '19-profissao-fotografo': [735, 413],
  '20-profissao-campeao': [706, 900],
  '21-profissao-colecionador-tcg': [736, 488],
  '30-progressao-abertura': [393, 498],
  '32-progressao-treinador': [500, 380],
  '33-progressao-nivel': [736, 414],
  '34-progressao-insignias': [500, 375],
  '35-progressao-pokemon': [500, 510],
  '36-progressao-evolucao': [500, 500],
  '37-progressao-xp': [1920, 1080],
  '40-treinamentos-abertura': [540, 304],
  '41-treinamentos-intro': [480, 320],
  '42-treinamentos-tipos': [540, 300],
  '43-treino-combate-movimentos': [500, 226],
  '44-treino-resistencia': [300, 268],
  '45-treino-velocidade': [500, 426],
};

/** O tamanho da arte pelo nome do arquivo (o que faltar fica 16:9, só para reservar o lugar). */
export function artSize(src: string): readonly [number, number] {
  const name = src.replace(/^.*\//, '').replace(/\.[a-z]+$/, '');
  return ART_SIZES[name] ?? [640, 360];
}

/** A marca de pixel dos Sistemas (8 × 8, 4px por pixel): uma folha de guia com o canto dobrado e duas linhas. */
export function SystemsMark() {
  return (
    <svg
      className="sys-mark"
      viewBox="0 0 8 8"
      width="32"
      height="32"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path className="sys-mark-line" d="M1 0h5v1h1v1h1v6H1z" />
      <path className="sys-mark-page" d="M2 1h3v2h2v4H2z" />
      <path className="sys-mark-fold" d="M5 1h1v1h1v1H5z" />
      <path className="sys-mark-ink" d="M3 3h2v1H3zM3 5h3v1H3z" />
    </svg>
  );
}

/** A miniatura de um cartão (88 × 88 em webp, desenhada em 64px ou 88px), ou a marca de pixel sem arte. */
export function SystemsThumb({
  art,
  size,
  loading,
}: {
  art: SystemsArt | null;
  size: 64 | 88;
  loading?: 'lazy';
}) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={`sys-thumb is-${size}`} aria-hidden="true">
      {art && !broken ? (
        <img
          src={art.thumb}
          alt=""
          width={88}
          height={88}
          decoding="async"
          {...(loading ? { loading } : {})}
          onError={() => setBroken(true)}
        />
      ) : (
        <SystemsMark />
      )}
    </span>
  );
}

/**
 * A arte da página na moldura de cartão: o GIF só carrega com a página aberta e, em movimento reduzido, o navegador
 * escolhe o quadro parado (o GIF nem é pedido). Se a arte falhar, a marca de pixel fica no lugar (nada some).
 */
export function SystemsArtFrame({ art, side }: { art: SystemsArt; side: 'left' | 'right' }) {
  const [broken, setBroken] = useState(false);
  const [width, height] = artSize(art.src);
  if (broken) {
    return (
      <figure className={`sys-frame is-${side} is-mark`}>
        <SystemsMark />
      </figure>
    );
  }
  return (
    <figure
      className={`sys-frame is-${side}`}
      // a proporção da arte: no pc a moldura nunca passa de uma altura fixa (a arte alta fica mais estreita)
      style={{ '--sys-ar': (width / height).toFixed(3) } as CSSProperties}
    >
      <picture>
        {art.still ? (
          <source
            srcSet={art.still}
            media="(prefers-reduced-motion: reduce)"
            width={width}
            height={height}
          />
        ) : null}
        <img
          src={art.src}
          alt={art.alt}
          width={width}
          height={height}
          decoding="async"
          loading="lazy"
          onError={() => setBroken(true)}
        />
      </picture>
    </figure>
  );
}

/** Na Evolução, o termo antes dos dois pontos ("Treinador:", "Pokémon:") continua em negrito, como hoje. */
function paragraphText(text: string): ReactNode {
  const match = /^(Treinador|Pokémon):\s(.*)$/.exec(text);
  if (!match) return text;
  return (
    <>
      <b>{match[1]}:</b> {match[2]}
    </>
  );
}

type ReadProps = {
  className?: string;
  lcd: { title: string; text: string };
  turn: boolean;
};

/** Os atributos de um item de leitura: o cursor para nele e, numa página, ◀ ▶ viram a página. */
function readAttrs({ lcd, turn }: ReadProps) {
  return {
    tabIndex: -1,
    'data-cursor': '',
    'data-lcd-title': lcd.title,
    'data-lcd': lcd.text,
    ...(turn ? { 'data-cursor-adjust': 'x' } : {}),
  };
}

/**
 * O corpo de um bloco de leitura: a placa, o título, a arte, os fatos, os parágrafos, os marcadores, o recado em
 * caixa e a tabela de XP. Cada pedaço é um item do cursor (leitura em ordem); o desenho rola na altura natural.
 */
export function SystemsBlock({
  page,
  lcd,
  turn,
  side = 'left',
}: {
  page: SystemsPageBlock;
  lcd: { title: string; text: string };
  /** ◀ ▶ viram a página (`data-cursor-adjust`): só nas páginas de um guia. */
  turn: boolean;
  side?: 'left' | 'right';
}) {
  const attrs = readAttrs({ lcd, turn });
  return (
    <div className={`sys-block is-${side}${page.art ? ' has-art' : ''}`}>
      {page.art ? (
        <SystemsArtFrame art={page.art} side={side} />
      ) : page.xp ? null : (
        <figure className={`sys-frame is-${side} is-mark`} aria-hidden="true">
          <SystemsMark />
        </figure>
      )}
      <header className="sys-head sys-read" {...attrs}>
        <small className="sys-plate">
          <PlateText text={page.plate} />
        </small>
        <h2 className="sys-title">{page.title}</h2>
      </header>
      {page.facts?.length ? (
        <dl className="sys-facts sys-read" {...attrs}>
          {page.facts.map((fact) => (
            <div key={fact.term} className="sys-fact">
              <dt>{sentenceCase(fact.term)}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {page.paragraphs.map((text) => (
        <p key={text} className="sys-text sys-read" {...attrs}>
          {paragraphText(text)}
        </p>
      ))}
      {page.bullets?.length ? (
        <ul className="sys-bullets">
          {page.bullets.map((text) => (
            <li key={text} className="sys-read" {...attrs}>
              {text}
            </li>
          ))}
        </ul>
      ) : null}
      {page.callout ? (
        <p className="sys-callout sys-read" {...attrs}>
          {page.callout}
        </p>
      ) : null}
      {page.xp ? (
        <dl className="sys-xp" aria-label={SYSTEMS_LABELS.xpTable}>
          {xpRows(page.xp).map((row) => (
            <div key={row.label} className="sys-xp-row sys-read" {...attrs}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/**
 * Uma página de um guia (DA §10.5): o bloco de leitura e, no fim do fluxo (nada preso no pé), ◀ ANTERIOR · 1/12 ·
 * PRÓXIMA ▶ — só os vizinhos que existem (não dá a volta). ← → e o ◀ ▶ do direcional também viram a página: os itens
 * de leitura têm `data-cursor-adjust` e a tela (a seção) ouve as setas.
 */
export function SystemsReading({
  page,
  counter,
  prev,
  next,
  onFlip,
}: {
  page: SystemsPageBlock;
  counter: string;
  prev: string | null;
  next: string | null;
  onFlip(id: string): void;
}) {
  const { lcd } = pageCard(page);
  return (
    <article className="sys-sub sys-page" aria-label={page.title}>
      <div className="sys-flow" data-cursor-cols="reading">
        <SystemsBlock page={page} lcd={lcd} turn />
      </div>
      <nav className="sys-turn" aria-label="Páginas do guia" data-cursor-cols="2">
        {prev ? (
          <button
            type="button"
            className="sys-turn-btn is-prev"
            data-cursor=""
            data-sfx=""
            data-hint-a="virar"
            data-lcd-title={lcd.title}
            data-lcd="Página anterior do guia."
            onClick={() => onFlip(prev)}
          >
            <span aria-hidden="true">◀</span> ANTERIOR
          </button>
        ) : (
          <span className="sys-turn-gap" aria-hidden="true" />
        )}
        <span className="sys-turn-count">{counter}</span>
        {next ? (
          <button
            type="button"
            className="sys-turn-btn is-next"
            data-cursor=""
            data-sfx=""
            data-hint-a="virar"
            data-lcd-title={lcd.title}
            data-lcd="Próxima página do guia."
            onClick={() => onFlip(next)}
          >
            PRÓXIMA <span aria-hidden="true">▶</span>
          </button>
        ) : (
          <span className="sys-turn-gap" aria-hidden="true" />
        )}
      </nav>
    </article>
  );
}

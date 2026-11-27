import { type CSSProperties, type ReactNode, useState } from 'react';
import { PlateText } from '../../PlateText';
import { readingTitle } from '../../textCase';
import { SYSTEMS_LABELS, type SystemsArt, type SystemsPageBlock } from './systemsContent';
import { pageCard, pageIcon, type SystemsIcon, xpRows } from './systemsView';

/**
 * O tamanho de verdade de cada arte de `public/systems-doc/` (o quadro parado tem o mesmo tamanho do GIF): a página
 * não pula quando a arte chega.
 */
export const ART_SIZES: Readonly<Record<string, readonly [number, number]>> = {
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

/**
 * O tamanho da arte pelo nome do arquivo. Um teste exige toda arte dos Sistemas em ART_SIZES (C43); o 16:9 só reserva
 * o lugar se um dia faltar.
 */
export function artSize(src: string): readonly [number, number] {
  const name = src.replace(/^.*\//, '').replace(/\.[a-z]+$/, '');
  return ART_SIZES[name] ?? [640, 360];
}

/**
 * Os ícones de pixel dos Sistemas (8 × 8, desenhados aqui, sem baixar nada): a folha de guia (o padrão) e um próprio
 * para cada página sem arte — o disco de técnica, o coração do vínculo, a seta do movimento, a estrela do especial
 * e a tabela. Cores só por token (systems-screen.css).
 */
const ICON_PATHS: Readonly<Record<SystemsIcon, readonly (readonly [string, string])[]>> = {
  doc: [
    ['line', 'M1 0h5v1h1v1h1v6H1z'],
    ['page', 'M2 1h3v2h2v4H2z'],
    ['fold', 'M5 1h1v1h1v1H5z'],
    ['ink', 'M3 3h2v1H3zM3 5h3v1H3z'],
  ],
  movimentos: [
    ['line', 'M0 1h3v1H0zM0 6h3v1H0z'],
    ['red', 'M0 3h5v2H0zM5 1h1v6H5zM6 2h1v4H6zM7 3h1v2H7z'],
  ],
  tecnica: [
    ['line', 'M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z'],
    ['teal', 'M2 1h4v1h1v4H6v1H2V6H1V2h1z'],
    ['page', 'M3 3h2v2H3zM2 2h1v1H2z'],
  ],
  vinculo: [
    ['red', 'M1 1h2v1h2V1h2v1h1v2H7v1H6v1H5v1H3V6H2V5H1V4H0V2h1z'],
    ['page', 'M1 2h1v1H1z'],
  ],
  especial: [
    ['gold', 'M3 0h1v2h1v1h2v1H5v1H4v2H3V5H2V4H0V3h2V2h1z'],
    ['yellow', 'M3 3h1v1H3zM6 0h1v1H6zM1 6h1v1H1z'],
  ],
  tabela: [
    ['line', 'M0 1h8v7H0z'],
    ['page', 'M1 2h6v5H1z'],
    ['teal', 'M1 2h6v1H1z'],
    ['line', 'M4 3h1v4H4zM1 5h6v1H1z'],
  ],
};

/** Um ícone de pixel dos Sistemas (a folha de guia quando a página não tem um próprio). */
export function SystemsMark({ icon = 'doc' }: { icon?: SystemsIcon }) {
  return (
    <svg
      className={`sys-mark is-${icon}`}
      viewBox="0 0 8 8"
      width="32"
      height="32"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      {ICON_PATHS[icon].map(([tone, d]) => (
        <path key={`${tone}-${d}`} className={`sys-mark-${tone}`} d={d} />
      ))}
    </svg>
  );
}

/** A miniatura de um cartão (88 × 88 em webp, desenhada em 64px ou 88px), ou o ícone de pixel sem arte. */
export function SystemsThumb({
  art,
  size,
  icon = 'doc',
  loading,
}: {
  art: SystemsArt | null;
  size: 64 | 88;
  icon?: SystemsIcon;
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
        <SystemsMark icon={icon} />
      )}
    </span>
  );
}

/**
 * A pausa das artes animadas vale para a visita inteira (quem pausou uma não quer as outras se mexendo): guardada
 * aqui, fora da tela, e lida por cada moldura ao montar.
 */
let artsPaused = false;

/**
 * A arte da página na moldura de cartão: a versão leve (WebP animado) ou o GIF só carrega com a página aberta e, em
 * movimento reduzido, o navegador escolhe o quadro parado (o GIF nem é pedido). Arte animada tem a tecla ❚❚/▶ no
 * canto, que troca para o quadro parado (WCAG 2.2.2). Se a arte falhar, a faixa com o ícone fica no lugar.
 */
export function SystemsArtFrame({
  art,
  side,
  lazy = false,
  turn = false,
  lcd,
}: {
  art: SystemsArt;
  side: 'left' | 'right';
  /** Só a arte que não está na primeira tela (o 2º bloco) espera a rolagem. */
  lazy?: boolean;
  /** ◀ ▶ viram a página também com o cursor na tecla de pausa. */
  turn?: boolean;
  lcd: { title: string; text: string };
}) {
  const [broken, setBroken] = useState(false);
  const [paused, setPaused] = useState(artsPaused);
  const [width, height] = artSize(art.src);
  if (broken) {
    return (
      <figure className={`sys-frame is-${side} is-mark`}>
        <SystemsMark />
      </figure>
    );
  }
  const still = art.still;
  const img = (src: string) => (
    <img
      src={src}
      alt={art.alt}
      width={width}
      height={height}
      decoding="async"
      {...(lazy ? { loading: 'lazy' as const } : {})}
      onError={() => setBroken(true)}
    />
  );
  return (
    <figure
      className={`sys-frame is-${side}${still ? ' is-animated' : ''}`}
      // a proporção da arte: no pc a moldura nunca passa de uma altura fixa (a arte alta fica mais estreita)
      style={{ '--sys-ar': (width / height).toFixed(3) } as CSSProperties}
    >
      {still && paused ? (
        img(still)
      ) : (
        <picture>
          {still ? (
            <source
              srcSet={still}
              media="(prefers-reduced-motion: reduce)"
              width={width}
              height={height}
            />
          ) : null}
          {art.anim ? (
            <source srcSet={art.anim} type="image/webp" width={width} height={height} />
          ) : null}
          {img(art.src)}
        </picture>
      )}
      {still ? (
        <button
          type="button"
          className="sys-anim-key"
          data-cursor=""
          data-hint-a={paused ? 'animar' : 'pausar'}
          data-lcd-title={lcd.title}
          data-lcd={paused ? 'A arte está parada. A anima de novo.' : 'A arte se mexe. A pausa.'}
          {...(turn ? { 'data-cursor-adjust': 'x' } : {})}
          aria-label="Pausar animação"
          aria-pressed={paused}
          onClick={() => {
            artsPaused = !paused;
            setPaused(!paused);
          }}
        >
          <i
            className={paused ? 'sys-anim-ico is-play' : 'sys-anim-ico is-pause'}
            aria-hidden="true"
          />
        </button>
      ) : null}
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
  // sem arte: nada de moldura vazia; o ícone de pixel da página vai num selo ao lado do título
  const badge = !page.art;
  return (
    <div className={`sys-block is-${side}${page.art ? ' has-art' : ''}`}>
      {page.art ? (
        <SystemsArtFrame art={page.art} side={side} lazy={side === 'right'} turn={turn} lcd={lcd} />
      ) : null}
      <header className={badge ? 'sys-head sys-read has-badge' : 'sys-head sys-read'} {...attrs}>
        {badge ? (
          <span className="sys-badge" aria-hidden="true">
            <SystemsMark icon={pageIcon(page)} />
          </span>
        ) : null}
        <div className="sys-head-text">
          <small className="sys-plate">
            <PlateText text={page.plate} />
          </small>
          <h2 className="sys-title">{readingTitle(page.title)}</h2>
        </div>
      </header>
      {page.facts?.length ? (
        <dl className="sys-facts sys-read" {...attrs}>
          {page.facts.map((fact) => (
            <div key={fact.term} className="sys-fact">
              <dt>{readingTitle(fact.term)}</dt>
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
 * de leitura e os dois botões têm `data-cursor-adjust` e a tela (a seção) ouve as setas.
 */
export function SystemsReading({
  page,
  counter,
  position,
  prev,
  next,
  onFlip,
}: {
  page: SystemsPageBlock;
  counter: string;
  /** Onde a página está no guia: sem fato, a 2ª linha do LCD diz "Página N de M". */
  position: { index: number; total: number };
  prev: string | null;
  next: string | null;
  onFlip(id: string): void;
}) {
  const { lcd } = pageCard(page, position);
  return (
    <article className="sys-sub sys-page" aria-label={readingTitle(page.title)}>
      <div className="sys-flow" data-cursor-cols="reading">
        <SystemsBlock page={page} lcd={lcd} turn />
      </div>
      {/* a barra: 1fr · contador · 1fr (o contador sempre no meio, um vão no lugar do botão que não existe); na
          tela estreita só ◀ / ▶ (a palavra fica escondida, o nome acessível diz tudo) */}
      <nav className="sys-turn" aria-label="Páginas do guia" data-cursor-cols="2">
        {prev ? (
          <button
            type="button"
            className="sys-turn-btn is-prev"
            data-cursor=""
            data-cursor-adjust="x"
            data-sfx=""
            data-hint-a="virar"
            data-lcd-title={lcd.title}
            data-lcd="Página anterior do guia."
            aria-label="Página anterior"
            onClick={() => onFlip(prev)}
          >
            <span className="sys-turn-arrow" aria-hidden="true">
              ◀
            </span>
            <span className="sys-turn-word" aria-hidden="true">
              <PlateText text="ANTERIOR" />
            </span>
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
            data-cursor-adjust="x"
            data-sfx=""
            data-hint-a="virar"
            data-lcd-title={lcd.title}
            data-lcd="Próxima página do guia."
            aria-label="Próxima página"
            onClick={() => onFlip(next)}
          >
            <span className="sys-turn-word" aria-hidden="true">
              <PlateText text="PRÓXIMA" />
            </span>
            <span className="sys-turn-arrow" aria-hidden="true">
              ▶
            </span>
          </button>
        ) : (
          <span className="sys-turn-gap" aria-hidden="true" />
        )}
      </nav>
    </article>
  );
}

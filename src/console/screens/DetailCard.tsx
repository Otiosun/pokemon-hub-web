import type { ReactNode } from 'react';
import { PlateText } from '../PlateText';
import { plateFont } from '../plateFont';
import { RotomDialog } from '../RotomDialog';
import './stage4-shared.css';

/**
 * O `.dt` do protótipo: cartão de detalhe com a categoria, a arte numa caixa, o nome, a pílula de estado, a lista de
 * fatos e a caixa do Rotom. Os fatos são um `<dl>` todo em DotGothic 15px (F5).
 */
export function DetailCard({
  category,
  art,
  name,
  pill,
  facts,
  lines,
  lcd,
  genericArt = false,
  tone,
  children,
  announce = true,
}: {
  category: string;
  art: ReactNode;
  /** A arte é a genérica (o saquinho, o ovo): mesma escala nas duas e, no pc, o palco na altura do texto (r3). */
  genericArt?: boolean;
  name: string;
  pill?: { label: string; tone: 'on' | 'off' | 'error' };
  facts: readonly { term: string; value: string }[];
  lines: readonly string[];
  /** O LCD com o cursor na fala: o nome do item/benefício aberto e o resumo dele. */
  lcd?: { title: string; text: string };
  /** O tom da Champion Store (o cartão escuro neon, store-screen.css); sem ele, o cartão branco de sempre. */
  tone?: 'store';
  /** O miolo da ficha (a descrição, as escolhas, as ações), desenhado entre os fatos e a fala do Rotom. */
  children?: ReactNode;
  /** A fala do Rotom vai à região viva dela; `false` quando a página já diz a ficha na região única (G16). */
  announce?: boolean;
}) {
  // Press Start só em placa curta MAIÚSCULA (o acento desenhado, G6); com minúsculas, a categoria é texto em DotGothic
  const categoryIsText = plateFont(category) === 'game';
  return (
    <article className={tone === 'store' ? 'dt is-store' : 'dt'} aria-label={name}>
      <p className={`dt-category${categoryIsText ? ' is-game' : ''}`}>
        {categoryIsText ? category : <PlateText text={category} />}
      </p>
      <div className={`dt-art${genericArt ? ' is-generic' : ''}`}>{art}</div>
      <h2 className="dt-name">{name}</h2>
      {pill ? (
        <span className={`dt-pill is-${pill.tone}`}>
          <PlateText text={pill.label} />
        </span>
      ) : null}
      <dl className="dt-facts">
        {facts.map((fact) => (
          <div key={fact.term} className="dt-fact">
            <dt>{fact.term}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      {children ? <div className="dt-body">{children}</div> : null}
      <div className="dt-talk">
        <RotomDialog lines={lines} lcd={lcd} announce={announce} />
      </div>
    </article>
  );
}

/**
 * O detalhe abre no topo (o cartão inteiro desde a categoria). No celular baixo o alvo do cursor (a fala do Rotom)
 * pode ficar abaixo da vista: a tela rola só o que falta para ele aparecer, o mínimo possível.
 */
export function revealDetailCursor(screen: HTMLElement, target: HTMLElement): void {
  // a caixa do Rotom entra subindo 20px (cs-box-in): mede o lugar dela, que não anima
  const place = target.closest<HTMLElement>('.dt-talk') ?? target;
  const below = place.getBoundingClientRect().bottom - screen.getBoundingClientRect().bottom;
  if (below > 0) screen.scrollTop += Math.ceil(below) + 8;
}

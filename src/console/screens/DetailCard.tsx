import type { ReactNode } from 'react';
import { RotomDialog } from '../RotomDialog';
import { plateFont } from '../plateFont';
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
}: {
  category: string;
  art: ReactNode;
  name: string;
  pill?: { label: string; tone: 'on' | 'off' | 'error' };
  facts: readonly { term: string; value: string }[];
  lines: readonly string[];
}) {
  return (
    <article className="dt" aria-label={name}>
      <p className={`dt-category${plateFont(category) === 'game' ? ' is-game' : ''}`}>{category}</p>
      <div className="dt-art">{art}</div>
      <h2 className="dt-name">{name}</h2>
      {pill ? <span className={`dt-pill is-${pill.tone}`}>{pill.label}</span> : null}
      <dl className="dt-facts">
        {facts.map((fact) => (
          <div key={fact.term} className="dt-fact">
            <dt>{fact.term}</dt>
            <dd>{fact.value}</dd>
          </div>
        ))}
      </dl>
      <div className="dt-talk">
        <RotomDialog lines={lines} />
      </div>
    </article>
  );
}

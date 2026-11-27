import { type ReactNode, useId } from 'react';
import { PlateText } from '../console/PlateText';

/** Painel branco da mesa: título de placa (Press Start 12), uma nota curta opcional e o corpo em Atkinson. */
export function DeskPanel({
  title,
  note,
  tone = 'normal',
  children,
}: {
  title: string;
  note?: string;
  tone?: 'normal' | 'attention' | 'danger';
  children: ReactNode;
}) {
  const titleId = useId();
  return (
    <section className="pd-panel" data-tone={tone} aria-labelledby={titleId}>
      <h2 className="pd-panel-title" id={titleId}>
        <PlateText text={title} />
      </h2>
      {note ? <p className="pd-panel-note">{note}</p> : null}
      <div className="pd-panel-body">{children}</div>
    </section>
  );
}

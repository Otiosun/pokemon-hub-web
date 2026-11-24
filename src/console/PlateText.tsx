import { plateParts } from './plateMarks';
import './plate-text.css';

/**
 * O texto de uma placa em Press Start com os acentos desenhados em pixel (G6). Sem acento, o texto puro. Com acento,
 * o desenho fica escondido do leitor de tela e a palavra inteira, normal, vai junto num texto escondido.
 */
export function PlateText({ text }: { text: string }) {
  const parts = plateParts(text);
  if (parts.length === 1 && typeof parts[0] === 'string') return <>{text}</>;
  return (
    <>
      <span className="pt" aria-hidden="true">
        {parts.map((part, index) =>
          typeof part === 'string' ? (
            part
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: os pedaços de um texto fixo não mudam de ordem
            <span key={index} className="pt-mark" data-mark={part.mark}>
              {part.base}
            </span>
          ),
        )}
      </span>
      <span className="pt-sr">{text}</span>
    </>
  );
}

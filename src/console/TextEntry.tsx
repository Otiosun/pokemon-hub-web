import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { trapTab } from './dialogGuard';
import { PlateText } from './PlateText';
import { plateFont } from './plateFont';
import { sfx } from './sfx';
import { useConsoleDialog } from './useConsoleDialog';
import { focusCursor } from './useConsoleInput';
import './screens/states.css';

/**
 * Diálogo do console para digitar (a tela de nome dos jogos de bolso): o rótulo, o campo (Atkinson 16px, nunca item
 * do cursor — digitar "a", "s", "b" escreve letras, a casca ignora o campo com foco), o contador e OK / VOLTAR.
 * É um diálogo do próprio console (`data-console-dialog`, `aria-modal`): abre com o foco no campo, Tab anda só nele
 * (campo → OK → VOLTAR), ao fechar o cursor volta a quem o abriu. Enter no campo de uma linha = OK; Escape sai do
 * campo para o OK (o B depois = VOLTAR, sem aplicar); ▲ no OK volta ao campo. O OK do mesmo toque que abriu (180ms)
 * não vale; só a primeira resposta vale.
 */
export function TextEntry({
  label,
  value,
  multiline = false,
  maxLength,
  inputMode = 'text',
  placeholder,
  sanitize,
  onInput,
  invalid,
  onFocusPart,
  onDone,
  onCancel,
}: {
  label: string;
  value: string;
  multiline?: boolean;
  maxLength?: number;
  inputMode?: 'numeric' | 'text';
  placeholder?: string;
  sanitize?(raw: string): string;
  /** O texto a cada letra (a prévia acompanha o que está sendo escrito, G3); só o OK aplica. */
  onInput?(value: string): void;
  /** O valor de antes foi recusado (A10): o campo diz por quê (aria-invalid + a frase curta). */
  invalid?: string;
  /**
   * Quem tem o cursor dentro do diálogo: o campo, os botões OK/VOLTAR ou ninguém (o campo perdeu o foco, como ao
   * fechar o teclado do celular): as dicas acompanham (G14) — "B sai do campo" só com o campo em foco (B20).
   */
  onFocusPart?(part: 'field' | 'buttons' | 'away'): void;
  onDone(value: string): void;
  onCancel(): void;
}) {
  const labelId = useId();
  const countId = useId();
  const invalidId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const okRef = useRef<HTMLButtonElement>(null);
  const settledRef = useRef(false);
  const [text, setText] = useState(value);
  const { accepts, onKeyDown: trapKeys } = useConsoleDialog(boxRef, () => fieldRef.current);

  const settle = (act: () => void) => {
    if (settledRef.current) return;
    settledRef.current = true;
    act();
  };
  const done = () => {
    if (!accepts() || settledRef.current) return;
    sfx.play('select');
    settle(() => onDone(text));
  };
  const cancel = (sound: boolean) => {
    if (settledRef.current) return;
    if (sound) sfx.play('back');
    settle(onCancel);
  };

  const toButtons = () => {
    const ok = okRef.current;
    const screen = boxRef.current?.closest<HTMLElement>('#console-screen');
    if (ok) focusCursor(screen ?? ok, ok, { scroll: false });
  };
  const toField = () => {
    const field = fieldRef.current;
    if (!field) return;
    field.focus({ preventScroll: true });
    // o cursor de texto no fim do que já foi escrito
    const end = field.value.length;
    field.setSelectionRange(end, end);
  };

  const onChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const raw = event.currentTarget.value;
    const next = sanitize ? sanitize(raw) : raw;
    setText(next);
    onInput?.(next);
  };

  // o cursor entrou no campo ou num dos botões: as dicas da casca acompanham
  const onFocusIn = (event: FocusEvent<HTMLDivElement>) => {
    if (!onFocusPart) return;
    if (event.target === fieldRef.current) onFocusPart('field');
    else if ((event.target as HTMLElement).hasAttribute('data-cursor')) onFocusPart('buttons');
  };

  // O B (do teclado ou da tela) com o campo em foco só sai do campo, para o OK — nada do que foi escrito se perde;
  // o B seguinte volta sem aplicar. Só o OK e o Enter aplicam (um clique no campo nunca confirma).
  const back = () => {
    if (fieldRef.current && document.activeElement === fieldRef.current) {
      toButtons();
      return;
    }
    cancel(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const field = fieldRef.current;
    const inField = field !== null && event.target === field;
    if (event.key === 'Tab') {
      // o campo não é item do cursor, mas o Tab passa por ele (campo → OK → VOLTAR → campo)
      const items = [
        field,
        ...Array.from(boxRef.current?.querySelectorAll<HTMLElement>('[data-cursor]') ?? []),
      ].filter((item): item is NonNullable<typeof item> => item !== null);
      const next = trapTab({
        count: items.length,
        index: items.indexOf(
          document.activeElement as HTMLElement & HTMLInputElement & HTMLTextAreaElement,
        ),
        shift: event.shiftKey,
      });
      if (next === null) return;
      const target = items[next];
      if (!target) return;
      event.preventDefault();
      if (target === field) toField();
      else
        focusCursor(boxRef.current?.closest<HTMLElement>('#console-screen') ?? target, target, {
          scroll: false,
        });
      return;
    }
    if (inField) {
      if (event.nativeEvent.isComposing) return;
      if (event.key === 'Enter' && !multiline) {
        event.preventDefault();
        done();
        return;
      }
      if (event.key === 'Escape') {
        // a casca não lê este Escape (defaultPrevented): o cursor vai ao OK, dentro do diálogo
        event.preventDefault();
        toButtons();
      }
      return;
    }
    if (event.key === 'ArrowUp' && field) {
      event.preventDefault();
      toField();
      return;
    }
    trapKeys(event);
  };

  const shared = {
    ref: fieldRef,
    className: `cs-entry-field${multiline ? ' is-multiline' : ''}`,
    value: text,
    placeholder,
    maxLength,
    inputMode,
    'aria-labelledby': labelId,
    'aria-describedby':
      [invalid ? invalidId : null, maxLength ? countId : null].filter(Boolean).join(' ') ||
      undefined,
    'aria-invalid': invalid ? true : undefined,
    autoComplete: 'off',
    spellCheck: multiline,
    onChange,
    // o foco que vai a um botão do diálogo chega logo depois pelo focusin (e diz 'buttons')
    onBlur: () => onFocusPart?.('away'),
  };

  return (
    <div
      ref={boxRef}
      className="cs-entry"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelId}
      data-console-dialog=""
      onKeyDown={onKeyDown}
      onFocus={onFocusIn}
    >
      {/* o rótulo é a placa da linha que abriu o campo (Press Start com o acento desenhado, G6) */}
      <p
        className={`cs-entry-label${plateFont(label) === 'pixel' ? ' is-plate' : ''}`}
        id={labelId}
      >
        {plateFont(label) === 'pixel' ? <PlateText text={label} /> : label}
      </p>
      {invalid ? (
        <p className="cs-entry-invalid" id={invalidId}>
          {invalid}
        </p>
      ) : null}
      {multiline ? (
        <textarea {...shared} rows={4} />
      ) : (
        <input {...shared} type="text" enterKeyHint="done" />
      )}
      <div className="cs-entry-foot">
        {maxLength ? (
          <small className="cs-entry-count" id={countId}>
            {text.length}/{maxLength}
          </small>
        ) : null}
        <div className="cs-entry-choices" data-cursor-cols="2">
          <button
            ref={okRef}
            type="button"
            className="is-ok"
            data-cursor=""
            data-sfx=""
            data-lcd-title={label}
            data-lcd="A aplica o que foi escrito."
            onClick={done}
          >
            OK
          </button>
          <button
            type="button"
            data-cursor=""
            data-sfx=""
            data-lcd-title={label}
            data-lcd="Volta sem mudar."
            onClick={() => cancel(true)}
          >
            VOLTAR
          </button>
        </div>
      </div>
      {/* Alvo do B dentro do diálogo: com o campo em foco, sai do campo; fora dele, volta sem aplicar, em silêncio
          (a casca já tocou o back). */}
      <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={back}>
        Voltar sem mudar
      </button>
    </div>
  );
}

import {
  type ChangeEvent,
  type KeyboardEvent,
  type MouseEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { trapTab } from './dialogGuard';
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
  onDone(value: string): void;
  onCancel(): void;
}) {
  const labelId = useId();
  const countId = useId();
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
    setText(sanitize ? sanitize(raw) : raw);
  };

  // O A da tela (botão do console) com o campo em foco chega como `click()` de programa (detail 0): vale como OK.
  // O toque ou clique de verdade no campo (detail ≥ 1) só põe o cursor de texto.
  const onFieldClick = (event: MouseEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.detail === 0) done();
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
    'aria-describedby': maxLength ? countId : undefined,
    autoComplete: 'off',
    spellCheck: multiline,
    onChange,
    onClick: onFieldClick,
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
    >
      <p className="cs-entry-label" id={labelId}>
        {label}
      </p>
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
      {/* Alvo do B dentro do diálogo: volta sem aplicar, em silêncio (a casca já tocou o back). */}
      <button
        type="button"
        className="cs-sr"
        tabIndex={-1}
        data-console-back=""
        onClick={() => cancel(false)}
      >
        Voltar sem mudar
      </button>
    </div>
  );
}

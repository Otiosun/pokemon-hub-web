import {
  type ChangeEvent,
  type CSSProperties,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ChooseMenu } from '../../ChooseMenu';
import { ConfirmBox } from '../../ConfirmBox';
import { PlateText } from '../../PlateText';
import { plateFont } from '../../plateFont';
import { RotomDialog } from '../../RotomDialog';
import { sfx } from '../../sfx';
import { TextEntry } from '../../TextEntry';
import { focusCursor } from '../../useConsoleInput';
import { BallMark } from './JourneyLicense';
import {
  accentLabel,
  PROFILE_ACCENTS,
  PROFILE_LIMITS,
  type ProfileCustomizationDraft,
  type ProfileRowId,
  profileRowLabel,
  profileRowValue,
  sanitizeAge,
} from './profileDraft';
import { useRestFit } from './restFit';

type TextRow = 'title' | 'age' | 'height' | 'appearance' | 'bio';

/** Os campos de texto com os mesmos limites, dicas e teclado do editor de antes. */
const TEXT_ROWS: Record<
  TextRow,
  {
    maxLength?: number;
    multiline?: boolean;
    inputMode?: 'numeric';
    placeholder: string;
    sanitize?(raw: string): string;
  }
> = {
  title: { maxLength: PROFILE_LIMITS.title, placeholder: 'Ex.: Explorador de Zhoulia' },
  age: { inputMode: 'numeric', placeholder: '—', sanitize: sanitizeAge },
  height: { maxLength: PROFILE_LIMITS.height, placeholder: 'Ex.: 1,80 m' },
  appearance: {
    maxLength: PROFILE_LIMITS.appearance,
    multiline: true,
    placeholder: 'Como seu treinador está se apresentando agora?',
  },
  bio: {
    maxLength: PROFILE_LIMITS.bio,
    multiline: true,
    placeholder: 'Uma descrição curta do seu treinador.',
  },
};

const ROW_LCD: Record<ProfileRowId, string> = {
  title: 'A abre o campo para escrever.',
  age: 'Idade inteira entre 1 e 150, ou vazio.',
  height: 'A abre o campo para escrever.',
  appearance: 'A abre o campo para escrever.',
  bio: 'A abre o campo para escrever.',
  accent: 'A escolhe entre as 5 cores da licença.',
  cover: 'Imagem de até 8 MB.',
  avatar: 'Imagem de até 8 MB.',
};

/** O erro curto escrito no próprio cartão IDADE (A10); a frase inteira vai à região do leitor de tela. */
export const AGE_HINT = 'Use 1 a 150, ou deixe vazio.';
const AGE_HINT_ID = 'journey-edit-age-hint';

/** r5 E4: a primeira tela do PERFIL acaba na máscara do pé preso (ou na borda da tela, quando o pé não fica preso). */
function perfilFold(screen: HTMLElement): number {
  const foot = screen.querySelector<HTMLElement>('.journey-edit-foot');
  if (!foot || getComputedStyle(foot).position !== 'sticky') return screen.clientHeight;
  return foot.getBoundingClientRect().top - (screen.getBoundingClientRect().top + screen.clientTop);
}

function isTextRow(row: ProfileRowId): row is TextRow {
  return row in TEXT_ROWS;
}

/** O diálogo aberto (as dicas mudam com ele): na entrada de texto, o campo ou os botões OK/VOLTAR têm o cursor. */
export type JourneyEditDialog = 'text' | 'text-buttons' | 'choose' | 'confirm' | null;

type Dialog =
  | { kind: 'text'; row: TextRow }
  | { kind: 'accent' }
  | { kind: 'save'; n: number }
  | { kind: 'discard'; n: number };

/** Rótulo da linha: placa Press Start com o acento desenhado (G6); com minúscula, DotGothic (plateFont). */
function RowLabel({ text }: { text: string }) {
  const game = plateFont(text) === 'game';
  return (
    <b className={`journey-edit-label${game ? ' is-game' : ''}`}>
      {game ? text : <PlateText text={text} />}
    </b>
  );
}

/** A amostra de cor (14px, borda ink) antes do nome da cor (A9): na linha COR e em cada opção do menu. */
function Swatch({ accent }: { accent: string }) {
  return <i className="journey-edit-swatch" data-accent={accent} aria-hidden="true" />;
}

/** O retângulo da parte visível da tela do console, em coordenadas da sub-tela (o véu e a entrada de texto). */
type VeilBox = { top: number; left: number; width: number; height: number };

/**
 * O menu de cor nasce da linha COR (R8): se ele cabe embaixo ou em cima da linha, na parte da tela abaixo da faixa
 * presa, nada rola; senão a tela rola só até a linha ficar logo abaixo da faixa (o respiro escondido pelo véu deixa
 * o menu caber embaixo). Nunca `scrollIntoView` com `block: 'start'` (a faixa sumia e a tela pulava).
 */
function placeAccentRow(screen: HTMLElement, edit: HTMLElement, row: HTMLElement | null): void {
  if (!row) return;
  const view = screen.getBoundingClientRect();
  const viewTop = view.top + screen.clientTop;
  const viewBottom = viewTop + screen.clientHeight;
  const strip = edit.querySelector<HTMLElement>(':scope > .cs-strip');
  // abaixo da faixa (presa 8px abaixo do alto enquanto o menu existe)
  const top = viewTop + (strip ? strip.getBoundingClientRect().height + 8 : 0);
  const menu = row.parentElement?.querySelector<HTMLElement>('.journey-edit-dock.is-accent');
  const menuH = menu ? menu.getBoundingClientRect().height : 0;
  const box = row.getBoundingClientRect();
  const inView = box.top >= top + 4 && box.bottom <= viewBottom - 4;
  const fitsBelow = box.bottom + 6 + menuH <= viewBottom - 4;
  const fitsAbove = box.top - 6 - menuH >= top + 2;
  if (inView && (fitsBelow || fitsAbove)) return;
  screen.scrollTop += Math.round(box.top - top - 8);
}

/**
 * A sub-tela PERFIL da Jornada (o editor de antes como escolhas de jogo): a prévia da licença com o rascunho (cor,
 * capa, foto, título), a frase do Rotom e as linhas com cursor — texto abre `TextEntry`, a cor abre o `ChooseMenu` das
 * 5 cores, banner e foto abrem o seletor de imagem. O pé SALVAR PERFIL (valida a idade antes; depois "Salvar o
 * perfil?") e DESCARTAR (`defaultNo`). B com mudanças = DESCARTAR; sem mudanças, volta. Sem personalização (Zhoulia
 * sem sessão) só há banner e foto, sem pé. Quem grava é a página (mesmas chamadas, trava por ref).
 *
 * Diálogos (G3): um véu creme com pauta cobre a parte visível da tela atrás deles (sem transição) e a tela não rola.
 * A pergunta nasce do pé (logo acima de SALVAR/DESCARTAR, na largura toda); o menu de cor nasce da linha COR; a
 * entrada de texto fica no alto, nunca por cima de um rótulo — no largo, cobre a coluna das linhas inteira e a
 * prévia ao lado acompanha o título enquanto ele é escrito.
 */
export function JourneyEdit({
  strip,
  rows,
  draft,
  onDraft,
  trainerName,
  previewTitle,
  coverUrl,
  avatarUrl,
  onCover,
  onAvatar,
  canSave,
  saving,
  changed,
  ageError,
  onCheck,
  onSave,
  onDiscard,
  onBack,
  onDialog,
}: {
  strip: ReactNode;
  rows: readonly ProfileRowId[];
  draft: ProfileCustomizationDraft;
  onDraft(next: ProfileCustomizationDraft): void;
  trainerName: string;
  /** O título da prévia quando o rascunho não tem título (o padrão de antes). */
  previewTitle: string;
  coverUrl: string | null;
  avatarUrl: string | null;
  onCover(file: File | undefined): void;
  onAvatar(file: File | undefined): void;
  canSave: boolean;
  saving: boolean;
  changed: boolean;
  /** A idade do rascunho foi recusada (A10): o cartão IDADE mostra o erro e ganha o cursor. */
  ageError: boolean;
  /** Valida antes de perguntar (a idade): false = o erro já foi dito (cartão IDADE e leitor de tela). */
  onCheck(): boolean;
  onSave(): void;
  /** Descarta o rascunho e volta à licença. */
  onDiscard(): void;
  /** Volta à licença (sem mudanças a perder). */
  onBack(): void;
  onDialog(kind: JourneyEditDialog): void;
}) {
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [askN, setAskN] = useState(0);
  // na entrada de texto, quem tem o cursor: o campo ou os botões (as dicas dizem o que A e B fazem ali, G14)
  const [onButtons, setOnButtons] = useState(false);
  // o título sendo escrito: a prévia acompanha (G3, `onInput`)
  const [liveTitle, setLiveTitle] = useState<string | null>(null);
  const dialogKind: JourneyEditDialog =
    dialog === null
      ? null
      : dialog.kind === 'text'
        ? onButtons
          ? 'text-buttons'
          : 'text'
        : dialog.kind === 'accent'
          ? 'choose'
          : 'confirm';
  useEffect(() => onDialog(dialogKind), [dialogKind, onDialog]);
  // a sub-tela saiu (salvou, a sessão caiu) com um diálogo aberto: a página não fica achando que ele continua
  useEffect(() => () => onDialog(null), [onDialog]);
  // os seletores de imagem (escondidos): o botão da linha os abre
  const fileRefs = useRef<Record<'cover' | 'avatar', HTMLInputElement | null>>({
    cover: null,
    avatar: null,
  });
  const editRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const accentRowRef = useRef<HTMLButtonElement>(null);
  const ageRowRef = useRef<HTMLButtonElement>(null);
  const rowsRef = useRef<HTMLUListElement>(null);
  // r5 E4: a linha fatiada pela máscara do pé na abertura desce para baixo dela (vãos repartidos acima)
  useRestFit(rowsRef, perfilFold);

  // A idade recusada (A10): o cursor vai ao cartão IDADE, que pisca com o erro escrito nele.
  const [ageBlink, setAgeBlink] = useState(0);
  const showAgeError = () => setAgeBlink((n) => n + 1);
  // depois do desenho: o cartão já tem o erro no data-lcd, e o LCD do pc lê o erro ao receber o cursor (a11y r6 2);
  // o piscar recomeça a cada recusa (a classe sai e volta; o cursor não sai do cartão)
  useEffect(() => {
    const row = ageRowRef.current;
    if (!ageBlink || !row) return;
    const screen = row.closest<HTMLElement>('#console-screen');
    if (screen) focusCursor(screen, row);
    row.classList.remove('is-blink');
    void row.offsetWidth;
    row.classList.add('is-blink');
  }, [ageBlink]);

  // O véu e a entrada de texto ocupam a parte visível da tela (medida ao abrir e quando a tela muda de tamanho).
  const [veil, setVeil] = useState<VeilBox | null>(null);
  const [anchor, setAnchor] = useState<{ room: number; up: boolean } | null>(null);
  const dialogOpen = dialog !== null;
  const textOpen = dialog?.kind === 'text';
  // O menu de cor nasce embaixo da linha COR: a sub-tela ganha um respiro embaixo (escondido pelo véu) para a linha
  // subir ao alto da tela; ao fechar, a rolagem volta à de antes (depois da do diálogo, que já devolveu a dele).
  const accentOpen = dialog?.kind === 'accent';
  const accentTopRef = useRef<number | null>(null);
  useEffect(() => {
    if (accentOpen || accentTopRef.current === null) return;
    const screen = editRef.current?.closest<HTMLElement>('#console-screen');
    if (screen) screen.scrollTop = accentTopRef.current;
    accentTopRef.current = null;
  }, [accentOpen]);

  useLayoutEffect(() => {
    if (!dialogOpen) {
      setVeil(null);
      return;
    }
    const edit = editRef.current;
    const screen = edit?.closest<HTMLElement>('#console-screen');
    if (!edit || !screen) return;
    // o menu de cor: a tela só rola se ele não couber junto da linha COR (embaixo ou em cima dela), e então só o
    // bastante para a linha ficar logo abaixo da faixa — a faixa fica presa à vista (R8), nada de pulo
    if (accentOpen) placeAccentRow(screen, edit, accentRowRef.current);
    const measure = () => {
      const box = edit.getBoundingClientRect();
      const view = screen.getBoundingClientRect();
      const viewTop = view.top + screen.clientTop;
      const viewBottom = viewTop + screen.clientHeight;
      // a faixa (contadores ou recado) fica à vista: o véu começa embaixo dela
      const stripEl = edit.querySelector<HTMLElement>(':scope > .cs-strip');
      const stripBottom = stripEl ? stripEl.getBoundingClientRect().bottom : viewTop;
      const top = Math.max(viewTop, Math.min(stripBottom, viewBottom - 120));
      let bottom = viewBottom;
      let left = view.left + screen.clientLeft - box.left;
      let width = screen.clientWidth;
      // no largo, a entrada de texto cobre só a coluna das linhas (até o pé): a prévia ao lado continua à vista
      const preview = edit.querySelector<HTMLElement>('.journey-edit-preview');
      const main = edit.querySelector<HTMLElement>('.journey-edit-main');
      const foot = footRef.current;
      // o menu de cor também: no largo a prévia da licença fica fora do véu (a cor aparece nela, R8)
      if (
        (textOpen || accentOpen) &&
        main &&
        preview &&
        getComputedStyle(preview).display !== 'none'
      ) {
        const column = main.getBoundingClientRect();
        left = column.left - box.left - 4;
        width = column.width + 8;
        // o véu encosta no pé (cobre o respiro de 4px dele): nenhuma linha aparece entre os dois
        if (foot) bottom = Math.min(bottom, foot.getBoundingClientRect().top + 4);
      }
      setVeil({
        top: Math.round(top - box.top),
        left: Math.round(left),
        width: Math.round(width),
        height: Math.max(120, Math.round(bottom - top)),
      });
      // o menu de cor nasce da linha COR: embaixo dela, ou em cima quando lá sobra mais lugar
      const row = accentRowRef.current;
      if (row) {
        const rowBox = row.getBoundingClientRect();
        const below = Math.floor(viewBottom - rowBox.bottom - 14);
        const above = Math.floor(rowBox.top - top - 8);
        const up = below < 300 && above > below;
        setAnchor({ room: Math.max(120, up ? above : below), up });
      }
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(screen);
    return () => observer?.disconnect();
  }, [dialogOpen, textOpen, accentOpen]);

  const ask = (kind: 'save' | 'discard') => {
    // a pergunta nasce do pé: o pé vai ao fim da parte visível (na tela baixa ele não fica preso)
    footRef.current?.scrollIntoView({ block: 'end', inline: 'nearest' });
    const n = askN + 1;
    setAskN(n);
    setDialog({ kind, n });
  };

  const requestSave = () => {
    if (saving) {
      sfx.play('error');
      return;
    }
    if (!onCheck()) {
      sfx.play('error');
      showAgeError();
      return;
    }
    ask('save');
  };

  const requestDiscard = () => {
    if (saving) {
      sfx.play('error');
      return;
    }
    if (changed) ask('discard');
    else onBack();
  };

  const openRow = (row: ProfileRowId) => {
    if (isTextRow(row)) {
      setOnButtons(false);
      setDialog({ kind: 'text', row });
    } else if (row === 'accent') {
      // a rolagem de antes do menu (volta ao fechar)
      accentTopRef.current =
        editRef.current?.closest<HTMLElement>('#console-screen')?.scrollTop ?? null;
      setDialog({ kind: 'accent' });
    }
  };

  const closeText = () => {
    setLiveTitle(null);
    setDialog(null);
  };

  const pick = (slot: 'cover' | 'avatar') => (event: ChangeEvent<HTMLInputElement>) => {
    (slot === 'cover' ? onCover : onAvatar)(event.currentTarget.files?.[0]);
    event.currentTarget.value = '';
  };

  const textRow = dialog?.kind === 'text' ? dialog.row : null;
  const textConfig = textRow ? TEXT_ROWS[textRow] : null;
  const shownTitle = (liveTitle ?? draft.title).trim() || previewTitle;
  const asking = dialog?.kind === 'save' || dialog?.kind === 'discard';

  const confirm =
    dialog?.kind === 'save' ? (
      <ConfirmBox
        key={dialog.n}
        question="Salvar o perfil?"
        onAnswer={(yes) => {
          setDialog(null);
          if (yes) onSave();
        }}
      />
    ) : dialog?.kind === 'discard' ? (
      <ConfirmBox
        key={dialog.n}
        // descartar não se desfaz: o cursor começa no NÃO
        defaultNo
        question="Descartar as mudanças?"
        onAnswer={(yes) => {
          setDialog(null);
          if (yes) onDiscard();
        }}
      />
    ) : null;

  return (
    <div
      ref={editRef}
      className={`journey-edit${canSave ? '' : ' is-images'}${dialog ? ` is-dialog is-${dialog.kind}` : ''}`}
    >
      {strip}
      <div className="journey-edit-side">
        {/* a licença como vai ficar: cor, capa, foto e título do rascunho (o leitor de tela ouve as linhas) */}
        <div className="journey-edit-preview" data-profile-accent={draft.accent} aria-hidden="true">
          <div className={`journey-cover${coverUrl ? ' has-image' : ''}`}>
            {coverUrl ? <img src={coverUrl} width={480} height={58} alt="" /> : null}
          </div>
          <div className="journey-edit-id">
            <div className={`journey-photo${avatarUrl ? ' has-image' : ''}`}>
              {avatarUrl ? <img src={avatarUrl} width={88} height={88} alt="" /> : <BallMark />}
            </div>
            <div className="journey-edit-id-copy">
              <p className="journey-name">{trainerName}</p>
              <p className="journey-title">— {shownTitle}</p>
            </div>
          </div>
        </div>
        <div className="journey-edit-talk">
          <RotomDialog
            lines={['Nome, região e nível vêm do registro oficial.']}
            srLines={['Nome, região, nível e progresso continuam ligados ao registro oficial.']}
            lcd={{
              title: 'PERFIL',
              text: 'Nome, região, nível e progresso continuam ligados ao registro oficial.',
            }}
          />
        </div>
      </div>

      <div className="journey-edit-main">
        <ul
          ref={rowsRef}
          className="journey-edit-rows"
          data-cursor-cols="reading"
          aria-label="Personalizar perfil"
        >
          {rows.map((row) => {
            const label = profileRowLabel(row);
            if (row === 'cover' || row === 'avatar') {
              const url = row === 'cover' ? coverUrl : avatarUrl;
              return (
                <li key={row}>
                  {/* a linha é um botão do cursor (A, clique, Enter) que abre o seletor de imagem escondido ao lado */}
                  <button
                    type="button"
                    className={`journey-edit-row is-file is-${row}`}
                    data-cursor=""
                    data-item={row}
                    data-lcd-title={label}
                    data-lcd={ROW_LCD[row]}
                    // o nome diz se já há imagem (G20)
                    aria-label={`${label}: ${url ? 'com imagem escolhida' : 'sem imagem'}`}
                    onClick={() => fileRefs.current[row]?.click()}
                  >
                    <RowLabel text={label} />
                    <span
                      className={`journey-edit-thumb is-${row}${url ? ' has-image' : ''}`}
                      aria-hidden="true"
                    >
                      {url ? <img src={url} width={76} height={30} alt="" /> : '—'}
                    </span>
                    <span className="journey-edit-go" aria-hidden="true">
                      ▶
                    </span>
                  </button>
                  <input
                    ref={(el) => {
                      fileRefs.current[row] = el;
                    }}
                    type="file"
                    accept="image/*"
                    className="cs-sr"
                    tabIndex={-1}
                    aria-label={
                      row === 'cover' ? 'Alterar imagem de capa' : 'Alterar foto de perfil'
                    }
                    onChange={pick(row)}
                  />
                </li>
              );
            }
            const value = profileRowValue(row, draft);
            const invalid = row === 'age' && ageError;
            return (
              <li
                key={row}
                className={row === 'accent' && dialog?.kind === 'accent' ? 'is-anchor' : undefined}
              >
                <button
                  ref={row === 'accent' ? accentRowRef : row === 'age' ? ageRowRef : undefined}
                  type="button"
                  className={`journey-edit-row is-${row}${invalid ? ' is-invalid' : ''}`}
                  data-cursor=""
                  data-item={row}
                  data-lcd-title={label}
                  data-lcd={invalid ? AGE_HINT : ROW_LCD[row]}
                  aria-describedby={invalid ? AGE_HINT_ID : undefined}
                  onClick={() => openRow(row)}
                >
                  <RowLabel text={label} />
                  {row === 'accent' ? (
                    <span className="journey-edit-value is-accent">
                      <Swatch accent={draft.accent} />
                      {accentLabel(draft.accent)}
                    </span>
                  ) : (
                    <span className={`journey-edit-value${value === '—' ? ' is-empty' : ''}`}>
                      {value}
                    </span>
                  )}
                  {invalid ? (
                    // o botão já é descrito por ele (aria-describedby): fora do nome, lido uma vez (a11y r6 1)
                    <small className="journey-edit-error" id={AGE_HINT_ID} aria-hidden="true">
                      {AGE_HINT}
                    </small>
                  ) : null}
                  <span className="journey-edit-go" aria-hidden="true">
                    ▶
                  </span>
                </button>
                {/* o menu de cor nasce embaixo da linha COR (A9: amostra de 14px antes de cada nome) */}
                {row === 'accent' && dialog?.kind === 'accent' ? (
                  <div
                    className={`journey-edit-dock is-accent${anchor?.up ? ' is-up' : ''}`}
                    data-accent={draft.accent}
                    style={
                      anchor === null
                        ? undefined
                        : ({ '--anchor-room': `${anchor.room}px` } as CSSProperties)
                    }
                  >
                    <ChooseMenu
                      title="Cor do perfil"
                      initialId={draft.accent}
                      options={PROFILE_ACCENTS.map((accent) => ({
                        id: accent.id,
                        label: accent.label,
                        mark: <Swatch accent={accent.id} />,
                        hint: `A licença na cor ${accent.label.toLowerCase()}.`,
                      }))}
                      onPick={(id) => {
                        const accent = PROFILE_ACCENTS.find((option) => option.id === id);
                        if (accent) onDraft({ ...draft, accent: accent.id });
                        setDialog(null);
                      }}
                      onCancel={() => setDialog(null)}
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>

      {canSave ? (
        <div ref={footRef} className="journey-edit-foot" data-cursor-cols="2">
          <button
            type="button"
            className="journey-edit-save"
            data-cursor=""
            data-item="save"
            data-lcd-title="SALVAR PERFIL"
            data-lcd="Grava título, dados pessoais e cor."
            aria-disabled={saving || undefined}
            onClick={requestSave}
          >
            {saving ? 'SALVANDO…' : 'SALVAR PERFIL'}
          </button>
          <button
            type="button"
            className="journey-edit-discard"
            data-cursor=""
            data-item="discard"
            data-lcd-title="DESCARTAR"
            data-lcd="Volta sem gravar as mudanças."
            aria-disabled={saving || undefined}
            onClick={requestDiscard}
          >
            DESCARTAR
          </button>
          {/* a pergunta nasce do pé, logo acima de SALVAR/DESCARTAR, na largura toda */}
          {asking ? <div className="journey-edit-dock is-confirm">{confirm}</div> : null}
        </div>
      ) : null}

      {/* O véu creme com pauta atrás do diálogo (sem transição): nada da tela aparece pela metade (G3). A entrada de
          texto fica no alto dele (o teclado do celular nunca a cobre). */}
      {dialog && veil ? (
        <div
          className="journey-edit-veil"
          style={{ top: veil.top, left: veil.left, width: veil.width, height: veil.height }}
        >
          {textRow && textConfig ? (
            <div className="journey-edit-dock is-text">
              <TextEntry
                key={textRow}
                label={profileRowLabel(textRow)}
                value={draft[textRow]}
                placeholder={textConfig.placeholder}
                {...(textConfig.maxLength ? { maxLength: textConfig.maxLength } : {})}
                {...(textConfig.multiline ? { multiline: true } : {})}
                {...(textConfig.inputMode ? { inputMode: textConfig.inputMode } : {})}
                {...(textConfig.sanitize ? { sanitize: textConfig.sanitize } : {})}
                {...(textRow === 'title' ? { onInput: setLiveTitle } : {})}
                {...(textRow === 'age' && ageError ? { invalid: AGE_HINT } : {})}
                onFocusPart={(part) => setOnButtons(part !== 'field')}
                onDone={(value) => {
                  onDraft({ ...draft, [textRow]: value });
                  closeText();
                }}
                onCancel={closeText}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Alvo do B sem diálogo aberto: com mudanças pergunta (DESCARTAR); sem mudanças, volta à licença. */}
      <button
        type="button"
        className="cs-sr"
        tabIndex={-1}
        data-console-back=""
        onClick={requestDiscard}
      >
        Voltar à Jornada
      </button>
    </div>
  );
}

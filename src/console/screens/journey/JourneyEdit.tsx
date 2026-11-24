import { type ChangeEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { ChooseMenu } from '../../ChooseMenu';
import { ConfirmBox } from '../../ConfirmBox';
import { plateFont } from '../../plateFont';
import { RotomDialog } from '../../RotomDialog';
import { sfx } from '../../sfx';
import { TextEntry } from '../../TextEntry';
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

function isTextRow(row: ProfileRowId): row is TextRow {
  return row in TEXT_ROWS;
}

export type JourneyEditDialog = 'text' | 'choose' | 'confirm' | null;

type Dialog =
  | { kind: 'text'; row: TextRow }
  | { kind: 'accent' }
  | { kind: 'save'; n: number }
  | { kind: 'discard'; n: number };

/** Rótulo da linha: Press Start sem acento, DotGothic com acento (plateFont, lição E7/F5). */
function RowLabel({ text }: { text: string }) {
  return (
    <b className={`journey-edit-label${plateFont(text) === 'game' ? ' is-game' : ''}`}>{text}</b>
  );
}

/**
 * A sub-tela PERFIL da Jornada (o editor de antes como escolhas de jogo): a prévia da licença com o rascunho (cor,
 * capa, foto, título), a frase do Rotom e as linhas com cursor — texto abre `TextEntry`, a cor abre o `ChooseMenu` das
 * 5 cores, banner e foto abrem o seletor de imagem. O pé SALVAR PERFIL (valida a idade antes; depois "Salvar o
 * perfil?") e DESCARTAR (`defaultNo`). B com mudanças = DESCARTAR; sem mudanças, volta. Sem personalização (Zhoulia
 * sem sessão) só há banner e foto, sem pé. Quem grava é a página (mesmas chamadas, trava por ref).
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
  previewTitle: string;
  coverUrl: string | null;
  avatarUrl: string | null;
  onCover(file: File | undefined): void;
  onAvatar(file: File | undefined): void;
  canSave: boolean;
  saving: boolean;
  changed: boolean;
  /** Valida antes de perguntar (a idade): false = o erro já foi para a faixa. */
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
  const dialogKind: JourneyEditDialog =
    dialog === null
      ? null
      : dialog.kind === 'text'
        ? 'text'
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

  const ask = (kind: 'save' | 'discard') => {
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
    if (isTextRow(row)) setDialog({ kind: 'text', row });
    else if (row === 'accent') setDialog({ kind: 'accent' });
  };

  const pick = (slot: 'cover' | 'avatar') => (event: ChangeEvent<HTMLInputElement>) => {
    (slot === 'cover' ? onCover : onAvatar)(event.currentTarget.files?.[0]);
    event.currentTarget.value = '';
  };

  const textRow = dialog?.kind === 'text' ? dialog.row : null;
  const textConfig = textRow ? TEXT_ROWS[textRow] : null;

  return (
    <div className={`journey-edit${canSave ? '' : ' is-images'}`}>
      {strip}
      <div className="journey-edit-side">
        {/* a licença como vai ficar: cor, capa, foto e título do rascunho (o leitor de tela ouve as linhas) */}
        <div className="journey-edit-preview" data-profile-accent={draft.accent} aria-hidden="true">
          <div className={`journey-cover${coverUrl ? ' has-image' : ''}`}>
            {coverUrl ? <img src={coverUrl} alt="" /> : null}
          </div>
          <div className="journey-edit-id">
            <div className={`journey-photo${avatarUrl ? ' has-image' : ''}`}>
              {avatarUrl ? <img src={avatarUrl} alt="" /> : <BallMark />}
            </div>
            <div className="journey-edit-id-copy">
              <p className="journey-name">{trainerName}</p>
              <p className="journey-title">— {previewTitle}</p>
            </div>
          </div>
        </div>
        <div className="journey-edit-talk">
          <RotomDialog
            lines={['Nome, região, nível e progresso continuam ligados ao registro oficial.']}
            lcd={{ title: 'PERFIL', text: 'Nome, região e nível vêm do registro oficial.' }}
          />
        </div>
      </div>

      <div className="journey-edit-main">
        <ul className="journey-edit-rows" data-cursor-cols="1" aria-label="Personalizar perfil">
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
                    onClick={() => fileRefs.current[row]?.click()}
                  >
                    <RowLabel text={label} />
                    <span
                      className={`journey-edit-thumb is-${row}${url ? ' has-image' : ''}`}
                      aria-hidden="true"
                    >
                      {url ? <img src={url} alt="" /> : '—'}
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
            return (
              <li key={row}>
                <button
                  type="button"
                  className={`journey-edit-row is-${row}`}
                  data-cursor=""
                  data-item={row}
                  data-lcd-title={label}
                  data-lcd={ROW_LCD[row]}
                  onClick={() => openRow(row)}
                >
                  <RowLabel text={label} />
                  {row === 'accent' ? (
                    <span className="journey-edit-value is-accent">
                      <i
                        className="journey-edit-swatch"
                        data-accent={draft.accent}
                        aria-hidden="true"
                      />
                      {accentLabel(draft.accent)}
                    </span>
                  ) : (
                    <span className={`journey-edit-value${value === '—' ? ' is-empty' : ''}`}>
                      {value}
                    </span>
                  )}
                  <span className="journey-edit-go" aria-hidden="true">
                    ▶
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {canSave ? (
        <div className="journey-edit-foot" data-cursor-cols="2">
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
        </div>
      ) : null}

      {/* Diálogos: a entrada de texto presa no alto (o teclado do celular nunca a cobre), menu e perguntas no pé. */}
      {textRow && textConfig ? (
        <div className="journey-edit-dock is-top">
          <TextEntry
            key={textRow}
            label={profileRowLabel(textRow)}
            value={draft[textRow]}
            placeholder={textConfig.placeholder}
            {...(textConfig.maxLength ? { maxLength: textConfig.maxLength } : {})}
            {...(textConfig.multiline ? { multiline: true } : {})}
            {...(textConfig.inputMode ? { inputMode: textConfig.inputMode } : {})}
            {...(textConfig.sanitize ? { sanitize: textConfig.sanitize } : {})}
            onDone={(value) => {
              onDraft({ ...draft, [textRow]: value });
              setDialog(null);
            }}
            onCancel={() => setDialog(null)}
          />
        </div>
      ) : null}
      {dialog?.kind === 'accent' ? (
        <div className="journey-edit-dock">
          <ChooseMenu
            title="Cor do perfil"
            initialId={draft.accent}
            options={PROFILE_ACCENTS.map((accent) => ({
              id: accent.id,
              label: accent.label,
              ...(accent.id === draft.accent ? { detail: 'Cor atual' } : {}),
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
      {dialog?.kind === 'save' ? (
        <div className="journey-edit-dock is-wide">
          <ConfirmBox
            key={dialog.n}
            question="Salvar o perfil?"
            onAnswer={(yes) => {
              setDialog(null);
              if (yes) onSave();
            }}
          />
        </div>
      ) : null}
      {dialog?.kind === 'discard' ? (
        <div className="journey-edit-dock is-wide">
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

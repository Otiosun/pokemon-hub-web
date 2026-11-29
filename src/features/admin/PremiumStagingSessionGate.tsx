import { type ReactNode, useEffect, useState } from 'react';
import { PlateText } from '../../console/PlateText';
import { currentPremiumManualUiMode } from '../../player-api/premiumManualUiMode';
import {
  exchangePremiumStageTicket,
  type PremiumStageRole,
  type PremiumStageSession,
  premiumTicketFromInput,
  readPremiumStageSession,
  signOutPremiumStage,
} from '../../player-api/premiumStagingAuthClient';
import { usePlayerPortalAdmin } from '../../player-api/usePlayerPortalAdmin';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { premiumSessionLabel } from '../../professor/premium/premiumView';

type GateState = PremiumStageSession | { status: 'loading' };

export type PremiumGateForm = {
  ticket: string;
  busy: boolean;
  /** há um ticket utilizável no campo */
  canSubmit: boolean;
  onTicket(value: string): void;
  onSubmit(): void;
};

/**
 * O portão desenhado em cada casa, com os mesmos textos: o do dono na mesa (painel branco, Atkinson; avisos pela
 * região única da página) e o do jogador na loja (o bloco `.premium-stage-gate` do `store-screen.css`, com a região
 * e o alerta de hoje). O ticket continua um campo de senha.
 */
export function PremiumGateScreen({
  access,
  title,
  text,
  error,
  form,
  back,
}: {
  access: PremiumStageRole;
  title: string;
  text: string;
  error?: string | undefined;
  form?: PremiumGateForm | undefined;
  back?: boolean | undefined;
}) {
  const store = access === 'player';
  const inputId = store ? 'premium-stage-ticket-player' : 'premium-stage-ticket-owner';
  const blocked = form ? form.busy || !form.canSubmit : true;
  return (
    <section
      className={store ? 'premium-stage-gate' : 'pd-panel pd-premium-gate'}
      aria-live={store ? 'polite' : undefined}
    >
      <h2 className={store ? 'premium-stage-gate-title' : 'pd-panel-title'}>
        <PlateText text={title} />
      </h2>
      <p className={store ? 'premium-stage-gate-text' : 'pd-premium-gate-text'}>{text}</p>
      {form ? (
        <form
          className={store ? 'premium-stage-gate-form' : 'pd-premium-gate-form'}
          onSubmit={(event) => {
            event.preventDefault();
            if (blocked) return;
            form.onSubmit();
          }}
        >
          <label
            htmlFor={inputId}
            className={store ? 'premium-stage-gate-label' : 'pd-field-label'}
          >
            <PlateText text="TICKET TEMPORÁRIO DE TESTES" />
          </label>
          <input
            id={inputId}
            className={store ? 'premium-stage-gate-input' : 'pd-input'}
            type="password"
            autoComplete="off"
            spellCheck={false}
            maxLength={43}
            value={form.ticket}
            readOnly={form.busy}
            onChange={(event) => form.onTicket(event.target.value)}
            placeholder="Ticket de login do ambiente autorizado"
          />
          <button
            type="submit"
            className={store ? 'premium-stage-gate-go' : 'pd-btn pd-btn-go'}
            aria-disabled={blocked}
          >
            <PlateText text={form.busy ? 'VERIFICANDO…' : 'ENTRAR NOS TESTES'} />
          </button>
        </form>
      ) : null}
      {back ? (
        <a className={store ? 'premium-stage-gate-back' : 'pd-backlink'} href="/jornada">
          VOLTAR À JORNADA
        </a>
      ) : null}
      {error ? (
        <p
          className={store ? 'premium-stage-gate-error' : 'pd-feedback'}
          data-tone={store ? undefined : 'error'}
          role={store ? 'alert' : undefined}
        >
          {error}
        </p>
      ) : null}
    </section>
  );
}

/** Sessão pronta: quem está na sessão de testes (texto de gente), o SAIR e o conteúdo protegido. */
export function PremiumGateReady({
  access,
  label,
  busy,
  onLeave,
  error,
  children,
}: {
  access: PremiumStageRole;
  label: string;
  busy: boolean;
  onLeave?: (() => void) | undefined;
  error?: string | undefined;
  children: ReactNode;
}) {
  const store = access === 'player';
  return (
    <div className={store ? 'premium-stage-gate-ready' : 'pd-premium-ready'}>
      <div className={store ? 'premium-stage-gate-identity' : 'pd-premium-session'}>
        <span className="pd-wrap">{label}</span>
        {onLeave ? (
          <button
            type="button"
            className={store ? 'premium-stage-gate-leave' : 'pd-btn'}
            aria-disabled={busy}
            onClick={() => {
              if (!busy) onLeave();
            }}
          >
            <PlateText text="SAIR DOS TESTES" />
          </button>
        ) : null}
      </div>
      {error ? (
        <p
          className={store ? 'premium-stage-gate-error' : 'pd-feedback'}
          data-tone={store ? undefined : 'error'}
          role={store ? 'alert' : undefined}
        >
          {error}
        </p>
      ) : null}
      {children}
    </div>
  );
}

/** Live Premium reuses the existing Hub login. Server-side checks remain mandatory. */
function LivePremiumOwnerGate({ children }: { children: ReactNode }) {
  return <LivePremiumGate state={usePlayerPortalAdmin()}>{children}</LivePremiumGate>;
}

/**
 * O portão ao vivo, puro (a sessão vem de quem chama). Ele só roda dentro da mesa, depois do DeskGate: o ADM já foi
 * confirmado. Se a consulta da sessão da Premium cai fora do ar, a frase de indisponível fica na mesa (sem ADM
 * confirmado, o DeskGate da página continua mostrando o 404; etapa 8, D18).
 */
export function LivePremiumGate({
  state,
  children,
}: {
  state: ReturnType<typeof usePlayerPortalAdmin>;
  children: ReactNode;
}) {
  if (state.status === 'loading') {
    return (
      <PremiumGateScreen
        access="owner"
        title="VERIFICANDO ACESSO…"
        text="Conferindo as permissões do Hub."
      />
    );
  }

  if (state.status === 'unavailable') {
    return (
      <PremiumGateScreen
        access="owner"
        title="ACESSO INDISPONÍVEL"
        text="A Central Premium está indisponível agora. Nada foi alterado."
      />
    );
  }

  if (
    state.status !== 'admin' ||
    !state.admin.owner ||
    !state.admin.capabilities.includes('central.view')
  ) {
    // A player cannot enumerate administrator modules, even on direct URLs.
    return (
      <PremiumGateScreen
        access="owner"
        title="ENDEREÇO INDISPONÍVEL"
        text="A Central Premium é restrita ao dono autenticado do jogo."
        back
      />
    );
  }

  return (
    <PremiumGateReady access="owner" label="Dono autorizado pelo Hub" busy={false}>
      {children}
    </PremiumGateReady>
  );
}

export function PremiumStagingSessionGate({
  access,
  children,
}: {
  access: PremiumStageRole;
  children: ReactNode;
}) {
  if (currentPremiumManualUiMode() === 'local') {
    return <LivePremiumOwnerGate>{children}</LivePremiumOwnerGate>;
  }
  return <IsolatedPreviewPremiumGate access={access}>{children}</IsolatedPreviewPremiumGate>;
}

function IsolatedPreviewPremiumGate({
  access,
  children,
}: {
  access: PremiumStageRole;
  children: ReactNode;
}) {
  const announce = useDeskAnnounce();
  const [state, setState] = useState<GateState>({ status: 'loading' });
  const [ticket, setTicket] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const loginTicket = premiumTicketFromInput(
    ticket,
    typeof window === 'undefined' ? '' : window.location.origin,
  );

  useEffect(() => {
    let mounted = true;
    void readPremiumStageSession(access)
      .then((result) => {
        if (mounted) setState(result);
      })
      .catch(() => {
        if (mounted) setState({ status: 'unavailable' });
      });
    return () => {
      mounted = false;
    };
  }, [access]);

  // na mesa o erro é lido uma vez pela região única (na loja, o alerta de hoje)
  const fail = (text: string) => {
    setError(text);
    announce(text);
  };

  const exchange = async () => {
    if (busy || loginTicket === null) return;
    setBusy(true);
    setError('');
    try {
      const result = await exchangePremiumStageTicket(loginTicket);
      setTicket('');
      if (result === 'unavailable') {
        setState({ status: 'unavailable' });
      } else if (result === 'invalid') {
        fail('Ticket inválido, usado ou expirado. Use somente um ticket do servidor de testes.');
      } else {
        setState(await readPremiumStageSession(access));
      }
    } catch {
      fail('Falha de conexão. Nenhuma sessão foi confirmada.');
    } finally {
      setBusy(false);
    }
  };
  const leave = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await signOutPremiumStage();
      setState({ status: 'unauthenticated' });
      setTicket('');
    } catch {
      fail('Não foi possível encerrar a sessão de testes.');
    } finally {
      setBusy(false);
    }
  };

  if (state.status === 'ready') {
    return (
      <PremiumGateReady
        access={access}
        label={premiumSessionLabel(state.label, access)}
        busy={busy}
        onLeave={() => void leave()}
        error={error || undefined}
      >
        {children}
      </PremiumGateReady>
    );
  }

  const text =
    state.status === 'loading'
      ? 'Verificando uma sessão exclusiva do ambiente de testes…'
      : state.status === 'unavailable'
        ? 'O servidor de testes não está ligado ou não responde. Nenhuma entrega ou aprovação de pagamento foi feita.'
        : state.status === 'forbidden'
          ? 'Esta sessão não tem a permissão de proprietário exigida.'
          : 'A sessão do jogo real não funciona aqui. Entre apenas com um ticket temporário emitido pelo servidor de testes.';
  const login = state.status !== 'loading' && state.status !== 'unavailable';

  return (
    <PremiumGateScreen
      access={access}
      title="ACESSO DE TESTES"
      text={text}
      error={error || undefined}
      form={
        login
          ? {
              ticket,
              busy,
              canSubmit: loginTicket !== null,
              onTicket: setTicket,
              onSubmit: () => void exchange(),
            }
          : undefined
      }
    />
  );
}

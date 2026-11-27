import { useId } from 'react';
import { PlateText } from '../../console/PlateText';
import {
  currentPremiumManualUiMode,
  type PremiumManualUiMode,
} from '../../player-api/premiumManualUiMode';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import {
  DESK_MODULES,
  type DeskAccess,
  type DeskModule,
  deskModuleState,
  premiumEntry,
} from '../../professor/deskModules';
import {
  deskTrainerName,
  PREMIUM_ICON,
  ProfessorDesk,
  permissionsLabel,
} from '../../professor/ProfessorDesk';

function ModuleCard({ module, access }: { module: DeskModule; access: DeskAccess }) {
  const ids = useId();
  const state = deskModuleState(module, access);
  const open = state.available && state.href !== null;
  const content = (
    <>
      <span className="pd-card-head">
        <img className="pd-icon" src={module.icon} width={32} height={32} alt="" />
        <span className="pd-card-name" id={`${ids}-name`}>
          <PlateText text={module.name} />
        </span>
        <span className={open ? 'pd-card-state is-open' : 'pd-card-state'}>
          <PlateText text={open ? 'LIBERADO' : 'SEM ACESSO'} />
        </span>
      </span>
      <span className="pd-card-detail">{module.detail}</span>
      <span className="pd-card-foot">
        <span className="pd-card-grants">
          {module.id === 'guide'
            ? 'Guia da equipe'
            : module.id === 'security' && open
              ? 'Só o dono'
              : open
                ? permissionsLabel(state.grants)
                : null}
        </span>
        {open ? (
          <span className="pd-card-cta" id={`${ids}-cta`}>
            <PlateText text={module.cta} />
          </span>
        ) : null}
      </span>
    </>
  );
  return (
    <li>
      {open && state.href ? (
        <a className="pd-card" href={state.href} aria-labelledby={`${ids}-name ${ids}-cta`}>
          {content}
        </a>
      ) : (
        <div className="pd-card is-closed">{content}</div>
      )}
    </li>
  );
}

/** O conteúdo de `/admin`: boas-vindas e os cartões dos módulos (os cartões já são o menu no celular). */
export function AdminHome({
  access,
  trainerName,
  premiumMode,
}: {
  access: DeskAccess;
  trainerName: string | null;
  premiumMode: PremiumManualUiMode;
}) {
  const premium = premiumEntry(access, premiumMode);
  return (
    <>
      <DeskPanel title="BOAS-VINDAS">
        <p className="pd-welcome-hello">Olá, {deskTrainerName(trainerName)}.</p>
        <p className="pd-welcome-text">
          A Central mostra apenas os módulos e ações liberados para esta conta.
        </p>
      </DeskPanel>
      <section aria-label="Módulos da Central">
        <ul className="pd-cards">
          {DESK_MODULES.map((module) => (
            <ModuleCard key={module.id} module={module} access={access} />
          ))}
          {premium ? (
            <li>
              <a
                className="pd-card"
                href={premium.href}
                aria-labelledby="pd-card-premium-name pd-card-premium-cta"
              >
                <span className="pd-card-head">
                  <img className="pd-icon" src={PREMIUM_ICON} width={32} height={32} alt="" />
                  <span className="pd-card-name" id="pd-card-premium-name">
                    <PlateText text="CENTRAL PREMIUM" />
                  </span>
                  <span className="pd-card-state is-open">
                    <PlateText text={premium.badge} />
                  </span>
                </span>
                <span className="pd-card-detail">
                  Entregas manuais de gamepasses e suporte. Sem confirmação de pagamento.
                </span>
                <span className="pd-card-foot">
                  <span className="pd-card-grants">Só o dono</span>
                  <span className="pd-card-cta" id="pd-card-premium-cta">
                    <PlateText text="ABRIR PREMIUM" />
                  </span>
                </span>
              </a>
            </li>
          ) : null}
        </ul>
      </section>
    </>
  );
}

export function AdminPage() {
  const { state, trainerName } = useDeskAccess();
  return (
    <DeskGate state={state} allowed={state.status === 'admin'} loadingLabel="ABRINDO…">
      {state.status === 'admin' ? (
        <ProfessorDesk
          module="home"
          title="INÍCIO"
          access={state.admin}
          trainerName={trainerName}
          menuOnPhone={false}
        >
          <AdminHome
            access={state.admin}
            trainerName={trainerName}
            premiumMode={currentPremiumManualUiMode()}
          />
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}

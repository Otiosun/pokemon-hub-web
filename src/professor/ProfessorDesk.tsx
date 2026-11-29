import type { ReactNode } from 'react';
import { PlateText } from '../console/PlateText';
import { currentPremiumManualUiMode } from '../player-api/premiumManualUiMode';
import { DeskFm } from './DeskFm';
import { DeskStatusProvider } from './DeskStatus';
import {
  type activeDeskModule,
  DESK_MODULES,
  type DeskAccess,
  type DeskModule,
  deskModuleState,
  premiumEntry,
} from './deskModules';
import './admin.css';

/** Pokémon e Mundo e Batalha moram na ficha do jogador: levam à lista e nunca ficam ativos no menu. */
const BY_PLAYER: ReadonlySet<DeskModule['id']> = new Set(['pokemon', 'world']);

export const PREMIUM_ICON = '/assets/console/icons/ball-great.png';

export function permissionsLabel(n: number): string {
  return n === 1 ? '1 permissão' : `${n} permissões`;
}

/** Nome de quem está logado; sem nome aprovado, um texto neutro (nunca "null" nem o ID). */
export function deskTrainerName(name: string | null): string {
  const clean = name?.trim() ?? '';
  return clean === '' ? 'Treinador sem nome' : clean;
}

/** O nome do módulo aberto, em texto comum ("Jogadores", "Mundo e batalha"), para o resumo do menu no celular. */
function activeName(module: ReturnType<typeof activeDeskModule>): string | null {
  if (module === null) return null;
  if (module === 'home') return 'Início';
  if (module === 'premium') return 'Premium';
  if (BY_PLAYER.has(module)) return null;
  const name = DESK_MODULES.find((entry) => entry.id === module)?.name;
  if (!name) return null;
  const lower = name.toLocaleLowerCase('pt-BR');
  return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1);
}

function DeskIcon({ src }: { src: string }) {
  return <img className="pd-icon" src={src} width={32} height={32} alt="" />;
}

function DeskMenu({
  module,
  access,
  phone,
}: {
  module: ReturnType<typeof activeDeskModule>;
  access: DeskAccess;
  phone: boolean;
}) {
  const premium = premiumEntry(access, currentPremiumManualUiMode());
  return (
    <nav className="pd-nav" aria-label="Módulos da Central" data-menu-phone={phone ? 'on' : 'off'}>
      {/* No celular: um <details> nativo fechado (MÓDULOS + o módulo aberto). No computador o CSS o deixa sempre
          aberto e sem o resumo; a lista é uma só. */}
      <details className="pd-nav-fold">
        <summary className="pd-nav-summary">
          <span className="pd-nav-summary-plate">
            <PlateText text="MÓDULOS" />
          </span>
          {activeName(module) ? (
            <span className="pd-nav-summary-now">{activeName(module)}</span>
          ) : null}
        </summary>
        <ul className="pd-nav-list">
          <li>
            <a
              className={module === 'home' ? 'pd-nav-item is-active' : 'pd-nav-item'}
              href="/admin"
              aria-current={module === 'home' ? 'page' : undefined}
            >
              {/* a lente da placa, no lugar do ícone: o começo da Central */}
              <span className="pd-nav-home" aria-hidden="true">
                <span className="pd-lens" />
              </span>
              <span className="pd-nav-text">
                <span className="pd-nav-name">
                  <PlateText text="INÍCIO" />
                </span>
              </span>
            </a>
          </li>
          {DESK_MODULES.map((entry) => {
            const state = deskModuleState(entry, access);
            const byPlayer = BY_PLAYER.has(entry.id);
            const active = !byPlayer && module === entry.id;
            const name = (
              <span className="pd-nav-name">
                <PlateText text={entry.name} />
              </span>
            );
            if (!state.available || state.href === null) {
              return (
                <li key={entry.id}>
                  <span className="pd-nav-item is-closed">
                    <DeskIcon src={entry.icon} />
                    <span className="pd-nav-text">
                      {name}
                      <span className="pd-nav-note">sem acesso</span>
                    </span>
                  </span>
                </li>
              );
            }
            return (
              <li key={entry.id}>
                <a
                  className={active ? 'pd-nav-item is-active' : 'pd-nav-item'}
                  href={state.href}
                  aria-current={active ? 'page' : undefined}
                >
                  <DeskIcon src={entry.icon} />
                  <span className="pd-nav-text">
                    {name}
                    {byPlayer ? <span className="pd-nav-note">pelo jogador</span> : null}
                  </span>
                </a>
              </li>
            );
          })}
          {premium ? (
            <li>
              <a
                className={module === 'premium' ? 'pd-nav-item is-active' : 'pd-nav-item'}
                href={premium.href}
                aria-current={module === 'premium' ? 'page' : undefined}
              >
                <DeskIcon src={PREMIUM_ICON} />
                <span className="pd-nav-text">
                  <span className="pd-nav-name">
                    <PlateText text="PREMIUM" />
                  </span>
                  <span className="pd-nav-note">
                    {premium.badge === 'AO VIVO' ? 'ao vivo' : 'testes'}
                  </span>
                </span>
              </a>
            </li>
          ) : null}
        </ul>
      </details>
    </nav>
  );
}

/**
 * A mesa da Central do Professor (DA §5 "ADM"): cabeçalho branco, menu lateral fixo dos 8 módulos (+ Premium) e o
 * conteúdo em painéis sobre a mesa creme. Pura: quem chama traz o acesso e o nome (sem hooks de rede aqui).
 */
export function ProfessorDesk({
  module,
  title,
  access,
  trainerName,
  children,
  menuOnPhone = true,
}: {
  module: ReturnType<typeof activeDeskModule>;
  /** A placa h1 da página; sem ela, a própria página traz o seu h1 (a ficha do jogador usa o nome). */
  title?: string | undefined;
  access: DeskAccess;
  trainerName: string | null;
  children: ReactNode;
  menuOnPhone?: boolean;
}) {
  return (
    <DeskStatusProvider>
      <div className="pd" data-desk="">
        <a className="pd-skip" href="#pd-main">
          Pular para o conteúdo
        </a>
        <header className="pd-head">
          <a className="pd-brand" href="/admin">
            <span className="pd-lens" aria-hidden="true" />
            <span className="pd-plate">
              <PlateText text="CENTRAL DO PROFESSOR" />
            </span>
          </a>
          <div className="pd-who">
            <strong className="pd-who-name">{deskTrainerName(trainerName)}</strong>
            <span className="pd-seal">
              <PlateText text={access.owner ? 'DONO' : 'EQUIPE'} />
            </span>
            <span className="pd-who-grants">{permissionsLabel(access.capabilities.length)}</span>
          </div>
          <div className="pd-head-end">
            <DeskFm />
            <a className="pd-back" href="/jornada">
              <span aria-hidden="true">◀</span>
              <span>
                <PlateText text="VOLTAR AO HUB" />
              </span>
            </a>
          </div>
        </header>
        <div className="pd-body">
          <DeskMenu module={module} access={access} phone={menuOnPhone} />
          <main className="pd-main" id="pd-main" tabIndex={-1}>
            {title ? (
              <h1 className="pd-title">
                <PlateText text={title} />
              </h1>
            ) : null}
            {children}
          </main>
        </div>
      </div>
    </DeskStatusProvider>
  );
}

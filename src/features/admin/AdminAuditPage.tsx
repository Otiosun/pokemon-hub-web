import { useEffect, useMemo, useState } from 'react';
import { PlateText } from '../../console/PlateText';
import {
  type AdminAuditEntry,
  type AdminAuditStatus,
  getAdminAudit,
} from '../../player-api/playerPortalAdminAuditClient';
import {
  ATTENTION_STATUSES,
  auditCountText,
  filterAudit,
  operationLabel,
  riskLabel,
  STATUS_LABELS,
  statusLabel,
  targetLabel,
} from '../../professor/audit/auditView';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { deskDate } from '../../professor/deskLabels';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import '../../professor/admin.css';

type AuditLoad = 'loading' | 'ready' | 'error' | 'forbidden';
type StatusFilter = AdminAuditStatus | 'ALL';

const LOADING_GATE = { status: 'loading', admin: null } as const;

/* ── FILTROS ─────────────────────────────────────────────────────────────── */

export type AuditFiltersProps = {
  query: string;
  status: StatusFilter;
  onQuery(query: string): void;
  onStatus(status: StatusFilter): void;
};

export function AuditFilters({ query, status, onQuery, onStatus }: AuditFiltersProps) {
  return (
    <DeskPanel title="FILTROS">
      <div className="pd-audit-filters">
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="BUSCAR" />
          </span>
          <input
            className="pd-input"
            type="search"
            value={query}
            maxLength={80}
            placeholder="Ação, administrador ou motivo"
            onChange={(event) => onQuery(event.target.value)}
          />
        </label>
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="SITUAÇÃO" />
          </span>
          <select
            className="pd-input"
            value={status}
            onChange={(event) => onStatus(event.target.value as StatusFilter)}
          >
            <option value="ALL">Todas as situações</option>
            {Object.entries(STATUS_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </DeskPanel>
  );
}

/* ── REGISTROS ───────────────────────────────────────────────────────────── */

export type AuditListProps = {
  entries: readonly AdminAuditEntry[];
  total: number;
  /** algum filtro está aplicado (muda a frase do vazio) */
  filtered: boolean;
};

export function auditEmptyText(filtered: boolean): string {
  return filtered ? 'Nenhum registro com esse filtro.' : 'Nenhum registro ainda.';
}

export function AuditList({ entries, total, filtered }: AuditListProps) {
  return (
    <DeskPanel title="REGISTROS" note={auditCountText(entries.length, total)}>
      {entries.length === 0 ? (
        <p className="pd-empty">{auditEmptyText(filtered)}</p>
      ) : (
        <ol className="pd-audit">
          {entries.map((entry) => (
            <li className="pd-audit-entry" key={entry.operationId}>
              <div className="pd-audit-top">
                <span
                  className="pd-seal pd-audit-status"
                  data-tone={ATTENTION_STATUSES.has(entry.status) ? 'attention' : undefined}
                >
                  <PlateText text={statusLabel(entry.status)} />
                </span>
                <time className="pd-audit-when" dateTime={entry.createdAt}>
                  {deskDate(entry.createdAt)}
                </time>
              </div>
              <dl className="pd-audit-facts">
                <div className="pd-audit-fact">
                  <dt>O quê</dt>
                  <dd>{operationLabel(entry.operationType)}</dd>
                </div>
                <div className="pd-audit-fact">
                  <dt>Quem</dt>
                  <dd className="pd-wrap">{entry.actorDisplayName}</dd>
                </div>
                <div className="pd-audit-fact">
                  <dt>Alvo</dt>
                  <dd>{targetLabel(entry.targetType)}</dd>
                </div>
                <div className="pd-audit-fact">
                  <dt>Risco</dt>
                  <dd>{riskLabel(entry.riskTier)}</dd>
                </div>
              </dl>
              <p className="pd-audit-reason pd-wrap">
                <span className="pd-audit-reason-label">Motivo</span>
                {entry.reason?.trim() || 'Sem motivo registrado.'}
              </p>
            </li>
          ))}
        </ol>
      )}
    </DeskPanel>
  );
}

/* ── a página ────────────────────────────────────────────────────────────── */

/** Mora dentro da mesa para anunciar a contagem na região única dela. */
function AuditDesk({ entries }: { entries: readonly AdminAuditEntry[] }) {
  const announce = useDeskAnnounce();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('ALL');
  const filtered = useMemo(() => filterAudit(entries, query, status), [entries, query, status]);
  const filtering = query.trim() !== '' || status !== 'ALL';

  // a contagem é anunciada quando muda (digitar sem mudar o resultado não repete a frase)
  useEffect(() => {
    announce(
      filtered.length === 0
        ? auditEmptyText(filtering)
        : auditCountText(filtered.length, entries.length),
    );
  }, [filtered.length, entries.length, filtering, announce]);

  return (
    <div className="pd-audit-desk">
      <AuditFilters query={query} status={status} onQuery={setQuery} onStatus={setStatus} />
      <AuditList entries={filtered} total={entries.length} filtered={filtering} />
    </div>
  );
}

export function AdminAuditPage() {
  const { state: admin, trainerName } = useDeskAccess();
  const canRead = admin.status === 'admin' && admin.admin.capabilities.includes('audit.read');
  const [entries, setEntries] = useState<AdminAuditEntry[]>([]);
  const [loadState, setLoadState] = useState<AuditLoad>('loading');

  useEffect(() => {
    if (admin.status === 'loading') return;
    if (!canRead) {
      setLoadState('forbidden');
      return;
    }
    let active = true;
    setLoadState('loading');
    void getAdminAudit(100)
      .then((result) => {
        if (!active) return;
        if (result.status !== 'ok') {
          setLoadState('forbidden');
          return;
        }
        setEntries(result.entries);
        setLoadState('ready');
      })
      .catch(() => {
        if (active) setLoadState('error');
      });
    return () => {
      active = false;
    };
  }, [admin.status, canRead]);

  // enquanto a auditoria carrega, a mesma tela neutra do portão (um 403 vira o 404 sem a mesa piscar antes)
  const gateState = canRead && loadState === 'loading' ? LOADING_GATE : admin;

  return (
    <DeskGate
      state={gateState}
      allowed={canRead && loadState !== 'forbidden'}
      loadingLabel="ABRINDO…"
    >
      {admin.status === 'admin' ? (
        <ProfessorDesk
          module="audit"
          title="AUDITORIA"
          access={admin.admin}
          trainerName={trainerName}
        >
          <p className="pd-lead">
            Quem fez, o que fez, quando fez e qual motivo foi registrado nas últimas 100 ações.
          </p>
          {loadState === 'error' ? (
            <p className="pd-phrase" data-tone="error">
              Não foi possível carregar a auditoria. Atualize a página para tentar de novo.
            </p>
          ) : (
            <AuditDesk entries={entries} />
          )}
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}

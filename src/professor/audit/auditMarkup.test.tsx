import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AuditFilters, AuditList, type AuditListProps } from '../../features/admin/AdminAuditPage';
import type {
  AdminAuditEntry,
  AdminAuditStatus,
} from '../../player-api/playerPortalAdminAuditClient';
import {
  auditCountText,
  filterAudit,
  operationLabel,
  RISK_LABELS,
  riskLabel,
  STATUS_LABELS,
  targetLabel,
} from './auditView';

const sources = import.meta.glob(
  [
    '/src/features/admin/AdminAuditPage.tsx',
    '/src/features/admin/*.css',
    '/src/professor/admin.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const source = sources['/src/features/admin/AdminAuditPage.tsx'] ?? '';
const css = sources['/src/professor/admin.css'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const uid = (p: string, n: number) => `${p}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const noop = () => undefined;

const STATUSES = Object.keys(STATUS_LABELS) as AdminAuditStatus[];
const OPERATIONS: [string, string][] = [
  ['wallet.adjust', 'PLAYER'],
  ['pokemon.create', 'POKEMON'],
  ['content.release.publish', 'CONTENT_RELEASE'],
  ['content.draft.replace', 'CONTENT_RESOURCE'],
  ['batch.execute.low_risk', 'BATCH'],
  ['pokemon.roster.move', 'POKEMON'],
  ['operacao.futura.desconhecida', 'GALAXIA_DISTANTE'],
  ['battle.force_cancel', 'BATTLE'],
];

function entry(i: number): AdminAuditEntry {
  const [operationType, targetType] = OPERATIONS[i % OPERATIONS.length] ?? ['x', 'y'];
  return {
    operationId: uid('aa', i + 1),
    operationType,
    actorDisplayName: i % 3 === 0 ? 'Marisol Teste' : 'Teodoro Prova',
    targetType,
    riskTier: (i % 5) as AdminAuditEntry['riskTier'],
    status: STATUSES[i % STATUSES.length] ?? 'APPLIED',
    reason: i === 2 ? 'M'.repeat(2000) : i % 5 === 4 ? null : `Motivo de teste ${i + 1}`,
    createdAt: new Date(Date.UTC(2026, 10, 5, 9, 5) - i * 3_600_000).toISOString(),
    appliedAt: null,
  };
}

const FORTY = Array.from({ length: 40 }, (_, i) => entry(i));

function list(over: Partial<AuditListProps> = {}) {
  return renderToStaticMarkup(
    <AuditList entries={FORTY} total={FORTY.length} filtered={false} {...over} />,
  );
}

describe('auditoria · rótulos', () => {
  it('operação, alvo e risco em português; nada de chave crua', () => {
    expect(operationLabel('content.release.publish')).toBe('Publicação de versão');
    expect(operationLabel('content.release.validate')).toBe('Validação de versão');
    expect(operationLabel('content.draft.create')).toBe('Criação de conteúdo no rascunho');
    expect(operationLabel('wallet.adjust')).toBe('Ajuste de dinheiro');
    expect(operationLabel('operacao.futura.desconhecida')).toBe('Outra operação');
    expect(targetLabel('CONTENT_RELEASE')).toBe('Versão de conteúdo');
    expect(targetLabel('GALAXIA_DISTANTE')).toBe('Outro alvo');
    expect(riskLabel(1)).toBe('Leve');
    expect(riskLabel(9)).toBe('Não informado');
    expect(RISK_LABELS).toEqual(['Consulta', 'Leve', 'Moderada', 'Sensível', 'Crítica']);
    for (const [op, target] of OPERATIONS) {
      expect(operationLabel(op)).not.toMatch(/[._]|release|draft/i);
      expect(targetLabel(target)).not.toMatch(/[._]|release/i);
    }
  });

  it('o filtro procura no texto humano e na situação (como hoje)', () => {
    expect(filterAudit(FORTY, '', 'ALL')).toHaveLength(40);
    expect(
      filterAudit(FORTY, 'marisol', 'ALL').every((e) => e.actorDisplayName === 'Marisol Teste'),
    ).toBe(true);
    expect(filterAudit(FORTY, '', 'APPLIED').every((e) => e.status === 'APPLIED')).toBe(true);
    expect(filterAudit(FORTY, 'publicação de versão', 'ALL').length).toBeGreaterThan(0);
    expect(filterAudit(FORTY, 'content.release', 'ALL')).toHaveLength(0);
  });

  it('contagem com singular e plural', () => {
    expect(auditCountText(1, 1)).toBe('Exibindo 1 de 1 registro.');
    expect(auditCountText(3, 40)).toBe('Exibindo 3 de 40 registros.');
  });
});

describe('auditoria · marcação', () => {
  it('40 registros sem UUID, sem "_", sem chave x.y e sem zero à esquerda no texto visível', () => {
    const html = list();
    const text = visible(html);
    expect(html.match(/<li class="pd-audit-entry"/g)).toHaveLength(40);
    expect(text).not.toMatch(UUID);
    expect(text).not.toContain('_');
    expect(text).not.toMatch(/\b[a-z]+\.[a-z_.]+\b/);
    expect(text).not.toMatch(/(^|[\s,(])0\d/);
    expect(text).not.toMatch(/release/i);
    expect(text).toContain('Publicação de versão');
    expect(text).toContain('Outra operação');
    expect(text).toContain('Outro alvo');
    expect(text).toContain('Sem motivo registrado.');
    expect(html).toContain('dateTime="');
  });

  it('o motivo de 2000 letras quebra (pd-wrap) e nada de status/aria-live nos painéis', () => {
    const html = list();
    expect(html).toContain('M'.repeat(2000));
    expect(html).toMatch(/class="pd-audit-reason pd-wrap"/);
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
  });

  it('vazio: com filtro, a frase do brief; sem filtro, "ainda"', () => {
    expect(visible(list({ entries: [], filtered: true }))).toContain(
      'Nenhum registro com esse filtro.',
    );
    const none = visible(list({ entries: [], total: 0 }));
    expect(none).toContain('Nenhum registro ainda.');
    expect(none).not.toContain('filtro.');
  });

  it('filtros: busca e situação com os rótulos', () => {
    const html = renderToStaticMarkup(
      <AuditFilters query="" status="ALL" onQuery={noop} onStatus={noop} />,
    );
    expect(html).toContain('type="search"');
    expect(html).toContain('maxLength="80"');
    for (const label of Object.values(STATUS_LABELS)) expect(html).toContain(`>${label}</option>`);
    expect(html).toContain('Todas as situações');
  });
});

describe('auditoria · contrato com o código', () => {
  it('a mesma chamada e o mesmo portão de hoje', () => {
    expect(source).toContain('getAdminAudit(100)');
    expect(source).toContain("admin.admin.capabilities.includes('audit.read')");
    expect(source).toMatch(/<DeskGate[\s\S]*allowed=\{canRead && loadState !== 'forbidden'\}/);
    expect(source).not.toContain('HiddenAdminRoute');
    expect(source).toContain('useDeskAnnounce');
    expect(source).toContain('auditCountText(');
    expect(source).toContain("const filtering = query.trim() !== '' || status !== 'ALL';");
    expect(source).toContain('auditEmptyText(filtering)');
  });

  it('o CSS antigo foi apagado; a lista vira cartão no celular', () => {
    expect(Object.keys(sources)).not.toContain('/src/features/admin/admin-audit.css');
    expect(source).not.toContain('admin-audit.css');
    expect(css).toContain('auditoria (/admin/audit)');
    expect(css).toContain('celular (< 900px): auditoria');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  ContentAdvanced,
  type ContentAdvancedProps,
  ContentReleaseList,
  ContentReleasePanel,
  type ContentReleasePanelProps,
} from '../../features/admin/AdminContentPage';
import type { AdminRewardCatalogRelease } from '../../player-api/playerPortalAdminRewardCatalogClient';
import { releaseStatusLabel } from '../deskLabels';
import { prettyTemplate, RESOURCE_KINDS, releaseNumber } from './contentView';

const sources = import.meta.glob(
  [
    '/src/features/admin/AdminContentPage.tsx',
    '/src/features/admin/*.css',
    '/src/professor/admin.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const source = sources['/src/features/admin/AdminContentPage.tsx'] ?? '';
const css = sources['/src/professor/admin.css'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const uid = (p: string, n: number) => `${p}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const noop = () => undefined;
const LONG = 'PtolomeuAmbrosioCassiopeiaDalmacioEvaristo'.slice(0, 40);

function release(
  n: number,
  status: AdminRewardCatalogRelease['status'],
  over: Partial<AdminRewardCatalogRelease> = {},
): AdminRewardCatalogRelease {
  return {
    releaseId: uid('c8', n),
    releaseNo: String(n),
    name: `Atualização ${n}`,
    status,
    revision: String(n + 4),
    parentReleaseId: null,
    defaultRulesetId: uid('c9', 1),
    active: false,
    createdAt: '2026-11-05T09:05:00.000Z',
    publishedAt: null,
    ...over,
  };
}

const DRAFT = release(3, 'DRAFT', { name: LONG });
const VALIDATED = release(2, 'VALIDATED');
const PUBLISHED = release(1, 'PUBLISHED', {
  active: true,
  publishedAt: '2026-10-01T12:00:00.000Z',
});
const ALL_CAPS = ['content.draft.edit', 'content.validate', 'content.publish'];

function panel(over: Partial<ContentReleasePanelProps> = {}) {
  return renderToStaticMarkup(
    <ContentReleasePanel
      selected={DRAFT}
      capabilities={ALL_CAPS}
      reason=""
      busy={false}
      locked={false}
      feedback={null}
      actionRef={{ current: null }}
      onReason={noop}
      onRun={noop}
      {...over}
    />,
  );
}

function advanced(over: Partial<ContentAdvancedProps> = {}) {
  return renderToStaticMarkup(
    <ContentAdvanced
      selected={DRAFT}
      action="CREATE"
      kind="SPECIES"
      resourceId=""
      json={prettyTemplate('CREATE', 'SPECIES')}
      reason=""
      busy={false}
      locked={false}
      canEdit={true}
      feedback={null}
      onAction={noop}
      onKind={noop}
      onResourceId={noop}
      onJson={noop}
      onReason={noop}
      onApply={noop}
      {...over}
    />,
  );
}

describe('conteúdo · vista', () => {
  it('modelos são objetos JSON e os tipos têm os rótulos de hoje', () => {
    for (const kind of RESOURCE_KINDS) {
      for (const action of ['CREATE', 'REPLACE'] as const) {
        const parsed = JSON.parse(prettyTemplate(action, kind.value)) as unknown;
        expect(typeof parsed).toBe('object');
      }
    }
    expect(RESOURCE_KINDS.map((kind) => kind.label)).toEqual([
      'Espécie',
      'Golpe',
      'Item',
      'Área',
      'Tabela de encontro',
      'Recompensa',
      'Efeito',
    ]);
  });

  it('número da versão sem zero à esquerda; ARCHIVED tem nome', () => {
    expect(releaseNumber('03')).toBe('Versão 3');
    expect(releaseNumber('12')).toBe('Versão 12');
    expect(releaseStatusLabel('ARCHIVED')).toBe('Arquivado');
  });
});

describe('conteúdo · marcação', () => {
  it('lista: nome, situação humana e data; nada de rev., UUID, enum ou "release"', () => {
    const html = renderToStaticMarkup(
      <ContentReleaseList
        releases={[DRAFT, VALIDATED, PUBLISHED]}
        selectedId={DRAFT.releaseId}
        locked={false}
        selectedRef={{ current: null }}
        onSelect={noop}
      />,
    );
    const text = visible(html);
    expect(text).toContain(LONG);
    expect(text).toContain('Versão 3 · Rascunho');
    expect(text).toContain('Versão 2 · Validado');
    expect(text).toContain('Versão 1 · Publicado');
    expect(text).toContain('Publicada em 1 de out');
    expect(text).toContain('Criada em 5 de nov');
    expect(text).toContain('EM USO');
    expect(html).toContain('aria-pressed="true"');
    expect(text).not.toMatch(/rev\.|revis|release|DRAFT|VALIDATED|PUBLISHED/i);
    expect(text).not.toMatch(UUID);
  });

  it('VALIDAR só em Rascunho com content.validate', () => {
    expect(panel()).toContain('VALIDAR');
    expect(panel()).not.toContain('PUBLICAR');
    const without = panel({ capabilities: ['content.draft.edit', 'content.publish'] });
    expect(without).not.toContain('VALIDAR');
    expect(visible(without)).toContain('Sua conta não pode validar versões.');
  });

  it('PUBLICAR só em Validado com content.publish, e vermelho (ação sem volta)', () => {
    const html = panel({ selected: VALIDATED });
    expect(html).toContain('PUBLICAR');
    expect(html).not.toContain('VALIDAR');
    expect(html).toMatch(/class="pd-btn pd-btn-danger"[^>]*>(<[^>]+>)*PUBLICAR/);
    expect(panel({ selected: VALIDATED, capabilities: ['content.validate'] })).not.toContain(
      'PUBLICAR',
    );
  });

  it('versão publicada: nem VALIDAR nem PUBLICAR nem motivo', () => {
    const html = panel({ selected: PUBLISHED });
    expect(html).not.toContain('VALIDAR');
    expect(html).not.toContain('PUBLICAR');
    expect(html).not.toContain('<textarea');
    expect(visible(html)).toContain('Esta versão já foi publicada.');
  });

  it('motivo com 2000, dica, travado sem disabled durante o envio', () => {
    const html = panel({ busy: true, locked: true, reason: 'x'.repeat(2000) });
    expect(html).toContain('maxLength="2000"');
    expect(html).toContain('readOnly=""');
    expect(html).toContain('aria-disabled="true"');
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
  });

  it('modo avançado: <details> fechado, ações CRIAR/SUBSTITUIR/DESATIVAR, tipos, JSON e motivo', () => {
    const html = advanced();
    expect(html).toMatch(/<details class="pd-advanced"(?![^>]*open)/);
    expect(html).toContain('MODO AVANÇADO');
    expect(html).toContain('CRIAR');
    expect(html).toContain('SUBSTITUIR');
    expect(html).toContain('DESATIVAR');
    for (const kind of RESOURCE_KINDS) expect(html).toContain(`>${kind.label}</option>`);
    expect(html).toContain('class="pd-input pd-textarea pd-json"');
    expect(html).toContain('spellCheck="false"');
    expect(html).toContain('APLICAR NO RASCUNHO');
    expect(html).toContain('maxLength="2000"');
    expect(html).not.toContain('ID DO RECURSO');
    const replace = advanced({ action: 'REPLACE' });
    expect(replace).toContain('ID DO RECURSO');
    const deactivate = advanced({ action: 'DEACTIVATE', resourceId: uid('d1', 1) });
    expect(deactivate).not.toContain('pd-json');
    expect(deactivate).toContain('ID DO RECURSO');
  });

  it('modo avançado fora do rascunho: só a frase, sem campos', () => {
    const html = advanced({ selected: VALIDATED });
    expect(visible(html)).toContain('Só versões em rascunho podem ser editadas.');
    expect(html).not.toContain('APLICAR NO RASCUNHO');
    expect(html).not.toContain('<textarea');
  });

  it('modo avançado travado durante o envio: inert + aria-disabled, sem disabled', () => {
    const html = advanced({ busy: true, locked: true });
    expect(html).toMatch(/<fieldset[^>]*aria-disabled="true"[^>]*inert=""/);
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
  });
});

describe('conteúdo · fix 1', () => {
  it('sem content.draft.edit: a frase no lugar do formulário', () => {
    const html = advanced({ canEdit: false });
    expect(visible(html)).toContain('Sua conta não pode editar o rascunho.');
    expect(html).not.toContain('APLICAR NO RASCUNHO');
    expect(html).not.toContain('<textarea');
    expect(html).not.toContain('type="radio"');
  });

  it('um envio do outro painel também trava (sem mudar o nome do botão)', () => {
    const p = panel({ locked: true });
    expect(p).toContain('readOnly=""');
    expect(p).toContain('aria-disabled="true"');
    expect(p).toContain('VALIDAR');
    expect(p).not.toContain('VALIDANDO');
    const a = advanced({ locked: true });
    expect(a).toMatch(/<fieldset[^>]*aria-disabled="true"[^>]*inert=""/);
    expect(a).not.toContain('APLICANDO');
  });

  it('a página trava os dois com busy !== null e mostra o avançado por content.draft.edit', () => {
    expect(source.match(/locked=\{busy !== null\}/g)?.length).toBe(3);
    expect(source).toContain("canEdit={capabilities.includes('content.draft.edit')}");
  });

  it('trocar de versão zera os dois motivos', () => {
    const select = source.slice(
      source.indexOf('const selectRelease'),
      source.indexOf('const openLifecycle'),
    );
    expect(select).toContain("setReason('');");
    expect(select).toContain("setDraftReason('');");
  });

  it('a linha Recurso da confirmação', () => {
    expect(source).toContain("{ term: 'Recurso', value: 'o recurso indicado no modo avançado' }");
  });
});

describe('conteúdo · contrato com o código', () => {
  it('as mesmas chamadas, tipos de operação e revisão de hoje', () => {
    expect(source).toContain('getAdminRewardCatalog()');
    expect(source.match(/runAdminRepairOperation\(\{/g)).toHaveLength(2);
    expect(source.match(/requestId: crypto\.randomUUID\(\),/g)).toHaveLength(2);
    expect(source.match(/expectedRevision: selected\.revision,/g)).toHaveLength(2);
    for (const op of [
      "'content.release.validate'",
      "'content.release.publish'",
      "'content.draft.create'",
      "'content.draft.replace'",
      "'content.draft.deactivate'",
    ]) {
      expect(source).toContain(op);
    }
    expect(source).toContain('input: { releaseId: selected.releaseId },');
    expect(source).toContain(
      '{ releaseId: selected.releaseId, resource: { kind: resourceKind, ...body } }',
    );
    expect(source).toMatch(
      /\{\s*releaseId: selected\.releaseId,\s*resourceId: resourceId\.trim\(\),\s*resource: \{ kind: resourceKind, \.\.\.body \},?\s*\}/,
    );
    expect(source).toContain(
      '{ releaseId: selected.releaseId, resourceKind, resourceId: resourceId.trim() }',
    );
    expect(source).toContain('contentDraftProblem(');
  });

  it('o mesmo portão e as mesmas checagens de hoje', () => {
    expect(source).toMatch(
      /capabilities\.includes\('content\.draft\.edit'\) \|\|\s*capabilities\.includes\('content\.validate'\) \|\|\s*capabilities\.includes\('content\.publish'\)/,
    );
    expect(source).toContain(
      "selected.status === 'DRAFT' && capabilities.includes('content.validate')",
    );
    expect(source).toContain(
      "selected.status === 'VALIDATED' && capabilities.includes('content.publish')",
    );
    expect(source).toMatch(/<DeskGate[\s\S]*allowed=\{canSee\}/);
    expect(source).not.toContain('HiddenAdminRoute');
  });

  it('confirmação única com foto do pedido, trava e sem código cru', () => {
    expect(source.match(/<DeskConfirm/g)).toHaveLength(1);
    expect(source).toMatch(
      /const draft = confirm;\s*setConfirm\(null\);\s*if \(yes\) void send\(draft\);/,
    );
    expect(source).toContain('createActionLatch');
    expect(source).not.toMatch(/\$\{result\.code\}/);
    expect(source).not.toMatch(/[^-]disabled=\{/);
    expect(source).toContain('rejectionText(result.code)');
    const openers = ['openLifecycle', 'openDraft'];
    for (const name of openers) {
      const first = source.slice(source.indexOf(`const ${name} = (`)).split(/\r?\n/)[1] ?? '';
      expect(first.trim(), name).toBe('if (busy !== null) return;');
    }
  });

  it('trocar de versão limpa a confirmação e as mensagens', () => {
    const select = source.slice(
      source.indexOf('const selectRelease'),
      source.indexOf('const openLifecycle'),
    );
    expect(select).toContain('if (busy !== null) return;');
    expect(select).toContain('setConfirm(null);');
    expect(select).toContain('setLifecycleFeedback(null);');
    expect(select).toContain('setDraftFeedback(null);');
  });

  it('o foco não cai no <body> quando VALIDAR some depois do sucesso', () => {
    expect(source).toMatch(/\(actionRef\.current \?\? selectedRef\.current\)\?\.focus\(\)/);
  });

  it('o CSS antigo foi apagado e a seção nova existe', () => {
    expect(Object.keys(sources)).not.toContain('/src/features/admin/admin-content.css');
    expect(source).not.toContain('admin-content.css');
    expect(css).toContain('conteúdo (/admin/content)');
  });
});

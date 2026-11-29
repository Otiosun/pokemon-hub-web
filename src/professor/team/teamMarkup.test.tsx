import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  TeamAddPanel,
  type TeamAddPanelProps,
  TeamList,
  TeamPowersPanel,
  type TeamPowersPanelProps,
  TeamReceptionPanel,
  type TeamReceptionPanelProps,
} from '../../features/admin/AdminTeamPage';
import type { AdminPlayerSearchItem } from '../../player-api/playerPortalAdminPlayersClient';
import type {
  AdminTeamCapability,
  AdminTeamPrincipal,
} from '../../player-api/playerPortalAdminTeamClient';
import { CAPABILITY_KEYS, capabilityLabel } from '../deskLabels';
import {
  categoryFor,
  clearedNowText,
  diffLine,
  groupCapabilities,
  isRegisteredOperation,
  markedNowText,
  powersDiff,
  powersText,
  TEAM_CONFLICT,
  teamFailureText,
} from './teamView';

const sources = import.meta.glob(
  ['/src/features/admin/AdminTeamPage.tsx', '/src/features/admin/*.css'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const source = sources['/src/features/admin/AdminTeamPage.tsx'] ?? '';
const cssFiles = import.meta.glob('/src/professor/admin.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['/src/professor/admin.css'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const KEY = />[a-z_]+\.[a-z_.]+</;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const uid = (p: string, n: number) => `${p}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LONG = 'PtolomeuAmbrosioCassiopeiaDalmacioEvaristo'.slice(0, 40);

const CATALOG: AdminTeamCapability[] = [
  { key: 'central.view', riskTier: 0 },
  { key: 'player.read', riskTier: 0 },
  { key: 'pokemon.archive_remove', riskTier: 2 },
  { key: 'pokemon.archive', riskTier: 2 },
  { key: 'wallet.adjust', riskTier: 2 },
  { key: 'audit.read', riskTier: 1 },
  { key: 'batch.execute.low_risk', riskTier: 2 },
  { key: 'future.capability.unknown', riskTier: 2 },
];

const OWNER: AdminTeamPrincipal = {
  principalId: uid('b1', 1),
  displayName: 'Marisol Teste',
  status: 'ACTIVE',
  owner: true,
  receptionStaff: false,
  revision: '4',
  capabilities: CATALOG.map((c) => c.key),
};
const STAFF: AdminTeamPrincipal = {
  principalId: uid('b1', 2),
  displayName: LONG,
  status: 'ACTIVE',
  owner: false,
  receptionStaff: true,
  revision: '7',
  capabilities: ['player.read', 'future.capability.unknown'],
};
const OFF: AdminTeamPrincipal = {
  principalId: uid('b1', 3),
  displayName: 'Iolanda Ensaio',
  status: 'DISABLED',
  owner: false,
  receptionStaff: false,
  revision: '1',
  capabilities: ['audit.read'],
};

function candidate(n: number, name: string): AdminPlayerSearchItem {
  return {
    playerId: uid('a1', n),
    status: 'ACTIVE',
    trainerName: name,
    originRegionId: null,
    trainerLevel: 12,
    insigniaPoints: '1500',
    areaId: null,
    activeEncounterId: null,
    activeEncounterStatus: null,
    activeBattleId: null,
    activeBattleStatus: null,
    identities: [],
    createdAt: '2026-11-20T10:00:00.000Z',
  };
}

const noop = () => undefined;

function powers(over: Partial<TeamPowersPanelProps> = {}) {
  return renderToStaticMarkup(
    <TeamPowersPanel
      selected={STAFF}
      catalog={CATALOG}
      draft={new Set(STAFF.capabilities)}
      query=""
      reason=""
      saving={false}
      feedback={null}
      onQuery={noop}
      onToggle={noop}
      onApplyFound={noop}
      onReason={noop}
      onSave={noop}
      {...over}
    />,
  );
}

function reception(over: Partial<TeamReceptionPanelProps> = {}) {
  return renderToStaticMarkup(
    <TeamReceptionPanel
      selected={STAFF}
      reason=""
      saving={false}
      feedback={null}
      onReason={noop}
      onToggle={noop}
      {...over}
    />,
  );
}

function add(over: Partial<TeamAddPanelProps> = {}) {
  return renderToStaticMarkup(
    <TeamAddPanel
      query=""
      results={[]}
      playerId=""
      reception={false}
      reason=""
      busy={null}
      feedback={null}
      onQuery={noop}
      onSearch={noop}
      onPick={noop}
      onReception={noop}
      onReason={noop}
      onAdd={noop}
      {...over}
    />,
  );
}

describe('equipe · vista pura', () => {
  it('categorias de hoje', () => {
    expect(categoryFor('central.view')).toBe('ACESSO');
    expect(categoryFor('pokedex.read')).toBe('JOGADORES');
    expect(categoryFor('effects.apply')).toBe('POKÉMON');
    expect(categoryFor('batch.preview')).toBe('ECONOMIA');
    expect(categoryFor('battle.correct_state')).toBe('MUNDO E BATALHA');
    expect(categoryFor('content.publish')).toBe('CONTEÚDO');
    expect(categoryFor('admin_team.manage')).toBe('ADMINISTRAÇÃO');
    expect(categoryFor('future.capability.unknown')).toBe('OUTROS');
  });

  it('a busca casa com a chave ou com o rótulo, na ordem das categorias', () => {
    expect(groupCapabilities(CATALOG, '').map((g) => g.category)).toEqual([
      'ACESSO',
      'JOGADORES',
      'POKÉMON',
      'ECONOMIA',
      'ADMINISTRAÇÃO',
      'OUTROS',
    ]);
    expect(groupCapabilities(CATALOG, 'auditoria').flatMap((g) => g.capabilities)).toEqual([
      { key: 'audit.read', riskTier: 1 },
    ]);
    expect(groupCapabilities(CATALOG, 'wallet').flatMap((g) => g.capabilities)).toHaveLength(1);
  });

  it('quantos entram e saem, em linguagem de gente', () => {
    const diff = powersDiff(
      ['player.read', 'audit.read'],
      new Set(['player.read', 'wallet.adjust']),
    );
    expect(diff).toEqual({ added: ['wallet.adjust'], removed: ['audit.read'] });
    expect(diffLine(diff.added)).toBe('1 poder: Dar ou tirar dinheiro');
    expect(diffLine([])).toBe('Nenhum');
    expect(diffLine(CATALOG.map((c) => c.key))).toMatch(/^8 poderes: .+ e mais 3$/);
    expect(diffLine(CATALOG.map((c) => c.key))).not.toMatch(/[a-z]\.[a-z]/);
    expect(powersText(0)).toBe('0 poderes');
    // na ordem do nome (pt-BR), não da chave
    expect(diffLine(['wallet.adjust', 'audit.read', 'player.read'])).toBe(
      '3 poderes: Dar ou tirar dinheiro, Ver auditoria, Ver jogadores',
    );
  });

  it('recusas sem código; conflito com a frase de hoje', () => {
    expect(teamFailureText('save', { status: 'conflict' })).toBe(TEAM_CONFLICT);
    expect(TEAM_CONFLICT).toBe(
      'As permissões mudaram em outra sessão. Reabra a tela antes de salvar novamente.',
    );
    const text = teamFailureText('add', { status: 'rejected', code: 'MOCK_WRITE_BLOCKED' });
    expect(text).not.toMatch(/MOCK|_/);
    expect(teamFailureText('reception', { status: 'forbidden' })).toBe(
      'Você não possui autorização para alterar a Recepção.',
    );
  });
});

describe('equipe · marcação', () => {
  it('lista: nome, dono protegido, quantos poderes e selo da Recepção, sem UUID nem enum', () => {
    const html = renderToStaticMarkup(
      <TeamList
        principals={[OWNER, STAFF, OFF]}
        selectedId={STAFF.principalId}
        locked={false}
        focusId={null}
        onSelect={noop}
      />,
    );
    const text = visible(html);
    expect(text).toContain('Marisol Teste');
    expect(text).toContain(LONG);
    expect(text).toContain('DONO · PROTEGIDO');
    expect(text).toContain('2 poderes');
    expect(text).toContain('1 poder');
    expect(text).toContain('RECEPÇÃO');
    expect(text).toContain('Desativado');
    expect(text).not.toMatch(/ACTIVE|DISABLED/);
    expect(html).not.toMatch(UUID);
    expect(html).toContain('aria-pressed="true"');
  });

  it('poderes: cada grupo é um <details> com a contagem no resumo (fechado de saída; aberto com busca)', () => {
    const html = powers();
    const groups = html.match(/<details class="pd-team-group"[^>]*>/g) ?? [];
    expect(groups.length).toBeGreaterThan(0);
    for (const tag of groups) expect(tag).not.toContain('open');
    const summary =
      html.match(/<summary class="pd-team-group-head">([\s\S]*?)<\/summary>/)?.[1] ?? '';
    expect(summary).toMatch(/\d+\/\d+/);
    const searching = powers({ query: 'ver' });
    const open = searching.match(/<details class="pd-team-group"[^>]*>/g) ?? [];
    expect(open.length).toBeGreaterThan(0);
    for (const tag of open) expect(tag).toContain('open');
  });

  it('computador: a coluna das pessoas fica presa ao rolar (sticky só a partir de 900px)', () => {
    const desktop = css.slice(css.indexOf('/* ── equipe (/admin/team'));
    expect(desktop).toMatch(
      /@media \(min-width: 900px\) \{\s*\.pd-team-side \{[^}]*position: sticky;[^}]*top: /,
    );
  });

  it('computador: a coluna presa nunca passa da tela (o resto rola dentro dela)', () => {
    const desktop = css.slice(css.indexOf('/* ── equipe (/admin/team'));
    expect(desktop).toMatch(
      /\.pd-team-side \{[^}]*position: sticky;[^}]*max-height: calc\(100vh - 32px\);[^}]*overflow: auto;/,
    );
  });

  it('a borda de cada grupo (e do resumo) é a da tinta, 2px', () => {
    expect(css).toMatch(/\.pd-team-group \{[^}]*border: 2px solid var\(--ink\);/);
  });

  it('poderes: rótulos humanos, nenhuma chave visível, contagem por categoria', () => {
    const html = powers();
    expect(html).not.toMatch(KEY);
    expect(visible(html)).not.toMatch(/\b[a-z_]+\.[a-z_.]+\b/);
    expect(html).toContain('Ver jogadores');
    expect(html).toContain('Permissão nova (sem nome ainda)');
    expect(visible(html)).not.toMatch(/Future|capability|unknown/i);
    // sem busca não há marcar em massa
    expect(html).not.toContain('ENCONTRADOS');
    expect(html).not.toContain('VISÍVEIS');
    expect(html).toContain('SALVAR PODERES');
    expect(visible(html)).toContain('1/1');
    expect(visible(html)).toContain('2 de 8 marcados');
    expect(html).toContain('maxLength="2000"');
    expect(html).toContain('type="search"');
    expect(html).not.toMatch(UUID);
    expect(html).not.toMatch(/role="status"|aria-live/);
  });

  it('com busca: MARCAR/LIMPAR ENCONTRADOS (rótulos curtos, com folga se quebrarem)', () => {
    const html = powers({ query: 'ver' });
    expect(html).toContain('MARCAR ENCONTRADOS');
    expect(html).toContain('LIMPAR ENCONTRADOS');
    expect(html).not.toContain('VISÍVEIS');
    expect(css).toMatch(/\.pd-team-tool-buttons \.pd-btn \{[^}]*padding-block: 8px;/);
  });

  it('o anúncio diz quantos poderes ficaram marcados', () => {
    expect(markedNowText(0)).toBe('0 poderes marcados agora.');
    expect(markedNowText(1)).toBe('1 poder marcado agora.');
    expect(markedNowText(12)).toBe('12 poderes marcados agora.');
  });

  it('"Executar …" ficam no subgrupo "Operações registradas", com a linha de ajuda ligada', () => {
    for (const key of CAPABILITY_KEYS) {
      expect(isRegisteredOperation(key), key).toBe(capabilityLabel(key).startsWith('Executar '));
    }
    const html = powers();
    const ops = html.match(/<fieldset class="pd-team-ops"[^>]*>[\s\S]*?<\/fieldset>/)?.[0] ?? '';
    expect(ops).toContain('Operações registradas');
    expect(ops).toContain('Executar o arquivamento de um Pokémon');
    expect(ops).not.toContain('Arquivar Pokémon de um jogador');
    const help = ops.match(/aria-describedby="([^"]+)"/)?.[1] ?? '';
    expect(help).not.toBe('');
    expect(ops).toContain(`id="${help}"`);
    // o poder principal fica fora do subgrupo, na lista de cima
    expect(html.indexOf('Arquivar Pokémon de um jogador')).toBeLessThan(
      html.indexOf('Operações registradas'),
    );
  });

  it('busca: os grupos abrem uma vez, no começo; depois o toque manda (estado = DOM)', () => {
    const group = source.slice(
      source.indexOf('function TeamGroup('),
      source.indexOf('export type TeamPowersPanelProps'),
    );
    expect(group).toContain('open={open}');
    expect(group).not.toMatch(/open=\{searching \|\|/);
    expect(group).toMatch(/onToggle=\{\(event\) => setOpen\(event\.currentTarget\.open\)\}/);
    expect(group).toMatch(/if \(searching && !wasSearching\) \{?\s*setOpen\(true\)/);
  });

  it('dono selecionado: nenhuma caixa, "Donos são protegidos."', () => {
    const html = powers({ selected: OWNER, draft: new Set(OWNER.capabilities) });
    expect(html).not.toContain('<input type="checkbox"');
    expect(html).toContain('Donos são protegidos.');
    expect(html).not.toContain('SALVAR PODERES');
    expect(html).not.toMatch(KEY);
  });

  it('salvando: o conjunto travado e o botão sem disabled', () => {
    const html = powers({ saving: true });
    expect(html).toMatch(/<fieldset[^>]*aria-disabled="true"[^>]*inert=""/);
    expect(html).toContain('SALVANDO…');
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
  });

  it('conflito mostra a frase de hoje', () => {
    expect(powers({ feedback: { tone: 'error', text: TEAM_CONFLICT } })).toContain(TEAM_CONFLICT);
  });

  it('Recepção: incluir (teal) ou tirar (vermelho), motivo de 2000', () => {
    const inside = reception();
    expect(inside).toContain('TIRAR DA RECEPÇÃO');
    expect(inside).toContain('pd-btn-danger');
    expect(inside).toContain('maxLength="2000"');
    const outside = reception({ selected: OFF });
    expect(outside).toContain('INCLUIR NA RECEPÇÃO');
    expect(outside).toContain('pd-btn-go');
    expect(outside).not.toMatch(/role="status"|aria-live|UUID/);
  });

  it('adicionar: busca, escolha por nome, Recepção, motivo e ADICIONAR', () => {
    const empty = add();
    expect(empty).toContain('type="search"');
    expect(empty).not.toContain('ADICIONAR</');
    const html = add({
      results: [candidate(1, 'Aurora Vento'), candidate(2, LONG)],
      playerId: uid('a1', 1),
    });
    expect(html).toContain('Aurora Vento');
    expect(html).toContain(LONG);
    expect(html).toContain('type="radio"');
    expect(html).toContain('Também atender fichas da Recepção');
    expect(html).toContain('maxLength="2000"');
    expect(html).toContain('ADICIONAR');
    expect(visible(html)).not.toMatch(UUID);
    expect(html).not.toMatch(/<button[^>]*disabled=""/);
  });
});

describe('equipe · contrato com o código', () => {
  it('as mesmas chamadas de hoje', () => {
    expect(source).toContain('getAdminTeam()');
    expect(source).toMatch(
      /replaceAdminTeamCapabilities\(\{\s*principalId: selected\.principalId,\s*capabilities: \[\.\.\.draft\]\.sort\(\),\s*reason: reason\.trim\(\),\s*expectedRevision: selected\.revision,\s*\}\)/,
    );
    expect(source).toMatch(
      /addAdminTeamPrincipal\(\{\s*playerId: addPlayerId,\s*capabilities: \[\],\s*reason: addReason\.trim\(\),\s*receptionStaff: addReception,\s*\}\)/,
    );
    expect(source).toMatch(
      /setAdminTeamReceptionStaff\(\{\s*principalId: selected\.principalId,\s*active: !selected\.receptionStaff,\s*reason: staffReason\.trim\(\),\s*\}\)/,
    );
    expect(source).toContain("searchAdminPlayers({ query, status: 'ACTIVE', limit: 20 })");
  });

  it('só donos, pelo DeskGate; o 403 da equipe também é o 404', () => {
    expect(source).toMatch(/<DeskGate[\s\S]*allowed=\{owner && teamLoad !== 'forbidden'\}/);
    expect(source).toContain("admin.status === 'admin' && admin.admin.owner");
    expect(source).not.toContain('HiddenAdminRoute');
  });

  it('confirmação nas três escritas; sem código cru, sem disabled nativo, sem a chave', () => {
    expect(source.match(/<DeskConfirm/g)).toHaveLength(1);
    expect(source).toMatch(/kind: 'save'/);
    expect(source).toMatch(/kind: 'add'/);
    expect(source).toMatch(/kind: 'reception'/);
    expect(source).not.toMatch(/\$\{result\.code\}/);
    expect(source).not.toMatch(/[^-]disabled=\{/);
    expect(source).not.toContain('{capability.key}</');
    expect(source).toContain('teamSaveProblem(');
  });

  it('cada open* sai cedo durante um envio (e o adicionar também durante a busca)', () => {
    const body = (name: string) =>
      source.slice(source.indexOf(`const ${name} = () => {`)).split(/\r?\n/)[1] ?? '';
    expect(body('openSave').trim()).toBe('if (busy !== null) return;');
    expect(body('openReception').trim()).toBe('if (busy !== null) return;');
    expect(body('openAdd').trim()).toBe('if (busy !== null || searching) return;');
  });

  it('a busca fecha a confirmação de adicionar e, se falhar, limpa a lista e a escolha', () => {
    const search = source.slice(
      source.indexOf('const searchPlayersForAdmin'),
      source.indexOf('const openAdd'),
    );
    expect(search).toContain(
      "setConfirm((current) => (current?.kind === 'add' ? null : current));",
    );
    const failure = search.slice(search.indexOf('} catch {'));
    expect(failure).toMatch(/setAddResults\(\[\]\);\s*setAddPlayerId\(''\);/);
  });

  it('a confirmação guarda uma foto do pedido: o envio só lê o rascunho', () => {
    expect(source).toMatch(
      /const draft = confirm;\s*setConfirm\(null\);\s*if \(yes\) void send\(draft\);/,
    );
    expect(source).toContain(
      'await save(draft.principal, new Set(draft.capabilities), draft.reason);',
    );
    expect(source).toContain('await addAdmin(draft.playerId, draft.reception, draft.reason);');
    expect(source).toContain('await toggleReceptionStaff(draft.principal, draft.reason);');
    expect(source).toMatch(
      /kind: 'save',\s*principal: selected,\s*capabilities: \[\.\.\.draft\]\.sort\(\),\s*reason: reason\.trim\(\),/,
    );
  });

  it('a lista dos que já estão na equipe sai da busca (pelo nome, como hoje)', () => {
    expect(source).toMatch(
      /existingNames\.has\(player\.trainerName\.toLocaleLowerCase\('pt-BR'\)\)/,
    );
  });

  it('o CSS antigo da equipe foi apagado', () => {
    expect(Object.keys(sources)).not.toContain('/src/features/admin/admin-team.css');
    expect(source).not.toContain('admin-team.css');
  });
});

describe('portão r3 — anúncio do LIMPAR', () => {
  it('diz "Limpos." e o total marcado, no singular e no plural', () => {
    expect(clearedNowText(0)).toBe('Limpos. 0 poderes marcados no total.');
    expect(clearedNowText(1)).toBe('Limpos. 1 poder marcado no total.');
    expect(clearedNowText(3)).toBe('Limpos. 3 poderes marcados no total.');
  });
});

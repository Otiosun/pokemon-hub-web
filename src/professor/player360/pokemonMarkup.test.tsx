import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminPokemonGrantAndEffects } from '../../features/admin/AdminPokemonGrantAndEffects';
import {
  AdminPokemonOperations,
  MajorStatusOptions,
} from '../../features/admin/AdminPokemonOperations';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { PokemonTab } from './PokemonTab';
import { EMPTY_PLAYER, FULL_PLAYER } from './player360Fixtures';

const sources = import.meta.glob(
  [
    '/src/features/admin/AdminPokemonOperations.tsx',
    '/src/features/admin/AdminPokemonGrantAndEffects.tsx',
    '/src/features/admin/AdminPlayerDetailPage.tsx',
    '/src/professor/player360/PokemonTab.tsx',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const operations = sources['/src/features/admin/AdminPokemonOperations.tsx'] ?? '';
const grant = sources['/src/features/admin/AdminPokemonGrantAndEffects.tsx'] ?? '';
const detailPage = sources['/src/features/admin/AdminPlayerDetailPage.tsx'] ?? '';
const tab = sources['/src/professor/player360/PokemonTab.tsx'] ?? '';

const everySource = import.meta.glob(['/src/**/*.{ts,tsx}', '!/src/**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
// `BOX` em maiúsculas é código; "Box" (o nome que se lê) passa pela fronteira de palavra e pela caixa
const ENUMS = /\b(ACTIVE|ARCHIVED|TEAM|BOX|BURN|POISON|PARALYSIS|SLEEP|FREEZE|PENDING_\w+)\b/;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const ALL = [
  'player.read',
  'pokemon.create',
  'pokemon.roster.manage',
  'pokemon.edit.mechanics',
  'pokemon.archive_remove',
];

function pieces(capabilities: readonly string[], player: AdminPlayer360 = FULL_PLAYER) {
  return renderToStaticMarkup(
    <PokemonTab player={player}>
      <AdminPokemonOperations
        playerId={player.player.id}
        playerName="Aurora Vento"
        capabilities={capabilities}
        pokemon={player.pokemon}
        onApplied={() => undefined}
      />
      <AdminPokemonGrantAndEffects
        playerId={player.player.id}
        playerName="Aurora Vento"
        capabilities={capabilities}
        pokemon={player.pokemon}
        effects={player.effects}
        onApplied={() => undefined}
      />
    </PokemonTab>,
  );
}

describe('aba Pokémon: a grade de cartões', () => {
  const archived: AdminPlayer360 = {
    ...FULL_PLAYER,
    pokemon: [
      ...FULL_PLAYER.pokemon,
      {
        ...(FULL_PLAYER.pokemon[0] as AdminPlayer360['pokemon'][number]),
        id: 'arquivado-1',
        status: 'ARCHIVED',
        nickname: 'Velho',
        placement: null,
      },
    ],
  };
  const html = renderToStaticMarkup(<PokemonTab player={archived}>{null}</PokemonTab>);
  const text = visible(html);

  it('um cartão por Pokémon, com o sprite pela camada visual (OwnedSprite)', () => {
    expect(html.match(/class="pd-mon"/g)).toHaveLength(5);
    expect(html.match(/class="owned-sprite"/g)).toHaveLength(5);
    expect(tab).toContain('<OwnedSprite pokemon={monSprite(pokemon)} max={2} size={96} />');
    expect(tab).not.toMatch(/<img/);
  });

  it('nome (apelido ou espécie), Nº sem zero, Nv., lugar e o selo SHINY', () => {
    expect(text).toContain('Folha 1');
    expect(text).toContain('Bulbasaur');
    expect(text).toContain('Nº 1');
    expect(text).toContain('Nv. 11');
    expect(text).toContain('Time · espaço 1');
    expect(text).toContain('Box 1 · espaço 1');
    expect(html.match(/pd-mon-shiny/g)).toHaveLength(1);
    expect(text).toContain('SHINY');
    expect(html).not.toContain('#0');
  });

  it('o arquivado fica apagado, por último, e diz que está arquivado', () => {
    expect(html.match(/data-archived=""/g)).toHaveLength(1);
    expect(text).toContain('Arquivado');
    expect(html.lastIndexOf('class="pd-mon"')).toBeLessThan(html.indexOf('data-archived'));
    expect(text.indexOf('Velho')).toBeGreaterThan(text.indexOf('Folha 4'));
  });

  it('sem texto de máquina', () => {
    expect(text).not.toMatch(UUID);
    expect(text).not.toMatch(ENUMS);
    expect(text).not.toMatch(/rev\.|revision/);
  });

  it('ficha sem Pokémon: a frase de vazio', () => {
    const empty = visible(
      renderToStaticMarkup(<PokemonTab player={EMPTY_PLAYER}>{null}</PokemonTab>),
    );
    expect(empty).toContain('Nenhum Pokémon nesta ficha.');
  });
});

describe('aba Pokémon: os três painéis por capacidade', () => {
  it('todas as capacidades: Manutenção, Dar Pokémon e Efeitos', () => {
    const text = visible(pieces(ALL));
    expect(text).toContain('MANUTENÇÃO');
    expect(text).toContain('DAR POKéMON');
    expect(text).toContain('EFEITOS');
  });

  it('só pokemon.create: só Dar Pokémon (nem manutenção, nem efeitos, nem a frase de sem permissão)', () => {
    const html = pieces(['player.read', 'pokemon.create']);
    const text = visible(html);
    expect(text).toContain('DAR POKéMON');
    expect(text).toContain('REVISAR E DAR');
    expect(text).not.toContain('MANUTENÇÃO');
    expect(text).not.toContain('EFEITOS');
    expect(text).not.toContain('não pode');
    expect(html).not.toContain('APLICAR CORREÇÃO');
  });

  it('nenhuma capacidade de Pokémon: uma frase só, nenhum botão de ação', () => {
    const html = pieces(['player.read']);
    expect(visible(html)).toContain('Esta conta não pode mexer nos Pokémon desta ficha.');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('<button');
  });

  it('sem Pokémon ativo: a frase da manutenção, sem formulário de manutenção nem de efeitos', () => {
    const html = pieces(ALL, EMPTY_PLAYER);
    const text = visible(html);
    expect(text).toContain('Não há Pokémon ativo nesta ficha.');
    expect(html).not.toContain('APLICAR CORREÇÃO');
    expect(html).not.toContain('APLICAR EFEITO');
    expect(text).toContain('DAR POKéMON');
  });

  it('manutenção: escolher o Pokémon e as ações por capacidade, sem rev.', () => {
    const html = pieces(ALL);
    const text = visible(html);
    for (const label of ['TIME / BOX', 'NÍVEL / XP', 'PS', 'ESTADO', 'ARQUIVAR']) {
      expect(text).toContain(label);
    }
    expect(text).toContain('Folha 1 · Nº 1 · Nv. 11');
    expect(text).not.toMatch(/rev\.|revision|REVISION/);
    const onlyRoster = visible(pieces(['pokemon.roster.manage']));
    expect(onlyRoster).toContain('TIME / BOX');
    expect(onlyRoster).not.toContain('NÍVEL / XP');
    expect(onlyRoster).not.toContain('ARQUIVAR');
  });

  it('dar Pokémon: os campos de hoje com nomes em português', () => {
    const text = visible(pieces(['pokemon.create']));
    for (const label of [
      'ESPÉCIE / FORMA',
      'NÍVEL',
      'APELIDO',
      'SHINY',
      'GÊNERO',
      'NATUREZA',
      'HABILIDADE',
      'DESTINO',
      'ESPAÇO',
      'MOTIVO',
    ]) {
      expect(text).toContain(label);
    }
    expect(text).not.toMatch(/NICKNAME|NATURE\b|ABILITY|SLOT/);
  });

  it('efeitos: aplicar e remover com motivo; o efeito ativo pelo nome legível', () => {
    const html = pieces(['pokemon.edit.mechanics']);
    const text = visible(html);
    expect(text).toContain('APLICAR EFEITO');
    expect(text).toContain('REMOVER EFEITO');
    expect(text).toContain('Proteção de batalha');
    expect(text).not.toContain('protecao-de-batalha');
    expect(html).toMatch(/pd-btn pd-btn-danger[^"]*"[^>]*>[\s\S]*?REMOVER EFEITO/);
  });

  it('todos os textareas com maxLength 2000; nada de UUID, role="status" nem aria-live', () => {
    const html = pieces(ALL);
    expect(html.match(/<textarea/g)?.length).toBe(html.match(/maxLength="2000"/g)?.length);
    expect(visible(html)).not.toMatch(UUID);
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
    // a placa TIME / BOX é o rótulo aprovado da ação; fora dela, nenhum código
    expect(visible(html).replace('TIME / BOX', '')).not.toMatch(ENUMS);
    expect(visible(html)).toContain('Box');
  });

  it('estados de saúde: BURN e companhia só como value= de <option>', () => {
    const html = renderToStaticMarkup(
      <select>
        <MajorStatusOptions />
      </select>,
    );
    expect(html).toContain('value="BURN"');
    expect(visible(html)).toContain('Queimado');
    expect(visible(html)).not.toMatch(ENUMS);
    expect(html.replace(/value="[A-Z]+"/g, '')).not.toMatch(ENUMS);
    expect(operations).not.toMatch(/>\s*(BURN|POISON|PARALYSIS|SLEEP|FREEZE)\s*</);
  });
});

describe('aba Pokémon: contrato (mesmas chamadas, confirmação e pedido protegido)', () => {
  it('nenhum window.confirm em src/', () => {
    const offenders = Object.entries(everySource)
      .filter(([, code]) => code.includes('window.confirm'))
      .map(([path]) => path);
    expect(offenders).toEqual([]);
  });

  it('os mesmos operationType de hoje', () => {
    expect(grant).toContain("operationType: 'pokemon.create'");
    expect(grant).toContain("operationType: 'pokemon.effect.apply'");
    expect(grant).toContain("operationType: 'pokemon.effect.remove'");
    // os da manutenção saem do workflow (intocado): a peça só chama o montador e o executor
    expect(operations.match(/buildAdminPokemonOperation\(/g)).toHaveLength(1);
    expect(operations.match(/runAdminPokemonOperation\(/g)).toHaveLength(1);
    expect(operations).toContain('capabilityForPokemonAction(action)');
    expect(grant.match(/runAdminPokemonOperation\(/g)).toHaveLength(3);
  });

  it('efeitos com expectedRevision do Pokémon escolhido', () => {
    expect(grant.match(/expectedRevision: selectedPokemon\.revision/g)).toHaveLength(2);
  });

  it('entrega e efeitos: o mesmo pedido volta depois de falha de rede (decisão da etapa 7)', () => {
    // nada de id novo direto no envio: o id vem do guardado ou nasce no primeiro SIM
    expect(grant).not.toContain('requestId: crypto.randomUUID()');
    expect(grant).toContain('const requestId = pendingGrantId ?? crypto.randomUUID();');
    expect(grant).toContain('const requestId = pending ?? crypto.randomUUID();');
    expect(grant.match(/^\s+requestId,$/gm)).toHaveLength(3);
    // a resposta só mexe no pedido guardado se ainda for este
    expect(grant).toContain(
      'setPendingGrantId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur))',
    );
    expect(grant).toContain(
      'setPending((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur))',
    );
    expect(grant.match(/settle\(outcomeOf\(result\)\);/g)).toHaveLength(2);
    expect(grant.match(/settle\('network'\);/g)).toHaveLength(2);
    // cada chamada aos guardados é: zerar, guardar o novo, ou a forma funcional
    const calls = grant.match(/setPending(Grant|Apply|Remove)?(Id)?\([^;]*;/g) ?? [];
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call).toMatch(
        /^setPending(Grant|Apply|Remove)?(Id)?\((null\);|requestId\);|\(cur\) => \(cur === requestId \? nextRequestId\(requestId, outcome\) : cur\)\);)$/,
      );
    }
    // toda edição e troca de alvo zera: 11 campos da entrega, 4 dos efeitos
    expect(grant.match(/clearGrantRequest\(\);/g)).toHaveLength(11);
    expect(grant.match(/clearEffectRequests\(\);/g)).toHaveLength(4);
    // a mensagem de rede padrão, sem o aviso antigo
    expect(grant).toContain("'Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.'");
    expect(grant).not.toContain('Confira a ficha');
    expect(grant).not.toContain('cada envio é uma entrega nova');
  });

  it('a recarga fecha a confirmação aberta do mesmo alvo (etapa 8, D12)', () => {
    expect(operations).toMatch(
      /if \(currentVersion !== fieldsVersion && !submitting\) \{[^}]*setConfirm\(null\);/,
    );
    // nos efeitos, só a confirmação de efeito fecha (a da entrega é de outro alvo)
    expect(grant).toMatch(
      /if \(currentEffectVersion !== effectVersion && !effectBusy\) \{[^}]*setConfirm\(\(cur\) => \(cur\?\.kind === 'grant' \? cur : null\)\);/,
    );
  });

  it('a troca de versão do alvo zera o pedido guardado, nunca durante o envio', () => {
    expect(operations).toMatch(
      /if \(currentVersion !== fieldsVersion && !submitting\) \{[^}]*setPendingRequestId\(null\);[^}]*\}/,
    );
    expect(grant).toMatch(
      /if \(currentEffectVersion !== effectVersion && !effectBusy\) \{[^}]*setPendingApplyId\(null\);[^}]*setPendingRemoveId\(null\);[^}]*\}/,
    );
  });

  it('cada envio passa pela confirmação; arquivar e remover efeito com danger', () => {
    expect(operations).toContain('<DeskConfirm');
    expect(operations).toContain("danger={confirm.action === 'ARCHIVE'}");
    expect(grant.match(/<DeskConfirm/g)).toHaveLength(1);
    expect(grant).toContain("danger={confirm.kind === 'remove'}");
    expect(grant).toContain('grantSummary(');
    expect(operations).toContain('operationSummary(');
    for (const code of [operations, grant]) {
      expect(code).toContain('createActionLatch()');
      expect(code).toMatch(/useRef<ActionLatch \| null>/);
      expect(code).toContain('onAnswer={');
    }
  });

  it('validação antes do diálogo pelas regras de hoje', () => {
    expect(grant).toContain('grantPokemonProblem(');
    // aplicar e remover passam pela mesma regra, com o modo de cada botão
    expect(grant.match(/effectProblem\(/g)).toHaveLength(1);
    expect(grant).toContain("reviewEffect('apply')");
    expect(grant).toContain("reviewEffect('remove')");
  });

  it('manutenção: o ciclo do requestId com settle(), zerado só por edição ou troca de alvo', () => {
    expect(operations).toContain('pendingRequestId ?? crypto.randomUUID()');
    expect(operations).toContain(
      'setPendingRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur))',
    );
    const calls = operations.match(/setPendingRequestId\([^;]*;/g) ?? [];
    for (const call of calls) {
      expect(call).toMatch(
        /^setPendingRequestId\((null\);|requestId\);|\(cur\) => \(cur === requestId \? nextRequestId\(requestId, outcome\) : cur\)\);)$/,
      );
    }
    expect(operations).not.toMatch(/setPendingRequestId\(nextRequestId/);
    expect(
      operations.match(/settle\('(success|rejected|denied|network)'\)/g)?.length,
    ).toBeGreaterThanOrEqual(4);
    expect(operations).toContain("settle('network')");
  });

  it('campos só para ler enquanto o pedido anda (nunca disabled no botão que recebe o foco)', () => {
    for (const code of [operations, grant]) {
      expect(code).toContain('readOnly={');
      expect(code).toContain('aria-disabled={');
      expect(code).not.toMatch(/<button[^>]*\sdisabled=/);
    }
  });

  it('aprovação pendente sem o operationId; recusa pelo rejectionText', () => {
    for (const code of [operations, grant]) {
      expect(code).toContain('Esta operação espera a aprovação de outro administrador.');
      expect(code).toContain('rejectionText(');
      expect(code).not.toContain('result.operationId');
      expect(code).not.toContain('Operação rejeitada:');
      expect(code).not.toContain('role="status"');
      expect(code).not.toContain('aria-live');
    }
  });

  it('a ficha desenha a aba pela PokemonTab e o CSS antigo do Player 360 foi apagado', () => {
    expect(detailPage).toContain('<PokemonTab player={shown}>');
    expect(detailPage).not.toContain('PokemonListPanel');
    expect(import.meta.glob('/src/features/admin/admin-player360.css')).toEqual({});
  });
});

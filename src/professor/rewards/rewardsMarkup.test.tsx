import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  BatchReviewPanel,
  type BatchReviewPanelProps,
  BatchRewardPanel,
  type BatchRewardPanelProps,
  BatchTargetPanel,
  type BatchTargetPanelProps,
  INITIAL_BATCH_FORM,
} from '../../features/admin/AdminBatchRewardsPage';
import type { AdminPlayerSearchItem } from '../../player-api/playerPortalAdminPlayersClient';
import { rewardKindsFor } from './rewardsView';

const sources = import.meta.glob(
  ['/src/features/admin/AdminBatchRewardsPage.tsx', '/src/features/admin/*.css'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const source = sources['/src/features/admin/AdminBatchRewardsPage.tsx'] ?? '';

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const uid = (p: string, n: number) => `${p}000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LONG = 'PtolomeuAmbrosioCassiopeiaDalmacioEvaristo'.slice(0, 40);
const ALL = [
  'batch.preview',
  'batch.execute.low_risk',
  'player.read',
  'progression.adjust',
  'wallet.adjust',
  'economy.read',
  'inventory.adjust',
  'inventory.read',
  'pokedex.seen.grant',
  'pokedex.read',
];

function player(n: number, name: string | null): AdminPlayerSearchItem {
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

const PLAYERS = [player(1, 'Aurora Vento'), player(2, LONG), player(3, null)];

const CATALOG = {
  state: 'idle' as const,
  items: [
    { itemId: uid('c1', 1), slug: 'pocao', displayName: 'Poção', itemKind: 'MEDICINE' },
    { itemId: uid('c1', 2), slug: 'pokebola', displayName: 'Pokébola', itemKind: 'BALL' },
  ],
  currencies: [
    { currencyId: uid('c2', 1), slug: 'moedas', displayName: 'Moedas', allowsNegative: false },
  ],
  species: [
    { speciesId: uid('c3', 1), nationalDex: 1, slug: 'bulbasaur', displayName: 'Bulbasaur' },
    { speciesId: uid('c3', 4), nationalDex: 25, slug: 'pikachu', displayName: 'Pikachu' },
  ],
};

function target(over: Partial<BatchTargetPanelProps> = {}) {
  return renderToStaticMarkup(
    <BatchTargetPanel
      form={INITIAL_BATCH_FORM}
      query=""
      players={PLAYERS}
      searchState="idle"
      locked={false}
      onEdit={() => undefined}
      onQuery={() => undefined}
      onSearch={() => undefined}
      {...over}
    />,
  );
}

function reward(over: Partial<BatchRewardPanelProps> = {}) {
  return renderToStaticMarkup(
    <BatchRewardPanel
      form={INITIAL_BATCH_FORM}
      kinds={rewardKindsFor(ALL)}
      catalog={CATALOG}
      locked={false}
      onEdit={() => undefined}
      {...over}
    />,
  );
}

const REVIEW = {
  players: '3 jogadores',
  reward: '+50 pontos de progressão',
  chunks: '1 lote de até 25 jogadores',
  sample: { names: ['Aurora Vento', LONG], others: 1 },
  danger: false,
};

function review(over: Partial<BatchReviewPanelProps> = {}) {
  return renderToStaticMarkup(
    <BatchReviewPanel
      review={null}
      busy={null}
      sent={false}
      canPrepare
      feedback={null}
      onPrepare={() => undefined}
      onConfirm={() => undefined}
      {...over}
    />,
  );
}

describe('recompensas em massa: marcação', () => {
  it('três painéis numerados sem zero à esquerda', () => {
    expect(visible(target())).toContain('1 · QUEM RECEBE');
    expect(visible(reward())).toContain('2 · RECOMPENSA');
    expect(visible(review())).toContain('3 · REVISAR E ENVIAR');
    for (const html of [target(), reward(), review()]) {
      expect(html).not.toMatch(/0\d · /);
    }
  });

  it('SELECIONADOS: busca e caixas de marcar por nome, nunca o ID', () => {
    const html = target();
    const text = visible(html);
    expect(html).toContain('type="search"');
    expect(html).toContain('maxLength="80"');
    expect(text).toContain('BUSCAR');
    expect(html.match(/type="checkbox"/g)).toHaveLength(3);
    expect(text).toContain('Aurora Vento');
    expect(text).toContain(LONG);
    expect(text).toContain('Treinador sem nome');
    expect(html).not.toMatch(UUID);
    expect(text).toContain('SELECIONADOS');
    expect(text).toContain('POR SITUAÇÃO');
  });

  it('marcados contam no painel', () => {
    const text = visible(
      target({ form: { ...INITIAL_BATCH_FORM, selectedIds: [uid('a1', 1), uid('a1', 2)] } }),
    );
    expect(text).toContain('2 selecionados');
    expect(target({ form: { ...INITIAL_BATCH_FORM, selectedIds: [uid('a1', 1)] } })).toContain(
      'checked=""',
    );
  });

  it('POR SITUAÇÃO: a situação em texto humano, sem caixas de marcar', () => {
    const html = target({ form: { ...INITIAL_BATCH_FORM, targetMode: 'STATUS' } });
    const text = visible(html);
    expect(html).not.toContain('type="checkbox"');
    expect(text).toContain('Ativos');
    expect(text).toContain('Suspensos');
    expect(text).toContain('Arquivados');
    expect(text).not.toMatch(/ACTIVE|SUSPENDED|ARCHIVED/);
  });

  it('BUSCAR carregando continua focável (aria-disabled, nunca disabled)', () => {
    const html = target({ searchState: 'loading' });
    expect(visible(html)).toContain('BUSCANDO…');
    expect(html).toMatch(
      /<button[^>]*aria-disabled="true"[^>]*type="submit"|<button[^>]*type="submit"[^>]*aria-disabled="true"/,
    );
    expect(html).not.toMatch(/\sdisabled=""/);
  });

  it('a busca que falhou mostra a frase', () => {
    expect(visible(target({ searchState: 'error' }))).toContain(
      'Não foi possível consultar os jogadores. Nada foi alterado.',
    );
  });

  it('tipos só com a capacidade; DAR e TIRAR; motivo com 2000', () => {
    const html = reward();
    const text = visible(html);
    for (const label of ['PROGRESSÃO', 'DINHEIRO', 'ITEM', 'POKÉDEX · VISTO', 'DAR', 'TIRAR']) {
      expect(text).toContain(label);
    }
    expect(html).toContain('maxLength="2000"');
    const only = visible(reward({ kinds: rewardKindsFor(['progression.adjust']) }));
    expect(only).not.toContain('DINHEIRO');
  });

  it('item, moeda e espécie pelo nome; Nº sem zero à esquerda', () => {
    const item = visible(reward({ form: { ...INITIAL_BATCH_FORM, rewardKind: 'ITEM' } }));
    expect(item).toContain('Poção');
    expect(item).not.toContain('MEDICINE');
    const wallet = visible(reward({ form: { ...INITIAL_BATCH_FORM, rewardKind: 'WALLET' } }));
    expect(wallet).toContain('Moedas');
    const seen = reward({ form: { ...INITIAL_BATCH_FORM, rewardKind: 'POKEDEX_SEEN' } });
    expect(visible(seen)).toContain('Nº 25 · Pikachu');
    expect(seen).not.toContain('#0');
    expect(visible(seen)).not.toContain('TIRAR');
    expect(visible(seen)).toContain('Visto como shiny');
    expect(visible(seen)).not.toContain('SHINY</');
  });

  it('campos travados durante o envio: inert e aria-disabled no conjunto', () => {
    for (const html of [target({ locked: true }), reward({ locked: true })]) {
      expect(html).toMatch(/<fieldset[^>]*aria-disabled="true"[^>]*inert=""/);
    }
    expect(target()).not.toContain('inert');
  });

  it('sem revisão não há CONFIRMAR E ENVIAR', () => {
    const text = visible(review());
    expect(text).toContain('PREPARAR REVISÃO');
    expect(text).not.toContain('CONFIRMAR E ENVIAR');
  });

  it('com a revisão: quantos, a amostra por nome, os lotes e CONFIRMAR E ENVIAR', () => {
    const text = visible(review({ review: REVIEW }));
    expect(text).toContain('CONFIRMAR E ENVIAR');
    expect(text).toContain('3 jogadores');
    expect(text).toContain('+50 pontos de progressão');
    expect(text).toContain('1 lote de até 25 jogadores');
    expect(text).toContain('Aurora Vento');
    expect(text).toContain(LONG);
    expect(text).toContain('e mais 1');
  });

  it('TIRAR deixa o envio vermelho', () => {
    expect(review({ review: { ...REVIEW, danger: true } })).toContain('pd-btn-danger');
    expect(review({ review: REVIEW })).not.toContain('pd-btn-danger');
  });

  it('durante o envio o botão segura o foco (aria-disabled, nunca disabled)', () => {
    const html = review({ review: REVIEW, busy: 'executing' });
    expect(visible(html)).toContain('ENVIANDO…');
    expect(html).toMatch(/aria-disabled="true"/);
    const prep = review({ busy: 'previewing' });
    expect(visible(prep)).toContain('PREPARANDO…');
    expect(prep).not.toMatch(/\sdisabled=""/);
    // sem o catálogo: PREPARAR continua focável (aria-disabled), nunca disabled
    const blocked = review({ canPrepare: false });
    expect(blocked).toMatch(/aria-disabled="true"/);
    expect(blocked).not.toMatch(/\sdisabled=""/);
    const sent = review({ review: REVIEW, sent: true });
    expect(visible(sent)).toContain('ENVIADO');
  });

  it('nenhum texto de máquina nem região viva nos painéis', () => {
    const html = [
      target(),
      target({ form: { ...INITIAL_BATCH_FORM, targetMode: 'STATUS' } }),
      reward(),
      reward({ form: { ...INITIAL_BATCH_FORM, rewardKind: 'ITEM' } }),
      review({ review: REVIEW, feedback: { tone: 'success', text: 'Concluído.' } }),
    ].join('');
    const text = visible(html);
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
    expect(text).not.toMatch(UUID);
    expect(text).not.toMatch(
      /requestId|revision|rev\.|capabilit|SELECTED|PROGRESSION\b|WALLET|POKEDEX_SEEN|REMOVE|ADD\b/,
    );
  });
});

describe('recompensas em massa: 12 por vez (etapa 8, D15)', () => {
  const MANY = Array.from({ length: 50 }, (_, i) => player(i + 1, `Treinador ${i + 1}`));

  it('50 jogadores: 12 na lista e MOSTRAR MAIS 12', () => {
    const html = target({ players: MANY });
    const list = html.slice(html.indexOf('class="pd-batch-players"'));
    expect((list.match(/<li>/g) ?? []).length).toBe(12);
    expect(html).toContain('MOSTRAR MAIS 12');
    expect(html).toContain('Treinador 12');
    expect(html).not.toContain('Treinador 13<');
  });

  it('12 ou menos: sem o botão', () => {
    expect(target({ players: MANY.slice(0, 12) })).not.toContain('MOSTRAR MAIS');
    expect(target()).not.toContain('MOSTRAR MAIS');
  });

  it('a seleção não muda: o marcado fica marcado, o escondido continua contado', () => {
    const p1 = MANY[0]?.playerId ?? '';
    const p30 = MANY[29]?.playerId ?? '';
    const html = target({
      players: MANY,
      form: { ...INITIAL_BATCH_FORM, selectedIds: [p1, p30] },
    });
    expect((html.match(/checked=""/g) ?? []).length).toBe(2); // o rádio SELECIONADOS + Treinador 1
    expect(html).toContain('2 selecionados');
  });

  it('mostrar mais é só exibição: não edita o formulário e leva o foco ao primeiro novo', () => {
    const more = source.slice(source.indexOf('const showMore'));
    expect(more.length).toBeGreaterThan(20);
    const body = more.slice(0, more.indexOf('};'));
    expect(body).not.toContain('onEdit');
    expect(source).toContain('MOSTRAR MAIS 12');
    expect(source).toMatch(/type="button"[\s\S]{0,200}MOSTRAR MAIS 12/);
    expect(source).toContain('BATCH_PAGE_SIZE');
    expect(source).toMatch(/\.focus\(\)/);
  });
});

describe('recompensas em massa: contrato do código', () => {
  it('as duas cargas de hoje com os mesmos argumentos', () => {
    expect(source.match(/searchAdminPlayers\(\{ status: 'ACTIVE', limit: 50 \}\)/g)).toHaveLength(
      1,
    );
    expect(source).toMatch(
      /searchAdminPlayers\(\{\s*query,\s*status: 'ACTIVE',\s*limit: 50,\s*\}\)/,
    );
    expect(source.match(/getAdminRewardCatalog\(\)/g)).toHaveLength(1);
    expect(source).toContain("if (!canUse || form.targetMode !== 'SELECTED') return;");
    expect(source).toContain(
      'if (!canUse || (!canUseWallet && !canUseItem && !canUsePokedexSeen)) return;',
    );
    expect(source.match(/runBatchRewardPreview\(built\.request\)/g)).toHaveLength(1);
    expect(source.match(/runBatchRewardExecution\(built\.request\)/g)).toHaveLength(1);
  });

  it('as regras vêm de rewardsView', () => {
    expect(source).toContain('rewardKindsFor(');
    expect(source).toContain('canUseBatch(');
    expect(source).toContain('batchResultText(');
    expect(source).toContain('adminBatchErrorMessage(');
    expect(source).toContain('batchProblemText(');
    expect(source).not.toContain('batchFailureCodeSummary');
    expect(source).not.toContain('requestId será reutilizado');
  });

  it('toda mudança de campo passa por edit, que invalida a revisão e fecha a confirmação', () => {
    expect(source).toMatch(
      /const edit = \(patch: Partial<BatchForm>\) => \{\s*if \(locked\) return;\s*setForm\(\(current\) => \(\{ \.\.\.current, \.\.\.patch \}\)\);\s*invalidatePreview\(\);/,
    );
    expect(source).toMatch(
      /const invalidatePreview = \(\) => \{\s*setPreview\(null\);\s*setPreviewRequestId\(null\);\s*setExecuteRequestId\(null\);\s*setConfirm\(null\);/,
    );
    // fora do edit, só os dois acertos de hoje (padrões do catálogo e o tipo permitido) mexem no formulário
    expect(source.match(/setForm\(/g)).toHaveLength(3);
    // nenhum campo do formulário chama setForm direto na marcação
    expect(source).not.toMatch(/on(Change|Click)=\{[^}]*setForm/);
  });

  it('prévia e envio com nextRequestId e a guarda do pedido atual', () => {
    expect(source).toContain(
      'setPreviewRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));',
    );
    expect(source).toContain(
      'setExecuteRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));',
    );
    expect(source).toContain('if (previewRequestId === null) setPreviewRequestId(requestId);');
    expect(source).toContain('if (executeRequestId === null) setExecuteRequestId(requestId);');
    expect(source).not.toMatch(/set(Preview|Execute)RequestId\(\s*nextRequestId/);
    expect(source.match(/settle\('network'\)/g)).toHaveLength(2);
  });

  it('o envio passa pelo DeskConfirm com trava em ref; a prévia não pede confirmação', () => {
    expect(source).toContain('<DeskConfirm');
    expect(source).toContain('danger={confirm.danger}');
    expect(source).toMatch(/useRef<ActionLatch \| null>/);
    expect(source).toContain('createActionLatch');
    expect(source).not.toContain('window.confirm');
    // o diálogo fecha logo depois da resposta
    expect(source).toMatch(
      /onAnswer=\{\(yes\) => \{\s*const draft = confirm;\s*setConfirm\(null\);/,
    );
  });

  it('nenhum disabled nativo: PREPARAR e BUSCAR seguram o foco com aria-disabled e saída antecipada', () => {
    expect(source).not.toMatch(/\sdisabled=\{/);
    expect(source).toMatch(
      /const previewBatch = async \(\) => \{\s*if \(locked \|\| !canPrepare\) return;/,
    );
    expect(source).toMatch(
      /const search = async \(event: FormEvent\) => \{\s*event\.preventDefault\(\);\s*if \(searchState === 'loading'\) return;/,
    );
  });

  it('quando a revisão chega, o foco vai para CONFIRMAR E ENVIAR (uma vez) e o anúncio sai uma vez', () => {
    expect(source).toMatch(/useRef<HTMLButtonElement>\(null\)/);
    expect(source).toMatch(
      /useEffect\(\(\) => \{\s*if \(hasReview\) confirmRef\.current\?\.focus\(\);\s*\}, \[hasReview\]\);/,
    );
    expect(source).toContain('ref={confirmRef}');
    expect(source.match(/Revisão pronta\./g)).toHaveLength(1);
    expect(source).toContain('sampleNames(preview.sampleTargetIds, players, preview.targetCount)');
  });

  it('mensagem de rede sem requestId; o CSS antigo saiu', () => {
    expect(source).toContain('Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.');
    expect(source).not.toContain('admin-batch-rewards.css');
    expect(Object.keys(sources)).not.toContain('/src/features/admin/admin-batch-rewards.css');
    expect(source).toContain('<ProfessorDesk');
    expect(source).toContain('<DeskGate');
  });
});

import { describe, expect, it } from 'vitest';

const sources = import.meta.glob(
  [
    '/src/features/admin/AdminPremium*.tsx',
    '/src/features/admin/PremiumStag*.tsx',
    '/src/console/screens/store/store-screen.css',
    '/src/professor/admin.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const oldCss = import.meta.glob('/src/features/admin/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const file = (name: string) => sources[`/src/features/admin/${name}.tsx`] ?? '';
/** sem espaços nem quebras: as regras valem com qualquer formatação */
const squash = (text: string) => text.replace(/\s+/g, '');

const page = file('AdminPremiumStagingPage');
const gate = file('PremiumStagingSessionGate');
const search = file('PremiumStagePlayerSearch');
const delivery = file('AdminPremiumDeliveryPanel');
const inventory = file('AdminPremiumInventoryPanel');
const master = file('AdminPremiumMasterBallPanel');
const pokemon = file('AdminPremiumPokemonPanel');
const cases = file('AdminPremiumCasesPanel');
const support = file('AdminPremiumSupportLedger');
const read = file('AdminPremiumReadPanel');
const catalog = file('AdminPremiumFulfillmentCatalog');
const store = sources['/src/console/screens/store/store-screen.css'] ?? '';
const admin = sources['/src/professor/admin.css'] ?? '';

const MUTATIONS = { delivery, inventory, master, pokemon, cases, support } as const;

describe('Central Premium: as mesmas regras de hoje', () => {
  it('motivo de 8 a 400 nas entregas, itens, Master Ball e Pokémon', () => {
    expect(squash(delivery)).toContain('constreasonLength=reason.trim().length;');
    expect(squash(delivery)).toContain('reasonLength>=8&&reasonLength<=400');
    for (const source of [inventory, master, pokemon]) {
      expect(squash(source)).toContain('reason.trim().length>=8&&reason.trim().length<=400');
    }
    for (const source of [delivery, inventory, master, pokemon]) {
      expect(squash(source)).toContain('maxLength={400}');
    }
  });

  it('quantidades e nível: entrega ≤ maxQuantity, itens 1–1000, Master Ball 1–20, Pokémon 1–100', () => {
    expect(squash(delivery)).toContain('quantity>=1&&quantity<=(selected?.maxQuantity??0)');
    expect(squash(inventory)).toContain('quantity>=1&&quantity<=1000');
    expect(squash(master)).toContain('quantity>=1&&quantity<=20');
    expect(squash(pokemon)).toContain('level>=1&&level<=100');
  });

  it('casos: nota 8–1400, ≤ maxQuantity, etapa ≥ 8 (ENCERRAR ≥ 20 + atestado)', () => {
    const c = squash(cases);
    expect(c).toContain("comment.trim().length<(next==='CLOSED'?20:8)");
    expect(c).toContain('comment.trim().length>1400');
    expect(c).toContain("(next==='CLOSED'&&!attested)");
    expect(c).toContain('note.trim().length<8');
    expect(c).toContain('note.trim().length>1400');
    expect(c).toContain('quantity>product.maxQuantity');
    expect(c).toContain("attested:draft.next==='CLOSED'?draft.attested:false");
    expect(c).toContain('expectedRevision:selected.revision');
  });

  it('atendimento: nota ≥ 8 e ≤ 1400, só com o histórico carregado', () => {
    const s = squash(support);
    expect(s).toContain('note.trim().length<8');
    expect(s).toContain('maxLength={1400}');
    expect(s).toContain("state.status!=='ok'");
  });

  it('as caixas de marcar com o texto de hoje', () => {
    expect(delivery).toContain('Confirmo a identidade do jogador e esta entrega.');
    expect(pokemon).toContain(
      'Conferi o destinatário, espécie, nível e Shiny. Confirmo esta criação individual.',
    );
    expect(inventory).toContain(
      'Conferi o treinador, o item e a quantidade. Autorizo esta entrega individual.',
    );
    expect(cases).toContain('Atesto pessoalmente que conferi a conclusão.');
  });

  it('as mesmas chamadas aos clients, com o mesmo ID guardado', () => {
    expect(squash(delivery)).toContain(
      'submitManualDelivery({requestId:id,playerId,sku:draft.sku,quantity:draft.quantity,reason:draft.reason,})',
    );
    expect(squash(inventory)).toContain(
      'deliverPublishedInventoryItem({requestId:id,playerId,itemId:draft.itemId,quantity:draft.quantity,reason:draft.reason,})',
    );
    expect(squash(master)).toContain(
      'deliverMasterBallPack({requestId:id,playerId,quantity:draft.quantity,reason:draft.reason,})',
    );
    expect(squash(pokemon)).toContain(
      'deliverSinglePokemon({requestId:id,playerId,formId:draft.formId,level:draft.level,shiny:draft.shiny,reason:draft.reason,})',
    );
    expect(squash(cases)).toContain(
      'openManualCase({...intent,playerId,sku:draft.sku,quantity:draft.quantity,note:draft.note,})',
    );
    expect(squash(cases)).toContain('updateManualCase({caseId:draft.caseId,eventId:id,');
    expect(squash(support)).toContain('addPremiumSupportEvent(playerId,{eventId:id,');
    expect(page).toContain("currentPremiumManualUiMode() === 'local'");
    expect(page).toContain('<PremiumStagingSessionGate access="owner">');
    expect(gate).toContain("capabilities.includes('central.view')");
    expect(gate).toContain('type="password"');
  });
});

describe('Central Premium: confirmação e o ciclo do ID', () => {
  it.each(Object.entries(MUTATIONS))(
    '%s: o botão final abre o DeskConfirm e o SIM passa pela trava',
    (_n, source) => {
      expect(source).toContain('<DeskConfirm');
      expect(source).toContain('createActionLatch()');
      expect(source).toMatch(/useRef<ActionLatch \| null>\(null\)/);
      expect(source).toContain('setConfirm(null)');
    },
  );

  it.each(Object.entries(MUTATIONS))(
    '%s: ID novo só quando não há um guardado (falha de rede repete o mesmo)',
    (_n, source) => {
      expect(squash(source)).toMatch(
        /\?\?=crypto\.randomUUID\(\)|\?\?={caseId:crypto\.randomUUID\(\)/,
      );
      // o pedido leva o ID lido uma vez antes do envio, nunca o ref de novo depois da espera
      expect(squash(source)).toMatch(
        /constid=(requestId|intent|transitionId)\.current;|constintent=openIntent\.current;/,
      );
    },
  );

  it('quem zera o ID depois da resposta só zera se ele ainda for o mesmo', () => {
    expect(squash(master)).toContain('if(requestId.current===id)');
    expect(squash(cases)).toContain('if(openIntent.current===intent)openIntent.current=null');
    expect(squash(cases)).toContain('if(transitionId.current===id)');
    expect(squash(support)).toContain('if(requestId.current===id)');
  });

  it.each(Object.entries(MUTATIONS))(
    '%s: campos travados durante o envio, sem `disabled` no botão que volta o foco',
    (_n, source) => {
      expect(source).toMatch(/readOnly=\{busy\}|readOnly=\{saving\}/);
      expect(source).toMatch(/inert=\{(busy|saving)\}/);
      expect(source).not.toMatch(/(?<!aria-)disabled=\{(busy|saving)\b/);
    },
  );

  it('trocar o alvo (benefício, item, espécie, caso) zera o ID', () => {
    expect(squash(delivery)).toContain('reset();setSku(event.target.value)');
    expect(squash(inventory)).toContain('changed();setItemId(event.target.value)');
    expect(squash(pokemon)).toContain('changed();setFormId(event.target.value)');
    expect(squash(cases)).toContain('resetOpen();setSku(e.target.value)');
    expect(squash(cases)).toContain('setSelectedId(c.id);resetTransition()');
  });

  it('a entrega guarda o ID depois do sucesso (como hoje); Master Ball e casos zeram', () => {
    expect(squash(master)).toContain(
      "if(requestId.current===id)requestId.current=nextRequestId(id,'success')",
    );
    expect(squash(delivery)).not.toContain("nextRequestId(id,'success')");
  });

  it('cancelar caso é vermelho na confirmação', () => {
    expect(squash(cases)).toContain(
      "danger={confirm.kind==='advance'&&confirm.next==='CANCELLED'}",
    );
  });
});

describe('Central Premium: a mesa', () => {
  it('a página usa a mesa, as abas e mantém o key de hoje em cada painel', () => {
    expect(page).toContain('module="premium"');
    expect(page).toContain('<DeskTabs');
    expect(page).toContain('<DeskTabPanel');
    expect(page.match(/key=\{playerId \?\? 'unselected'\}/g)?.length ?? 0).toBeGreaterThanOrEqual(
      5,
    );
    expect(page).not.toContain('HubMenuTrigger');
    expect(page).not.toContain('<code');
  });

  it('nada de role="status"/aria-live nos painéis; a busca só fora da mesa; o portão só na loja', () => {
    for (const source of [
      page,
      delivery,
      inventory,
      master,
      pokemon,
      cases,
      support,
      read,
      catalog,
    ]) {
      expect(source).not.toContain('role="status"');
      expect(source).not.toContain('aria-live');
    }
    expect(search).toContain('useInDesk()');
    expect(search).toContain("role={inDesk ? undefined : 'status'}");
    expect(gate).toContain("aria-live={store ? 'polite' : undefined}");
  });

  it('os resultados vão para a região única da página', () => {
    for (const source of [delivery, inventory, master, pokemon, cases, support]) {
      expect(source).toContain('useDeskAnnounce()');
    }
    expect(search).toContain('useDeskAnnounce()');
  });

  it('o CSS velho saiu e a mesa ganhou a seção Premium', () => {
    expect(Object.keys(oldCss)).toEqual([]);
    for (const source of Object.values(MUTATIONS).concat([page, gate, read, catalog])) {
      expect(source).not.toMatch(/import '\.\/.*\.css'/);
    }
    expect(admin).toContain('/* ── premium (/admin/premium,');
    expect(admin).toContain('/* ── celular (< 900px): premium');
  });

  it('store-screen.css: o bloco do portão só sob a loja e só com tokens', () => {
    const start = store.indexOf('/* ================= portão Premium');
    expect(start).toBeGreaterThan(0);
    const block = store.slice(start);
    expect(block).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    for (const rule of store.matchAll(/([^{}]+)\{/g)) {
      const selector = (rule[1] ?? '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
      if (!selector.includes('premium-stage-gate')) continue;
      for (const part of selector.split(',')) {
        expect(part.trim(), part).toMatch(/^\.store-screen \.premium-stage-gate/);
      }
    }
    expect(block).toContain('var(--store-deep)');
    expect(block).toContain('var(--neon)');
    expect(block).toContain('var(--white)');
    expect(block).toMatch(/var\(--font-pixel\)/);
    expect(block).toMatch(/var\(--font-game\)/);
  });
});

describe('Central Premium: portão r1 (código)', () => {
  it('o Atendimentos também é remontado na troca de jogador (id e rascunho zerados)', () => {
    expect(squash(page)).toContain(
      "<AdminPremiumSupportLedgerkey={playerId??'unselected'}playerId={playerId}",
    );
  });

  it('nos testes, quem não é admin vê só o portão numa moldura simples (sem os módulos nem o nome da Central)', () => {
    expect(page).toContain("state.status !== 'admin'");
    expect(page).toContain('<PremiumGateFrame>');
    const frame = page.slice(page.indexOf('export function PremiumGateFrame'));
    const body = frame.slice(0, frame.indexOf('\n}\n'));
    expect(body).not.toContain('ProfessorDesk');
    expect(body).not.toContain('CENTRAL DO PROFESSOR');
    expect(body).toContain('DeskStatusProvider');
    expect(body).toContain('data-desk');
  });
});

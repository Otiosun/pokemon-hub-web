import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AdminPremiumCasesPanel } from '../../features/admin/AdminPremiumCasesPanel';
import { AdminPremiumDeliveryPanel } from '../../features/admin/AdminPremiumDeliveryPanel';
import { AdminPremiumFulfillmentCatalog } from '../../features/admin/AdminPremiumFulfillmentCatalog';
import { AdminPremiumInventoryPanel } from '../../features/admin/AdminPremiumInventoryPanel';
import { AdminPremiumMasterBallPanel } from '../../features/admin/AdminPremiumMasterBallPanel';
import { AdminPremiumPokemonPanel } from '../../features/admin/AdminPremiumPokemonPanel';
import { AdminPremiumReadPanel } from '../../features/admin/AdminPremiumReadPanel';
import { PremiumCentral } from '../../features/admin/AdminPremiumStagingPage';
import { AdminPremiumSupportLedger } from '../../features/admin/AdminPremiumSupportLedger';
import { PremiumStagePlayerSearch } from '../../features/admin/PremiumStagePlayerSearch';
import {
  LivePremiumGate,
  PremiumGateReady,
  PremiumGateScreen,
} from '../../features/admin/PremiumStagingSessionGate';
import { ProfessorDesk } from '../ProfessorDesk';
import {
  entitlementLabel,
  entitlementStatusLabel,
  PREMIUM_TABS,
  premiumErrorText,
  premiumModeBanner,
  premiumSessionLabel,
  recipientLines,
} from './premiumView';

const PLAYER_ID = '11111111-1111-4111-8111-111111111111';
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const LONG = 'PtolomeuAmbrosioCassiopeiaDalmacioEvarist';
const player = { playerId: PLAYER_ID, trainerName: 'Aurora', trainerLevel: 12, status: 'ACTIVE' };
const owner = { owner: true, capabilities: ['player.read', 'central.view'] };
const noop = () => undefined;
const visible = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const MACHINE = /\b(API|SKU|STAGING|OWNER|UUID|NÃO LIVE)\b/i;

function inDesk(children: ReactNode): string {
  return renderToStaticMarkup(
    createElement(ProfessorDesk, {
      module: 'premium',
      title: 'CENTRAL PREMIUM',
      access: owner,
      trainerName: 'Carvalho',
      children,
    }),
  );
}

const count = (html: string, pattern: RegExp) => html.match(pattern)?.length ?? 0;

describe('Central Premium: a página na mesa', () => {
  it('com jogador escolhido: nome, nível e situação, sem o ID na tela; só o campo manual guarda o ID', () => {
    const html = inDesk(createElement(PremiumCentral, { live: false, initialPlayer: player }));
    const text = visible(html);
    expect(text).not.toMatch(UUID);
    expect(text).toContain('Aurora');
    expect(text).toContain('Nível 12 · Ativo');
    expect(text).toContain('Trocar jogador');
    expect(text).toContain('Não encontrou? Informar o ID manualmente');
    expect(text).toContain('ID completo do jogador');
    expect(html).toContain(`value="${PLAYER_ID}"`);
    expect(html).not.toContain('<code');
  });

  it('um só role="status" na página inteira, nenhum aria-live, nenhum texto de máquina', () => {
    for (const live of [false, true]) {
      const html = inDesk(createElement(PremiumCentral, { live, initialPlayer: player }));
      expect(count(html, /role="status"/g)).toBe(1);
      expect(html).not.toContain('aria-live');
      expect(html).not.toContain('role="alert"');
      expect(visible(html)).not.toMatch(MACHINE);
      expect(html).toContain(premiumModeBanner(live));
    }
  });

  it('as faixas de aviso por modo', () => {
    expect(premiumModeBanner(false)).toBe(
      'Ambiente de testes: os registros só aparecem com o servidor de testes ligado. Nenhum pagamento é confirmado aqui.',
    );
    expect(premiumModeBanner(true)).toBe(
      'Ao vivo: entregas mudam dados reais. Confira destinatário e quantidade. Não aprova pagamentos.',
    );
  });

  it('passo 1 · DESTINATÁRIO e as 7 abas, na ordem de hoje', () => {
    const html = inDesk(createElement(PremiumCentral, { live: false }));
    expect(html).toContain('1 · DESTINATÁRIO');
    expect(PREMIUM_TABS.map((tab) => tab.label)).toEqual([
      'ENTREGAS',
      'PENDÊNCIAS',
      'ITENS',
      'POKéMON',
      'GAMEPASSES',
      'BENEFÍCIOS',
      'ATENDIMENTOS',
    ]);
    expect(count(html, /role="tab"/g)).toBe(7);
    expect(count(html, /role="tabpanel"/g)).toBe(7);
    // só a primeira aberta; as outras ficam no DOM com `hidden`
    expect(count(html, /role="tabpanel"[^>]*hidden=""/g)).toBe(6);
    for (const tab of PREMIUM_TABS) expect(html).toContain(tab.label);
  });

  it('sem jogador: o passo 1 não mostra destinatário e a busca não tem região própria', () => {
    const html = inDesk(createElement(PremiumCentral, { live: false }));
    expect(html).not.toContain('Trocar jogador');
    expect(html).toContain('type="search"');
    expect(count(html, /role="status"/g)).toBe(1);
  });

  it('nome de 40 letras: o nome escolhido quebra (pd-wrap)', () => {
    const html = inDesk(
      createElement(PremiumCentral, {
        live: false,
        initialPlayer: { ...player, trainerName: LONG },
      }),
    );
    expect(html).toMatch(new RegExp(`class="[^"]*pd-wrap[^"]*"[^>]*>${LONG}<`));
  });

  it('recipientLines: sem nome, texto neutro; manual, sem ID', () => {
    expect(recipientLines({ ...player, trainerName: '  ' }).name).toBe('Treinador sem nome');
    expect(recipientLines({ ...player, status: 'SUSPENDED' }).detail).toBe('Nível 12 · Suspenso');
    expect(recipientLines(null)).toEqual({
      name: 'ID informado manualmente',
      detail: 'Confira a identidade antes de qualquer concessão.',
    });
  });
});

describe('Central Premium: os painéis', () => {
  const panels = [
    [
      'entrega',
      () => createElement(AdminPremiumDeliveryPanel, { playerId: PLAYER_ID, playerName: 'Aurora' }),
    ],
    [
      'itens',
      () =>
        createElement(AdminPremiumInventoryPanel, { playerId: PLAYER_ID, playerName: 'Aurora' }),
    ],
    [
      'master',
      () =>
        createElement(AdminPremiumMasterBallPanel, { playerId: PLAYER_ID, playerName: 'Aurora' }),
    ],
    [
      'pokémon',
      () => createElement(AdminPremiumPokemonPanel, { playerId: PLAYER_ID, playerName: 'Aurora' }),
    ],
    [
      'casos',
      () => createElement(AdminPremiumCasesPanel, { playerId: PLAYER_ID, playerName: 'Aurora' }),
    ],
    ['catálogo', () => createElement(AdminPremiumFulfillmentCatalog)],
    [
      'benefícios',
      () =>
        createElement(AdminPremiumReadPanel, {
          playerId: PLAYER_ID,
          playerName: 'Aurora',
          resource: 'entitlements',
        }),
    ],
    [
      'pedidos',
      () =>
        createElement(AdminPremiumReadPanel, {
          playerId: PLAYER_ID,
          playerName: 'Aurora',
          resource: 'orders',
        }),
    ],
    [
      'atendimento',
      () => createElement(AdminPremiumSupportLedger, { playerId: PLAYER_ID, playerName: 'Aurora' }),
    ],
  ] as const;

  it.each(panels)(
    '%s: painel da mesa, sem região própria, sem ID e sem texto de máquina',
    (_name, node) => {
      const html = renderToStaticMarkup(node());
      expect(html).toContain('pd-panel');
      expect(html).not.toContain('role="status"');
      expect(html).not.toContain('role="alert"');
      expect(html).not.toContain('aria-live');
      expect(visible(html)).not.toMatch(UUID);
      expect(visible(html)).not.toMatch(MACHINE);
    },
  );

  it('sem jogador: cada painel pede para escolher no passo 1', () => {
    for (const panel of [
      AdminPremiumInventoryPanel,
      AdminPremiumPokemonPanel,
      AdminPremiumCasesPanel,
    ]) {
      expect(renderToStaticMarkup(createElement(panel, { playerId: null }))).toContain(
        'Escolha o jogador no passo 1.',
      );
    }
  });

  it('a caixa de marcar da entrega fica (atestado do operador) e o motivo mostra a dica', () => {
    const html = renderToStaticMarkup(
      createElement(AdminPremiumDeliveryPanel, { playerId: PLAYER_ID }),
    );
    expect(html).toContain('Confirmo a identidade do jogador e esta entrega.');
    expect(html).toContain('Mínimo de 8 caracteres · 0/8');
    expect(html).toContain('maxLength="400"');
  });

  it('catálogo da loja: estados em texto de gente, sem o código do produto', () => {
    const text = visible(renderToStaticMarkup(createElement(AdminPremiumFulfillmentCatalog)));
    expect(text).not.toContain('EXECUTOR');
    expect(text).not.toMatch(/\bSAVE\+|\bMASTER\b|\b2XP\b/);
    expect(text).toContain('Entrega automática pronta');
  });

  it('rótulos dos benefícios: chave e situação viram nome; desconhecido, neutro', () => {
    expect(entitlementLabel('XP_2X')).toBe('XP em dobro');
    expect(entitlementLabel('GALAXIA_X')).toBe('Outro benefício');
    expect(entitlementStatusLabel('REVOKED')).toBe('Revogado pela equipe');
    expect(entitlementStatusLabel('???')).toBe('Outra situação');
  });

  it('frases dos clients: texto de gente passa; com código, a frase neutra', () => {
    const neutral = 'Não deu para consultar agora.';
    expect(premiumErrorText('Não foi possível consultar os atendimentos.', neutral)).toBe(
      'Não foi possível consultar os atendimentos.',
    );
    expect(premiumErrorText('Requisição de entrega falhou (HTTP 503).', neutral)).toBe(neutral);
    expect(premiumErrorText('Catálogo de itens não disponível no staging.', neutral)).toBe(neutral);
    expect(premiumErrorText('ADMIN_FORBIDDEN', neutral)).toBe(neutral);
  });
});

describe('Central Premium: a busca de treinador', () => {
  it('dentro da mesa a busca não desenha a sua região (anuncia pela única da página)', () => {
    const html = inDesk(
      createElement(PremiumStagePlayerSearch, { onSelect: noop, onEditing: noop }),
    );
    expect(count(html, /role="status"/g)).toBe(1);
    expect(html).toContain('id="premium-search-feedback"');
  });

  it('fora da mesa continua com o role="status" de hoje', () => {
    const html = renderToStaticMarkup(
      createElement(PremiumStagePlayerSearch, { onSelect: noop, onEditing: noop }),
    );
    expect(count(html, /role="status"/g)).toBe(1);
  });
});

describe('Premium ao vivo fora do ar (etapa 8, D18)', () => {
  const pageSource =
    (
      import.meta.glob('/src/features/admin/AdminPremiumStagingPage.tsx', {
        query: '?raw',
        import: 'default',
        eager: true,
      }) as Record<string, string>
    )['/src/features/admin/AdminPremiumStagingPage.tsx'] ?? '';

  it('ADM confirmado e a sessão da Premium indisponível: a frase na mesa, não o 404', () => {
    const html = inDesk(
      <LivePremiumGate state={{ status: 'unavailable', admin: null }}>
        MIOLO-PREMIUM
      </LivePremiumGate>,
    );
    expect(visible(html)).toContain(
      'A Central Premium está indisponível agora. Nada foi alterado.',
    );
    expect(html).not.toContain('MIOLO-PREMIUM');
    expect(html).not.toContain('ENDEREÇO INDISPONÍVEL');
    expect(html).not.toMatch(/404|não existe/i);
  });

  it('sem ADM confirmado continua o 404: a mesa só abre com state.status === admin', () => {
    expect(pageSource).toMatch(/const allowed = live\s*\?\s*state\.status === 'admin' &&/);
    expect(pageSource).toContain('<DeskGate state={state} allowed={allowed}');
  });

  it('sessão pronta: o conteúdo; sem permissão: o aviso restrito de hoje', () => {
    const owner = { principalId: 'p', owner: true, capabilities: ['central.view'] };
    const ready = inDesk(
      <LivePremiumGate state={{ status: 'admin', admin: owner }}>MIOLO-PREMIUM</LivePremiumGate>,
    );
    expect(ready).toContain('MIOLO-PREMIUM');
    const denied = inDesk(
      <LivePremiumGate state={{ status: 'not-admin', admin: null }}>MIOLO-PREMIUM</LivePremiumGate>,
    );
    expect(denied).toContain('ENDEREÇO INDISPONÍVEL');
    expect(denied).not.toContain('MIOLO-PREMIUM');
  });
});

describe('Portão Premium nas duas casas', () => {
  const form = {
    ticket: '',
    busy: false,
    canSubmit: false,
    onTicket: noop,
    onSubmit: noop,
  };

  it('dono (mesa): painel branco, Atkinson, sem região própria; ticket como senha', () => {
    const html = inDesk(
      createElement(PremiumGateScreen, {
        access: 'owner',
        title: 'ACESSO DE TESTES',
        text: 'A sessão do jogo real não funciona aqui.',
        form,
      }),
    );
    expect(html).toContain('pd-panel');
    expect(html).not.toContain('premium-stage-gate"');
    expect(html).toContain('type="password"');
    expect(count(html, /role="status"/g)).toBe(1);
    expect(html).not.toContain('aria-live');
    expect(visible(html)).not.toMatch(MACHINE);
  });

  it('jogador (loja): o bloco da loja, a região de hoje e os mesmos textos', () => {
    const html = renderToStaticMarkup(
      createElement(PremiumGateScreen, {
        access: 'player',
        title: 'ACESSO DE TESTES',
        text: 'A sessão do jogo real não funciona aqui.',
        form,
        error: 'Falha de conexão. Nenhuma sessão foi confirmada.',
      }),
    );
    expect(html).toContain('class="premium-stage-gate"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="alert"');
    expect(html).toContain('type="password"');
    expect(html).toContain('ENTRAR NOS TESTES');
    expect(html).not.toContain('pd-panel');
    expect(visible(html)).not.toMatch(MACHINE);
  });

  it('pronto: o rótulo da sessão em texto de gente e SAIR DOS TESTES', () => {
    for (const access of ['owner', 'player'] as const) {
      const html = renderToStaticMarkup(
        <PremiumGateReady
          access={access}
          label={premiumSessionLabel('PROPRIETÁRIO DE STAGING', access)}
          busy={false}
          onLeave={noop}
        >
          <p>conteúdo</p>
        </PremiumGateReady>,
      );
      expect(html).toContain('SAIR DOS TESTES');
      expect(html).toContain('conteúdo');
      expect(visible(html)).not.toMatch(MACHINE);
    }
    expect(premiumSessionLabel('TREINADOR DE STAGING', 'player')).toBe(
      'Treinador · sessão de testes',
    );
    expect(premiumSessionLabel('???', 'owner')).toBe('Dono · sessão de testes');
  });
});

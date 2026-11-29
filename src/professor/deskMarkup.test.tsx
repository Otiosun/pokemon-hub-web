import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminHome } from '../features/admin/AdminPage';
import adminPageSource from '../features/admin/AdminPage.tsx?raw';
import { DeskConfirm, deskConfirmFocus, reasonExcerpt } from './DeskConfirm';
import { DeskPanel } from './DeskPanel';
import { DeskTabPanel, DeskTabs, tabAfterKey } from './DeskTabs';
import { ProfessorDesk } from './ProfessorDesk';

const css =
  (
    import.meta.glob('./admin.css', { query: '?raw', import: 'default', eager: true }) as Record<
      string,
      string
    >
  )['./admin.css'] ?? '';

const OWNER = { owner: true, capabilities: ['player.read', 'audit.read', 'content.validate'] };
const STAFF = { owner: false, capabilities: ['player.read', 'audit.read'] };

function desk(
  access: { owner: boolean; capabilities: readonly string[] },
  module: Parameters<typeof ProfessorDesk>[0]['module'] = 'audit',
  trainerName: string | null = 'Carvalho',
) {
  return renderToStaticMarkup(
    <ProfessorDesk module={module} title="AUDITORIA" access={access} trainerName={trainerName}>
      <p>conteúdo</p>
    </ProfessorDesk>,
  );
}

const count = (html: string, needle: string) => html.split(needle).length - 1;

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('ProfessorDesk', () => {
  it('cabeçalho: placa, quem está logado e o link de volta ao Hub', () => {
    const html = desk(OWNER);
    expect(html).toContain('CENTRAL DO PROFESSOR');
    expect(html).toContain('VOLTAR AO HUB');
    expect(html).toContain('href="/jornada"');
    expect(html).toContain('Carvalho');
    expect(html).toContain('DONO');
    expect(html).toContain('3 permissões');
    expect(html).not.toContain('HubMenuTrigger');
  });

  it('equipe aparece como EQUIPE e o nome nulo vira texto neutro', () => {
    const html = desk(STAFF, 'audit', null);
    expect(html).toContain('EQUIPE');
    expect(html).not.toContain('>DONO<');
    expect(html).not.toContain('null');
  });

  it('a placa CENTRAL DO PROFESSOR leva de volta a /admin', () => {
    const html = desk(OWNER);
    expect(html).toMatch(/<a class="pd-brand" href="\/admin">/);
    const start = html.indexOf('class="pd-brand"');
    const brand = html.slice(start, html.indexOf('</a>', start));
    expect(brand).toContain('CENTRAL DO PROFESSOR');
  });

  it('INÍCIO é o primeiro item do menu e fica ativo em /admin', () => {
    const html = desk(OWNER);
    const list = html.slice(html.indexOf('class="pd-nav-list"'));
    const first = list.slice(0, list.indexOf('</li>'));
    expect(first).toContain('href="/admin"');
    expect(first).toContain('INÍCIO');
    expect(first).not.toContain('aria-current');
    const home = desk(OWNER, 'home');
    const homeList = home.slice(home.indexOf('class="pd-nav-list"'));
    const homeFirst = homeList.slice(0, homeList.indexOf('</li>'));
    expect(homeFirst).toContain('aria-current="page"');
    expect(homeFirst).toContain('is-active');
    expect(count(home, 'aria-current="page"')).toBe(1);
  });

  it('menu: INÍCIO + os 8 módulos, o ativo com aria-current e o Premium só com a entrada', () => {
    const html = desk(OWNER);
    expect(html).toContain('aria-label="Módulos da Central"');
    expect(count(html, 'class="pd-nav-item')).toBe(9);
    expect(count(html, 'aria-current="page"')).toBe(1);
    expect(html).toMatch(
      /<a[^>]*aria-current="page"[^>]*href="\/admin\/audit"|<a[^>]*href="\/admin\/audit"[^>]*aria-current="page"/,
    );
    expect(html).not.toContain('/admin/premium');

    vi.stubEnv('VITE_PREMIUM_STAGING_UI', '1');
    vi.stubEnv('VITE_PREMIUM_STAGING_TARGET', 'preview');
    const withPremium = desk(OWNER);
    expect(count(withPremium, 'class="pd-nav-item')).toBe(10);
    expect(withPremium).toContain('href="/admin/premium"');
    expect(count(withPremium, 'TESTES')).toBe(0);
    expect(count(withPremium, 'testes')).toBe(1); // o selo é lido uma vez só
    // equipe nunca vê a Premium
    expect(desk(STAFF)).not.toContain('/admin/premium');
  });

  it('módulos fechados: sem href, sem aria-disabled (não são controles) e "sem acesso"', () => {
    const html = desk(STAFF);
    const closed = html.match(/<span class="pd-nav-item is-closed"[^>]*>/g) ?? [];
    // staff: sem economia, mundo, conteúdo, pokémon e equipe
    expect(closed.length).toBe(5);
    for (const tag of closed) expect(tag).not.toContain('href');
    expect(html).not.toContain('aria-disabled');
    expect(count(html, 'sem acesso')).toBe(5);
  });

  it('pokémon e mundo dizem "pelo jogador" e nunca ficam ativos', () => {
    const html = desk(
      { owner: true, capabilities: ['pokemon.create', 'battle.correct_state', 'player.read'] },
      'players',
    );
    expect(count(html, 'pelo jogador')).toBe(2);
    expect(count(html, 'aria-current="page"')).toBe(1);
  });

  it('uma só região role="status" e todo ícone 32×32', () => {
    const html = desk(OWNER);
    expect(count(html, 'role="status"')).toBe(1);
    const imgs = html.match(/<img[^>]*>/g) ?? [];
    expect(imgs.length).toBeGreaterThanOrEqual(8);
    for (const img of imgs) {
      expect(img).toContain('width="32"');
      expect(img).toContain('height="32"');
      expect(img).toContain('alt=""');
    }
  });

  it('menuOnPhone={false} marca o menu para sumir no celular', () => {
    const html = renderToStaticMarkup(
      <ProfessorDesk
        module="home"
        title="INÍCIO"
        access={OWNER}
        trainerName="Carvalho"
        menuOnPhone={false}
      >
        {null}
      </ProfessorDesk>,
    );
    expect(html).toContain('data-menu-phone="off"');
  });

  it('no celular o menu é um <details> fechado: MÓDULOS + o módulo aberto, a mesma lista e um só landmark', () => {
    const html = desk(OWNER);
    expect(count(html, '<nav')).toBe(1);
    expect(count(html, 'aria-label="Módulos da Central"')).toBe(1);
    expect(html).toMatch(/<details class="pd-nav-fold">/);
    expect(html).not.toMatch(/<details[^>]*\sopen/);
    const summary = html.match(/<summary class="pd-nav-summary">([\s\S]*?)<\/summary>/)?.[1] ?? '';
    expect(summary).toContain('MÓDULOS');
    expect(summary).toContain('Auditoria');
    // a lista mora dentro do <details> (uma cópia só)
    const fold = html.slice(html.indexOf('<details'), html.indexOf('</details>'));
    expect(count(fold, 'class="pd-nav-item')).toBe(9);
    expect(count(html, 'class="pd-nav-item')).toBe(9);
    expect(desk(OWNER, 'players')).toMatch(/pd-nav-summary-now">Jogadores</);
  });
});

describe('DeskConfirm', () => {
  const html = renderToStaticMarkup(
    createElement(DeskConfirm, {
      title: 'ARQUIVAR POKéMON',
      lines: [
        { term: 'Jogador', value: 'Aurora' },
        { term: 'Pokémon', value: 'Pikachu' },
      ],
      reason: 'Pedido do jogador no suporte.',
      yes: 'ARQUIVAR',
      danger: true,
      onAnswer: () => undefined,
    }),
  );

  it('é um diálogo modal rotulado com o resumo e o motivo', () => {
    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toMatch(/aria-labelledby="[^"]+"/);
    expect(html).toContain('Aurora');
    expect(html).toContain('Pedido do jogador no suporte.');
  });

  it('o NÃO vem antes do SIM e é o padrão', () => {
    const no = html.indexOf('>NÃO<');
    const yes = html.indexOf('>ARQUIVAR<');
    expect(no).toBeGreaterThan(-1);
    expect(yes).toBeGreaterThan(no);
    const noTag = html.slice(html.lastIndexOf('<button', no), no);
    expect(noTag).toContain('data-default');
  });

  const confirmWith = (reason: string) =>
    renderToStaticMarkup(
      createElement(DeskConfirm, {
        title: 'ARQUIVAR POKéMON',
        lines: [{ term: 'Jogador', value: 'Aurora' }],
        reason,
        yes: 'ARQUIVAR',
        onAnswer: () => undefined,
      }),
    );
  const LONG = `${'Motivo combinado com o jogador no suporte. '.repeat(8)}Fim.`;

  it('motivo que cabe inteiro no resumo: sem o bloco "Motivo completo" repetido', () => {
    expect(html).not.toContain('Motivo completo');
    expect(html).not.toContain('pd-confirm-reason');
    // com quebras de linha o bloco fica (o resumo junta os parágrafos)
    expect(confirmWith('Linha um.\nLinha dois.')).toContain('Motivo completo');
    expect(confirmWith(LONG)).toContain('Motivo completo');
  });

  it('a linha "Motivo" do resumo em peso normal (o motivo não grita em negrito)', () => {
    expect(html).toMatch(/<div class="pd-confirm-line pd-confirm-line-reason"><dt>Motivo<\/dt>/);
    expect(css).toMatch(/\.pd-confirm-line-reason dd \{\s*font-weight: 400;/);
  });

  it('ordem: título, resumo, NÃO/SIM e só depois o motivo (o foco no NÃO mantém título e resumo à vista)', () => {
    const html = confirmWith(LONG);
    const title = html.indexOf('pd-confirm-title');
    const lines = html.indexOf('pd-confirm-lines');
    const actions = html.indexOf('pd-confirm-actions');
    const no = html.indexOf('>NÃO<');
    const yes = html.indexOf('>ARQUIVAR<');
    const reason = html.indexOf('pd-confirm-reason');
    expect(title).toBeGreaterThan(-1);
    expect(lines).toBeGreaterThan(title);
    expect(actions).toBeGreaterThan(lines);
    expect(yes).toBeGreaterThan(no);
    expect(no).toBeGreaterThan(actions);
    expect(reason).toBeGreaterThan(yes);
  });

  it('título em placa e os nomes numa linha em Atkinson, dentro do nome do diálogo', () => {
    const withSubject = renderToStaticMarkup(
      createElement(DeskConfirm, {
        title: 'ARQUIVAR POKéMON',
        subject: 'Faisca de Aurora Vento',
        lines: [{ term: 'Pokémon', value: 'Faisca' }],
        reason: 'Pedido do jogador no suporte.',
        yes: 'SIM',
        onAnswer: () => undefined,
      }),
    );
    const h2 = withSubject.slice(withSubject.indexOf('<h2'), withSubject.indexOf('</h2>'));
    expect(h2).toContain('ARQUIVAR POKéMON');
    expect(h2).toMatch(/class="pd-confirm-subject">Faisca de Aurora Vento</);
  });

  it('o resumo antes dos botões traz o começo do motivo; aria-describedby aponta o resumo', () => {
    const list = html.slice(html.indexOf('pd-confirm-lines'), html.indexOf('pd-confirm-actions'));
    expect(list).toContain('<dt>Motivo</dt>');
    expect(list).toContain('Pedido do jogador no suporte.');
    const describedBy = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(describedBy).toBeTruthy();
    expect(html).toMatch(new RegExp(`<dl[^>]*id="${describedBy}"`));
  });

  it('reasonExcerpt: até ~140 letras, cortado na palavra, com reticências', () => {
    expect(reasonExcerpt('curto', 140)).toBe('curto');
    const long = `${'palavra '.repeat(30)}fim`;
    const cut = reasonExcerpt(long, 140);
    expect(cut.length).toBeLessThanOrEqual(141);
    expect(cut.endsWith('palavra…')).toBe(true);
    expect(reasonExcerpt('x'.repeat(300), 140)).toBe(`${'x'.repeat(140)}…`);
    expect(reasonExcerpt('  dois\n\nparágrafos  ', 140)).toBe('dois parágrafos');
  });

  it('deskConfirmFocus: Esc cancela, Tab e setas alternam', () => {
    expect(deskConfirmFocus({ key: 'Escape', shiftKey: false }, true)).toBe('cancel');
    expect(deskConfirmFocus({ key: 'Tab', shiftKey: false }, true)).toBe('yes');
    expect(deskConfirmFocus({ key: 'Tab', shiftKey: true }, false)).toBe('no');
    expect(deskConfirmFocus({ key: 'ArrowRight', shiftKey: false }, false)).toBe('no');
    expect(deskConfirmFocus({ key: 'ArrowLeft', shiftKey: false }, true)).toBe('yes');
    expect(deskConfirmFocus({ key: 'a', shiftKey: false }, true)).toBeNull();
  });
});

describe('DeskTabs', () => {
  const html = renderToStaticMarkup(
    <DeskTabs
      label="Ficha do jogador"
      tabs={[
        { id: 'perfil', label: 'PERFIL' },
        { id: 'carteira', label: 'CARTEIRA', badge: '2' },
        { id: 'pokemon', label: 'POKéMON' },
      ]}
      active="carteira"
      onChange={() => undefined}
    >
      <DeskTabPanel id="perfil">painel perfil</DeskTabPanel>
      <DeskTabPanel id="carteira">painel carteira</DeskTabPanel>
      <DeskTabPanel id="pokemon">painel pokemon</DeskTabPanel>
    </DeskTabs>,
  );

  it('tablist com aria-selected, aria-controls e um só tabindex 0', () => {
    expect(html).toContain('role="tablist"');
    expect(count(html, 'role="tab"')).toBe(3);
    expect(count(html, 'aria-selected="true"')).toBe(1);
    expect(count(html, 'aria-selected="false"')).toBe(2);
    expect(count(html, 'aria-controls="')).toBe(3);
    expect(count(html, 'tabindex="0"')).toBe(2); // a aba ativa + o painel visível
    expect(count(html, 'tabindex="-1"')).toBe(2);
  });

  it('painéis são tabpanel e os inativos ficam com hidden (os três continuam no DOM)', () => {
    expect(count(html, 'role="tabpanel"')).toBe(3);
    expect(count(html, ' hidden=""')).toBe(2);
    expect(html).toContain('painel perfil');
    const controls = [...html.matchAll(/aria-controls="([^"]+)"/g)].map((m) => m[1]);
    for (const id of controls) expect(html).toContain(`id="${id}"`);
  });

  it('tabAfterKey: ← → Home End dão a volta; outras teclas não', () => {
    expect(tabAfterKey('ArrowLeft', 0, 6)).toBe(5);
    expect(tabAfterKey('ArrowRight', 5, 6)).toBe(0);
    expect(tabAfterKey('ArrowRight', 1, 6)).toBe(2);
    expect(tabAfterKey('Home', 3, 6)).toBe(0);
    expect(tabAfterKey('End', 0, 6)).toBe(5);
    expect(tabAfterKey('a', 0, 6)).toBeNull();
  });
});

describe('DeskPanel', () => {
  it('título de placa, nota e tom', () => {
    const html = renderToStaticMarkup(
      <DeskPanel title="CARTEIRA" note="Saldo atual." tone="attention">
        x
      </DeskPanel>,
    );
    expect(html).toContain('CARTEIRA');
    expect(html).toContain('Saldo atual.');
    expect(html).toContain('data-tone="attention"');
    expect(html).not.toContain('role="status"');
    expect(html).not.toContain('aria-live');
  });
});

describe('AdminPage (/admin)', () => {
  it('não usa o HubMenuTrigger e passa pelo DeskGate', () => {
    expect(adminPageSource).not.toContain('HubMenuTrigger');
    expect(adminPageSource).toContain('DeskGate');
    expect(adminPageSource).toContain('menuOnPhone={false}');
  });

  it('boas-vindas e cartões dos módulos', () => {
    const html = renderToStaticMarkup(
      createElement(AdminHome, { access: STAFF, trainerName: 'Carvalho', premiumMode: null }),
    );
    expect(html).toContain('Olá, Carvalho.');
    expect(html).toContain('A Central mostra apenas os módulos e ações liberados para esta conta.');
    expect(count(html, 'LIBERADO')).toBe(3); // manual, jogadores, auditoria
    expect(count(html, 'SEM ACESSO')).toBe(5);
    // cartão fechado não mostra contagem: só jogadores e auditoria (1 cada)
    expect(count(html, 'permiss')).toBe(2);
    expect(html).toContain('Guia da equipe');
    expect(html).toContain('ABRIR AUDITORIA');
    expect(html).not.toContain('/admin/premium');
    for (const img of html.match(/<img[^>]*>/g) ?? []) expect(img).toContain('width="32"');
  });

  it('cartão aberto: nome curto pelo aria-labelledby (nome + CTA) e o rodapé por último', () => {
    const html = renderToStaticMarkup(
      createElement(AdminHome, { access: STAFF, trainerName: 'Carvalho', premiumMode: null }),
    );
    const cards = html.match(/<a class="pd-card"[^>]*>/g) ?? [];
    expect(cards.length).toBe(3);
    for (const card of cards) {
      const ids = card.match(/aria-labelledby="([^"]+)"/)?.[1]?.split(' ') ?? [];
      expect(ids.length).toBe(2);
      for (const id of ids) expect(html).toContain(`id="${id}"`);
    }
    // os CTAs curtos, que não quebram
    expect(html).toContain('ABRIR JOGADORES');
    expect(html).not.toContain('ABRIR SUPORTE AO JOGADOR');
  });

  it('cartão EQUIPE do dono: "Só o dono", sem contagem de permissões (etapa 8, D7)', () => {
    const html = renderToStaticMarkup(
      createElement(AdminHome, {
        access: { owner: true, capabilities: [] },
        trainerName: 'Carvalho',
        premiumMode: null,
      }),
    );
    const team = html.slice(html.lastIndexOf('<li>'));
    expect(team).toContain('EQUIPE');
    expect(team).toContain('Só o dono');
    expect(team).not.toContain('permiss');
  });

  it('cartão Premium só para o dono com a entrada', () => {
    const html = renderToStaticMarkup(
      createElement(AdminHome, { access: OWNER, trainerName: null, premiumMode: 'local' }),
    );
    expect(html).toContain('href="/admin/premium"');
    expect(html).toContain('AO VIVO');
    expect(html).not.toContain('null');
  });
});
